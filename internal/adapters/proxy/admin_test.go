package proxy

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"

	"ocgo/internal/ports"
)

// countingKeys records how often the pool re-read the key source, so a test can prove an admin
// route refused a caller *before* doing the work it guards.
type countingKeys struct {
	mu   sync.Mutex
	n    int
	keys staticKeys
}

func (c *countingKeys) Discover(ctx context.Context) ([]ports.KeyRef, error) {
	c.mu.Lock()
	c.n++
	c.mu.Unlock()
	return c.keys, nil
}

func (c *countingKeys) calls() int {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.n
}

const (
	loopbackPeer = "127.0.0.1:54321"
	v6Loopback   = "[::1]:54321"
	remotePeer   = "203.0.113.9:54321"
	clientKey    = "client-key-for-tests-not-a-credential"
)

// TestAdminRoutesGuard is the guard matrix: caller x entitlement -> status. Admin routes read
// pool state and can force a resync, so only the owner's own machine or a caller holding the
// configured client key may use them, whatever the pool's proxy auth mode is.
func TestAdminRoutesGuard(t *testing.T) {
	cases := []struct {
		name      string
		method    string
		path      string
		remote    string
		clientKey string // the key the server is configured with
		bearer    string
		poolKey   string
		want      int
	}{
		{"loopback no key", http.MethodGet, "/pool", loopbackPeer, "", "", "", http.StatusOK},
		{"loopback v6", http.MethodGet, "/pool", v6Loopback, "", "", "", http.StatusOK},
		{"loopback pools alias", http.MethodGet, "/pools", loopbackPeer, "", "", "", http.StatusOK},
		{"loopback status alias", http.MethodGet, "/pool/status", loopbackPeer, "", "", "", http.StatusOK},
		{"loopback reload", http.MethodPost, "/reload", loopbackPeer, "", "", "", http.StatusOK},
		// Loopback is the entitlement itself, so a wrong key off an unrelated client cannot
		// downgrade it. Recorded as a case so the behaviour is deliberate, not accidental.
		{"loopback wrong bearer", http.MethodGet, "/pool", loopbackPeer, clientKey, "Bearer nope", "", http.StatusOK},

		{"remote no key", http.MethodGet, "/pool", remotePeer, "", "", "", http.StatusForbidden},
		{"remote no key pools", http.MethodGet, "/pools", remotePeer, "", "", "", http.StatusForbidden},
		{"remote no key status", http.MethodGet, "/pool/status", remotePeer, "", "", "", http.StatusForbidden},
		{"remote reload", http.MethodPost, "/reload", remotePeer, "", "", "", http.StatusForbidden},
		// Entitlement is judged before the verb, so a wrong method from an unentitled
		// caller is still 403: the 405 surface is for callers who could have used it.
		{"remote get reload", http.MethodGet, "/reload", remotePeer, "", "", "", http.StatusForbidden},
		{"remote wrong bearer", http.MethodGet, "/pool", remotePeer, clientKey, "Bearer nope", "", http.StatusForbidden},
		{"remote bearer when server has no key", http.MethodGet, "/pool", remotePeer, "", "Bearer anything", "", http.StatusForbidden},
		{"remote empty pool key header", http.MethodGet, "/pool", remotePeer, "", "", "", http.StatusForbidden},

		{"remote bearer match", http.MethodGet, "/pool", remotePeer, clientKey, "Bearer " + clientKey, "", http.StatusOK},
		{"remote bearer match reload", http.MethodPost, "/reload", remotePeer, clientKey, "Bearer " + clientKey, "", http.StatusOK},
		{"remote pool key match", http.MethodGet, "/pool", remotePeer, clientKey, "", clientKey, http.StatusOK},
		{"remote lowercase bearer match", http.MethodGet, "/pool", remotePeer, clientKey, "bearer " + clientKey, "", http.StatusOK},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			server := newTestServer(staticKeys{{Name: "OC_A_API_KEY", Value: "sample-key-value", Provider: "ocgo"}})
			server.ClientKey = tc.clientKey

			req := httptest.NewRequest(tc.method, tc.path, nil)
			req.RemoteAddr = tc.remote
			if tc.bearer != "" {
				req.Header.Set("Authorization", tc.bearer)
			}
			if tc.poolKey != "" {
				req.Header.Set("x-ocgo-pool-key", tc.poolKey)
			}
			rec := httptest.NewRecorder()
			server.Handler().ServeHTTP(rec, req)

			if rec.Code != tc.want {
				t.Fatalf("%s %s from %s (clientKey=%q) = %d, want %d; body=%s",
					tc.method, tc.path, tc.remote, tc.clientKey, rec.Code, tc.want, rec.Body.String())
			}
		})
	}
}

