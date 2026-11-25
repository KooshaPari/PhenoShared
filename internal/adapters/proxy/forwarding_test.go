package proxy

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"

	"ocgo/internal/ports"
)

// staticKeys is a KeySource with a fixed list, so route()'s Sync has something to read.
type staticKeys []ports.KeyRef

func (k staticKeys) Discover(context.Context) ([]ports.KeyRef, error) { return k, nil }

// upstream is a fake provider that records what the pool actually forwarded.
type upstream struct {
	mu       sync.Mutex
	status   int
	models   []string
	sessions []string
	paths    []string
}

func newUpstream(t *testing.T, status int) (*upstream, *httptest.Server) {
	t.Helper()
	rec := &upstream{status: status}
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		rec.mu.Lock()
		rec.models = append(rec.models, ModelOf(body))
		rec.sessions = append(rec.sessions, r.Header.Get("x-opencode-session"))
		rec.paths = append(rec.paths, r.URL.Path)
		rec.mu.Unlock()
		if rec.status == http.StatusTooManyRequests {
			w.WriteHeader(http.StatusTooManyRequests)
			io.WriteString(w, `{"error":"rate limited"}`)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, `{"id":"x","object":"chat.completion","choices":[]}`)
	}))
	t.Cleanup(server.Close)
	return rec, server
}

func (u *upstream) seen() (models []string, sessions []string, paths []string) {
	u.mu.Lock()
	defer u.mu.Unlock()
	return append([]string(nil), u.models...), append([]string(nil), u.sessions...), append([]string(nil), u.paths...)
}

// withUpstreams points the named families at fake servers for the duration of one test.
func withUpstreams(t *testing.T, urls map[string]string) {
	t.Helper()
	saved := map[string]string{}
	for name, url := range urls {
		config := Families[name]
		saved[name] = config.Upstream
		config.Upstream = url
		Families[name] = config
	}
	t.Cleanup(func() {
		for name, url := range saved {
			config := Families[name]
			config.Upstream = url
			Families[name] = config
		}
	})
}

// testClientKey is the bearer the shared test servers require; production reads a real token
// from a restricted file. Obviously fake.
const testClientKey = "test-client-key-not-real"

func newTestServer(keys staticKeys, priority ...string) *Server {
	server := New(keys)
	server.MaxAttempts = 2
	server.Priority = priority
	server.SessionID = "ocgo-test-session"
	server.Heal = false
	server.ClientKey = testClientKey
	return server
}

func postChat(t *testing.T, server *Server, model string) *httptest.ResponseRecorder {
	t.Helper()
	body, err := json.Marshal(map[string]any{
		"model":      model,
		"messages":   []map[string]string{{"role": "user", "content": "hi"}},
		"max_tokens": 8,
	})
	if err != nil {
		t.Fatal(err)
	}
	req := httptest.NewRequest(http.MethodPost, "/v1/chat/completions", strings.NewReader(string(body)))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+testClientKey)
	rec := httptest.NewRecorder()
	server.Handler().ServeHTTP(rec, req)
	return rec
}

// TestForwardedModelIsUnchanged is the reproduction: a lowercase model id must reach the
// upstream byte-for-byte, because the provider treats model ids as case sensitive.
func TestForwardedModelIsUnchanged(t *testing.T) {
	rec, fake := newUpstream(t, http.StatusOK)
	withUpstreams(t, map[string]string{"ocgo": fake.URL})

	server := newTestServer(staticKeys{{Name: "OC_A_API_KEY", Value: "oc_sk_a", Provider: "ocgo"}}, "ocgo")
	out := postChat(t, server, "deepseek-v4.1-flash")
	if out.Code != http.StatusOK {
		t.Fatalf("status = %d, body = %s", out.Code, out.Body.String())
	}
	models, sessions, _ := rec.seen()
	if len(models) != 1 || models[0] != "deepseek-v4.1-flash" {
		t.Fatalf("forwarded model = %v, want [deepseek-v4.1-flash]", models)
	}
	if len(sessions) != 1 || sessions[0] != "ocgo-test-session" {
		t.Errorf("forwarded session header = %v, want the pool session id", sessions)
	}
}

