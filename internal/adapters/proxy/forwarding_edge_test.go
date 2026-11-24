package proxy

import (
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"

	"ocgo/internal/ports"
)

// headerRec is an upstream fake that records the headers the pool forwarded.
type headerRec struct {
	mu      sync.Mutex
	headers http.Header
	status  int
	body    string
}

func newHeaderRec(t *testing.T, status int, body string) (*headerRec, *httptest.Server) {
	t.Helper()
	rec := &headerRec{status: status, body: body}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		io.Copy(io.Discard, r.Body)
		rec.mu.Lock()
		rec.headers = r.Header.Clone()
		rec.mu.Unlock()
		if rec.body != "" {
			w.Header().Set("Content-Type", "text/plain")
		}
		w.WriteHeader(rec.status)
		io.WriteString(w, rec.body)
	}))
	t.Cleanup(srv.Close)
	return rec, srv
}

func (r *headerRec) seen() http.Header {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.headers
}

// TestEdgeHeadersStrippedAndPoolUserAgentSet is the reproduced denial of service: a client
// cf-connecting-ip reached the upstream and made Cloudflare return 403, which parked a key.
func TestEdgeHeadersStrippedAndPoolUserAgentSet(t *testing.T) {
	rec, fake := newHeaderRec(t, http.StatusOK, `{"id":"x"}`)
	withUpstreams(t, map[string]string{"ocgo": fake.URL})

	server := newTestServer(staticKeys{{Name: "OC_A_API_KEY", Value: "oc_sk_a", Provider: "ocgo"}}, "ocgo")
	req := httptest.NewRequest(http.MethodPost, "/v1/chat/completions",
		strings.NewReader(`{"model":"deepseek-v4.1-flash","messages":[{"role":"user","content":"hi"}]}`))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("User-Agent", "python-urllib/3.11")
	req.Header.Set("cf-connecting-ip", "1.2.3.4")
	req.Header.Set("CF-Ray", "abc")
	req.Header.Set("cf-visitor", `{"scheme":"https"}`)
	req.Header.Set("cf-ipcountry", "US")
	req.Header.Set("true-client-ip", "1.2.3.4")
	req.Header.Set("cdn-loop", "cloudflare")
	recorder := httptest.NewRecorder()
	server.Handler().ServeHTTP(recorder, req)

	if recorder.Code != http.StatusOK {
		t.Fatalf("status = %d, body = %s", recorder.Code, recorder.Body.String())
	}
	got := rec.seen()
	for _, name := range []string{"Cf-Connecting-Ip", "Cf-Ray", "Cf-Visitor", "Cf-Ipcountry", "True-Client-Ip", "Cdn-Loop"} {
		if got.Get(name) != "" {
			t.Errorf("edge header %s was relayed upstream: %q", name, got.Get(name))
		}
	}
	if ua := got.Get("User-Agent"); ua != UserAgent {
		t.Errorf("User-Agent = %q, want the pool constant %q", ua, UserAgent)
	}
}

// TestCloudflareWAFIsServerFault keeps a WAF block from being misread as a bad credential.
func TestCloudflareWAFIsServerFault(t *testing.T) {
	cases := []struct {
		name        string
		status      int
		contentType string
		body        string
		want        string
	}{
		{"waf-1000", 403, "text/plain; charset=UTF-8", "error code: 1000", "server"},
		{"waf-1010", 403, "text/plain", "The owner of this website has banned your access based on your browser's signature. (1010)", "server"},
		{"auth-json", 403, "application/json", `{"error":{"message":"invalid api key"}}`, "auth"},
		{"auth-401", 401, "application/json", `{"error":{"message":"unauthorized"}}`, "auth"},
		{"auth-empty", 403, "", "", "auth"},
	}
	for _, tc := range cases {
		if got := classify(tc.status, tc.contentType, []byte(tc.body)); got != tc.want {
			t.Errorf("%s: classify = %q, want %q", tc.name, got, tc.want)
		}
	}
}

// TestRelayedNon2xxKeepsStrikes: a relayed 400 must not clear strikes or count as a success.
func TestRelayedNon2xxKeepsStrikes(t *testing.T) {
	_, fake := newHeaderRec(t, http.StatusBadRequest, `{"error":"bad"}`)
	withUpstreams(t, map[string]string{"ocgo": fake.URL})

	server := newTestServer(staticKeys{{Name: "OC_A_API_KEY", Value: "oc_sk_a", Provider: "ocgo"}}, "ocgo")
	pool := server.Pools["ocgo"]
	pool.Sync([]ports.KeyRef{{Name: "OC_A_API_KEY", Value: "oc_sk_a", Provider: "ocgo"}})
	key := pool.Candidates(1)[0]
	key.Strikes = 2
	key.Fail = 1

	out := postChat(t, server, "deepseek-v4.1-flash")
	if out.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, body = %s", out.Code, out.Body.String())
	}
	if key.Strikes != 2 {
		t.Errorf("strikes = %d, want 2 (a relayed 400 must not clear them)", key.Strikes)
	}
	if key.Fail != 1 {
		t.Errorf("fail = %d, want 1", key.Fail)
	}
	if key.OK != 0 {
		t.Errorf("ok = %d, want 0 (a relayed 400 is not a success)", key.OK)
	}
}