// TestReloadGuardRefusesBeforeWork proves the guard is not cosmetic: a refused reload must not
// resync the pool. The gate runs before any sync on entry, so an allowed reload is exactly one
// read of the key source and a refused one is none.
func TestReloadGuardRefusesBeforeWork(t *testing.T) {
	cases := []struct {
		name   string
		remote string
		want   int
		syncs  int
	}{
		{"loopback reload resyncs", loopbackPeer, http.StatusOK, 1},
		{"remote reload does not resync", remotePeer, http.StatusForbidden, 0},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			keys := &countingKeys{keys: staticKeys{{Name: "OC_A_API_KEY", Value: "sample-key-value", Provider: "ocgo"}}}
			server := New(keys)
			server.Priority = []string{"ocgo"}

			req := httptest.NewRequest(http.MethodPost, "/reload", nil)
			req.RemoteAddr = tc.remote
			rec := httptest.NewRecorder()
			server.Handler().ServeHTTP(rec, req)

			if rec.Code != tc.want {
				t.Fatalf("status = %d, want %d; body=%s", rec.Code, tc.want, rec.Body.String())
			}
			if got := keys.calls(); got != tc.syncs {
				t.Errorf("key source read %d times, want %d (a refused reload must not resync)", got, tc.syncs)
			}
		})
	}
}

// TestAdminGateRunsBeforeSync is the regression guard for the gate order: a refused admin call
// must not make the pool read its key source at all, and only a POST may reload. The address
// is not the point, the attempt count is: syncs counts every Sync the server started.
func TestAdminGateRunsBeforeSync(t *testing.T) {
	const (
		gateLoopback = "127.0.0.1:1234"
		gateRemote   = "100.112.143.99:1234"
	)
	cases := []struct {
		name      string
		method    string
		path      string
		remote    string
		want      int
		wantAllow string
		syncs     int64
	}{
		{"remote reload is refused before any sync", http.MethodPost, "/reload", gateRemote, http.StatusForbidden, "", 0},
		{"loopback reload syncs once", http.MethodPost, "/reload", gateLoopback, http.StatusOK, "", 1},
		{"loopback get reload is not a reload", http.MethodGet, "/reload", gateLoopback, http.StatusMethodNotAllowed, http.MethodPost, 0},
		{"remote pool is refused before any sync", http.MethodGet, "/pool", gateRemote, http.StatusForbidden, "", 0},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			keys := &countingKeys{keys: staticKeys{{Name: "OC_A_API_KEY", Value: "sample-key-value", Provider: "ocgo"}}}
			server := New(keys)
			server.Priority = []string{"ocgo"}

			req := httptest.NewRequest(tc.method, tc.path, nil)
			req.RemoteAddr = tc.remote
			rec := httptest.NewRecorder()
			server.Handler().ServeHTTP(rec, req)

			if rec.Code != tc.want {
				t.Fatalf("%s %s from %s = %d, want %d; body=%s",
					tc.method, tc.path, tc.remote, rec.Code, tc.want, rec.Body.String())
			}
			if got := rec.Header().Get("Allow"); got != tc.wantAllow {
				t.Errorf("Allow = %q, want %q", got, tc.wantAllow)
			}
			if got := server.syncs.Load(); got != tc.syncs {
				t.Errorf("%s %s started %d syncs, want %d", tc.method, tc.path, got, tc.syncs)
			}
			// The counter above is the claim; the key source is the evidence behind it.
			if got := int64(keys.calls()); got != tc.syncs {
				t.Errorf("key source read %d times, want %d", got, tc.syncs)
			}
		})
	}
}