// TestForeignFamilyNeverReceivesUnknownModel is the real bug: when every ocgo key is
// parked, the fallback must not forward an ocgo model id to MiniMax, which answers
// "unknown model 'DeepSeek-V4.1-Flash'" and turns a rate limit into a 400.
func TestForeignFamilyNeverReceivesUnknownModel(t *testing.T) {
	_, ocgoUpstream := newUpstream(t, http.StatusTooManyRequests)
	minimaxRec, minimaxUpstream := newUpstream(t, http.StatusOK)
	withUpstreams(t, map[string]string{"ocgo": ocgoUpstream.URL, "minimax": minimaxUpstream.URL})

	server := newTestServer(staticKeys{
		{Name: "OC_A_API_KEY", Value: "oc_sk_a", Provider: "ocgo"},
		{Name: "MINIMAX_A_API_KEY", Value: "mm_a", Provider: "minimax"},
	}, "ocgo", "minimax")
	out := postChat(t, server, "deepseek-v4.1-flash")
	models, _, _ := minimaxRec.seen()
	if len(models) != 0 {
		t.Fatalf("MiniMax received a foreign model %v; it must never see an ocgo model", models)
	}
	if out.Code != http.StatusServiceUnavailable {
		t.Errorf("status = %d, want 503 when the owning family is exhausted", out.Code)
	}
}

// TestMiniMaxModelRoutesToMiniMaxFamily keeps the reverse direction working: a model the
// MiniMax family owns is still served by it on the bare /v1 path.
func TestMiniMaxModelRoutesToMiniMaxFamily(t *testing.T) {
	ocgoRec, ocgoUpstream := newUpstream(t, http.StatusOK)
	minimaxRec, minimaxUpstream := newUpstream(t, http.StatusOK)
	withUpstreams(t, map[string]string{"ocgo": ocgoUpstream.URL, "minimax": minimaxUpstream.URL})

	server := newTestServer(staticKeys{
		{Name: "OC_A_API_KEY", Value: "oc_sk_a", Provider: "ocgo"},
		{Name: "MINIMAX_A_API_KEY", Value: "mm_a", Provider: "minimax"},
	}, "ocgo", "minimax")
	out := postChat(t, server, "MiniMax-M3.1-Flash")
	if out.Code != http.StatusOK {
		t.Fatalf("status = %d, body = %s", out.Code, out.Body.String())
	}
	if got, _, _ := ocgoRec.seen(); len(got) != 0 {
		t.Errorf("ocgo received a MiniMax model: %v", got)
	}
	models, _, _ := minimaxRec.seen()
	if len(models) != 1 || models[0] != "MiniMax-M3.1-Flash" {
		t.Errorf("minimax received %v, want [MiniMax-M3.1-Flash]", models)
	}
}

// TestCatalogueSendsSessionHeader covers the other upstream call the pool makes.
func TestCatalogueSendsSessionHeader(t *testing.T) {
	rec, fake := newUpstream(t, http.StatusOK)
	withUpstreams(t, map[string]string{"ocgo": fake.URL})

	server := newTestServer(staticKeys{{Name: "OC_A_API_KEY", Value: "oc_sk_a", Provider: "ocgo"}}, "ocgo")
	server.Pools["ocgo"].Sync([]ports.KeyRef{{Name: "OC_A_API_KEY", Value: "oc_sk_a", Provider: "ocgo"}})
	server.catalogue(context.Background(), "ocgo")
	_, sessions, paths := rec.seen()
	if len(paths) != 1 || paths[0] != "/v1/models" {
		t.Fatalf("catalogue called %v, want [/v1/models]", paths)
	}
	if sessions[0] != "ocgo-test-session" {
		t.Errorf("catalogue session header = %q, want the pool session id", sessions[0])
	}
}