// TestReloadRejectsEveryNonPostMethod closes the verb surface rather than checking one verb: the
// method guard must not depend on which wrong method a caller happens to pick.
func TestReloadRejectsEveryNonPostMethod(t *testing.T) {
	for _, method := range []string{http.MethodGet, http.MethodHead, http.MethodPut, http.MethodPatch, http.MethodDelete, http.MethodOptions} {
		t.Run(method, func(t *testing.T) {
			keys := &countingKeys{keys: staticKeys{{Name: "OC_A_API_KEY", Value: "sample-key-value", Provider: "ocgo"}}}
			server := New(keys)
			server.Priority = []string{"ocgo"}

			req := httptest.NewRequest(method, "/reload", nil)
			req.RemoteAddr = loopbackPeer
			rec := httptest.NewRecorder()
			server.Handler().ServeHTTP(rec, req)

			if rec.Code != http.StatusMethodNotAllowed {
				t.Fatalf("%s /reload = %d, want 405; body=%s", method, rec.Code, rec.Body.String())
			}
			if got := rec.Header().Get("Allow"); got != http.MethodPost {
				t.Errorf("Allow = %q, want %q", got, http.MethodPost)
			}
			if got := server.syncs.Load(); got != 0 {
				t.Errorf("%s /reload started %d syncs, want 0", method, got)
			}
		})
	}
}

// TestHealthNeedsNoEntitlement keeps liveness usable: /health reports no credential and no
// pool membership, so a non-loopback monitor must still be able to read it.
func TestHealthNeedsNoEntitlement(t *testing.T) {
	server := newTestServer(staticKeys{{Name: "OC_A_API_KEY", Value: "sample-key-value", Provider: "ocgo"}})
	req := httptest.NewRequest(http.MethodGet, "/health", nil)
	req.RemoteAddr = remotePeer
	rec := httptest.NewRecorder()
	server.Handler().ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("non-loopback /health = %d, want 200", rec.Code)
	}
	if strings.Contains(rec.Body.String(), "sample-key-value") {
		t.Error("/health exposed key material")
	}
}

// TestProxyRouteStaysOpenWithoutClientKey is the regression guard for the workers: they call
// POST /v1/... with no bearer, and hardening the admin surface must not change that.
func TestProxyRouteStaysOpenWithoutClientKey(t *testing.T) {
	_, fake := newUpstream(t, http.StatusOK)
	withUpstreams(t, map[string]string{"ocgo": fake.URL})

	server := newTestServer(staticKeys{{Name: "OC_A_API_KEY", Value: "sample-key-value", Provider: "ocgo"}}, "ocgo")
	server.ClientKey = "" // no key configured: the proxy must stay open
	// postChat sends no Authorization header and a non-loopback RemoteAddr.
	out := postChat(t, server, "hy4-flash")
	if out.Code != http.StatusOK {
		t.Fatalf("proxy with no client key = %d, want 200; body=%s", out.Code, out.Body.String())
	}
}

// TestHTTPSnapshotLeaksNoKeyFragment is the leak test: the admin JSON must not carry the key,
// nor any prefix or suffix of it. A mask is still key material, so the field is a fixed
// placeholder and the opaque id stays, because the id is how an operator tells entries apart.
func TestHTTPSnapshotLeaksNoKeyFragment(t *testing.T) {
	const sample = "sample-key-material-DO-NOT-USE-abc123"
	server := newTestServer(staticKeys{{Name: "OC_A_API_KEY", Value: sample, Provider: "ocgo"}})
	server.Pools["ocgo"].Sync([]ports.KeyRef{{Name: "OC_A_API_KEY", Value: sample, Provider: "ocgo"}})

	req := httptest.NewRequest(http.MethodGet, "/pool", nil)
	req.RemoteAddr = loopbackPeer
	response := httptest.NewRecorder()
	server.Handler().ServeHTTP(response, req)

	if response.Code != http.StatusOK {
		t.Fatalf("loopback /pool = %d, want 200", response.Code)
	}
	body := response.Body.String()

	fragments := []struct{ name, value string }{
		{"whole key", sample},
		{"first 10", sample[:10]},
		{"last 4", sample[len(sample)-4:]},
		{"first 4", sample[:4]},
		{"middle", sample[10 : len(sample)-4]},
	}
	for _, fragment := range fragments {
		if strings.Contains(body, fragment.value) {
			t.Errorf("admin JSON contains the key's %s (%q)", fragment.name, fragment.value)
		}
	}

	var decoded struct {
		Pools map[string][]KeyStatus `json:"pools"`
	}
	if err := json.Unmarshal(response.Body.Bytes(), &decoded); err != nil {
		t.Fatalf("decode admin JSON: %v", err)
	}
	entries := decoded.Pools["ocgo"]
	if len(entries) != 1 {
		t.Fatalf("pool entries = %d, want 1", len(entries))
	}
	if entries[0].Key != RedactedKey {
		t.Errorf("key field = %q, want %q", entries[0].Key, RedactedKey)
	}
	if entries[0].ID == "" {
		t.Error("id field is empty; it is how an operator identifies an entry")
	}
	if entries[0].Name != "OC_A_API_KEY" {
		t.Errorf("name field = %q, want the env var name", entries[0].Name)
	}
}

// TestSnapshotVariantKeepsCLIMask documents the two renderings: local rendering keeps a
// readable hint, HTTP gets the placeholder. Neither variant returns the secret itself.
func TestSnapshotVariantKeepsCLIMask(t *testing.T) {
	const sample = "sample-key-material-DO-NOT-USE-abc123"
	pool := newPool("ocgo")
	pool.Sync([]ports.KeyRef{{Name: "OC_A_API_KEY", Value: sample, Provider: "ocgo"}})

	local := pool.Snapshot()
	if len(local) != 1 {
		t.Fatalf("local snapshot entries = %d, want 1", len(local))
	}
	if local[0].Key == RedactedKey {
		t.Error("local snapshot should keep a readable mask")
	}
	if local[0].Key == sample {
		t.Error("local snapshot returned the secret itself")
	}

	httpView := pool.SnapshotRedacted()
	if len(httpView) != 1 || httpView[0].Key != RedactedKey {
		t.Errorf("http snapshot key = %q, want %q", httpView[0].Key, RedactedKey)
	}
	if local[0].ID != httpView[0].ID {
		t.Error("the two variants disagree on the entry id")
	}
}

// TestRemoteIsLoopback covers the peer classification directly, including fail-closed inputs.
func TestRemoteIsLoopback(t *testing.T) {
	cases := []struct {
		remote string
		want   bool
	}{
		{"127.0.0.1:54321", true},
		{"[::1]:54321", true},
		{"127.0.0.2:80", true},
		{"::1", true},
		{"localhost:8791", true},
		{"203.0.113.9:54321", false},
		{"10.0.0.5:80", false},
		{"", false},
		{"not-an-address", false},
	}
	for _, tc := range cases {
		if got := remoteIsLoopback(tc.remote); got != tc.want {
			t.Errorf("remoteIsLoopback(%q) = %v, want %v", tc.remote, got, tc.want)
		}
	}
}
