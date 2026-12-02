package proxy

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"

	"ocgo/internal/ports"
)

// behaviour is what one fake key answers: a status and a body for every request.
type behaviour struct {
	status int
	body   string
}

const (
	bodyModelDisabled = `{"error":{"type":"permission_error","message":"Model access is disabled"}}`
	bodyUsageLimit    = `{"error":{"type":"GoUsageLimitError","message":"monthly usage limit"}}`
	bodyDataPolicy    = `{"error":{"type":"invalid_request","message":"Every provider serving this model trains on request data"}}`
	bodyUnauthorised  = `{"error":{"type":"authentication_error","message":"bad key"}}`
	bodyOK            = `{"id":"x","object":"chat.completion","choices":[]}`
)

// keyedUpstream answers per API key, and records which keys were called and for which model.
type keyedUpstream struct {
	mu       sync.Mutex
	byKey    map[string]behaviour
	calls    []string // key values, in call order
	modelsOf map[string][]string
}

func newKeyedUpstream(t *testing.T, byKey map[string]behaviour) (*keyedUpstream, *httptest.Server) {
	t.Helper()
	up := &keyedUpstream{byKey: byKey, modelsOf: map[string][]string{}}
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		key := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
		raw, _ := io.ReadAll(r.Body)
		up.mu.Lock()
		up.calls = append(up.calls, key)
		up.modelsOf[key] = append(up.modelsOf[key], ModelOf(raw))
		b, ok := up.byKey[key]
		up.mu.Unlock()
		if !ok {
			b = behaviour{status: http.StatusUnauthorized, body: bodyUnauthorised}
		}
		if b.status == http.StatusOK {
			w.Header().Set("Content-Type", "application/json")
		}
		w.WriteHeader(b.status)
		io.WriteString(w, b.body)
	}))
	t.Cleanup(server.Close)
	return up, server
}

func (u *keyedUpstream) callCount() int {
	u.mu.Lock()
	defer u.mu.Unlock()
	return len(u.calls)
}

func (u *keyedUpstream) calledKeys() []string {
	u.mu.Lock()
	defer u.mu.Unlock()
	return append([]string(nil), u.calls...)
}

// poolKeys builds n keys named OC_K1..OC_Kn with values sk-1..sk-n.
func poolKeys(n int) staticKeys {
	keys := make(staticKeys, 0, n)
	for i := 1; i <= n; i++ {
		keys = append(keys, ports.KeyRef{
			Name: "OC_K" + string(rune('0'+i)), Value: "oc_sk_" + string(rune('0'+i)), Provider: "ocgo",
		})
	}
	return keys
}

// keyValue is the value poolKeys assigns to key number i (1-based).
func keyValue(i int) string { return "oc_sk_" + string(rune('0'+i)) }

func parkedScopes(t *testing.T, server *Server, value string) []string {
	t.Helper()
	for _, status := range server.Pools["ocgo"].Snapshot() {
		if status.Key == Mask(value) {
			return status.Parked
		}
	}
	t.Fatalf("no key %s in pool", value)
	return nil
}

func servedBy(server *Server, model string) []string {
	var names []string
	for _, key := range server.Pools["ocgo"].CandidatesFor(0, model) {
		names = append(names, key.Value)
	}
	return names
}

func hasString(list []string, want string) bool {
	for _, item := range list {
		if item == want {
			return true
		}
	}
	return false
}

// Defects 1 and 2: parking is per (key, model) or per (key, quota tier), and only a 401 parks
// the whole key. A 400 invalid_request must fail over instead of reaching the client.
func TestScopedParkingAndFailover(t *testing.T) {
	cases := []struct {
		name      string
		model     string
		fail      behaviour
		wantModel string // a model the failing key must still be eligible for
		wantPark  string // the scope recorded on the failing key
		wholeKey  bool   // true when the whole key must be unusable for every model
	}{
		{"403 parks the model only", "hy4-flash", behaviour{403, bodyModelDisabled},
			"iceman-contributor-free", "model:hy4-flash", false},
		{"429 paid parks the paid tier", "hy4-flash", behaviour{429, bodyUsageLimit},
			"iceman-contributor-free", "tier:paid", false},
		{"400 invalid_request parks the model only", "iceman-contributor-free", behaviour{400, bodyDataPolicy},
			"hy4-flash", "model:iceman-contributor-free", false},
		{"401 parks the whole key", "hy4-flash", behaviour{401, bodyUnauthorised},
			"iceman-contributor-free", "", true},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			up, fake := newKeyedUpstream(t, map[string]behaviour{
				keyValue(1): tc.fail,
				keyValue(2): {http.StatusOK, bodyOK},
			})
			withUpstreams(t, map[string]string{"ocgo": fake.URL})
			server := newTestServer(poolKeys(2), "ocgo")

			rec := postChat(t, server, tc.model)
			if rec.Code != http.StatusOK {
				t.Fatalf("client got %d, want failover to key 2 and 200; body=%s", rec.Code, rec.Body)
			}
			if got := up.calledKeys(); len(got) != 2 || got[1] != keyValue(2) {
				t.Fatalf("calls %v, want key 1 then key 2", got)
			}

			if tc.wholeKey {
				if hasString(servedBy(server, tc.wantModel), keyValue(1)) {
					t.Errorf("401 must park the whole key; key 1 still eligible for %s", tc.wantModel)
				}
				return
			}
			if !hasString(parkedScopes(t, server, keyValue(1)), tc.wantPark) {
				t.Errorf("parked scopes %v, want %s", parkedScopes(t, server, keyValue(1)), tc.wantPark)
			}
			if !hasString(servedBy(server, tc.wantModel), keyValue(1)) {
				t.Errorf("key 1 must stay eligible for %s after a %s on %s",
					tc.wantModel, tc.name, tc.model)
			}
		})
	}
}

// Defect 3 and the seven-key case: keys parked for hy4-flash are skipped without spending an
// attempt, so the one key that serves it is reached within MaxAttempts.
func TestParkedKeysDoNotConsumeAttempts(t *testing.T) {
	byKey := map[string]behaviour{}
	for i := 1; i <= 6; i++ {
		byKey[keyValue(i)] = behaviour{429, bodyUsageLimit}
	}
	byKey[keyValue(7)] = behaviour{http.StatusOK, bodyOK}
	up, fake := newKeyedUpstream(t, byKey)
	withUpstreams(t, map[string]string{"ocgo": fake.URL})
	server := newTestServer(poolKeys(7), "ocgo")
	server.MaxAttempts = 3

	// Requests 1 and 2 burn keys 1-3 and 4-6 on the monthly limit; request 3 must reach key 7.
	for attempt := 1; attempt <= 2; attempt++ {
		if rec := postChat(t, server, "hy4-flash"); rec.Code != http.StatusServiceUnavailable {
			t.Fatalf("request %d: got %d, want 503 while keys are still walking into limits", attempt, rec.Code)
		}
	}
	before := up.callCount()
	rec := postChat(t, server, "hy4-flash")
	if rec.Code != http.StatusOK {
		t.Fatalf("request 3: got %d, want 200 from key 7; body=%s", rec.Code, rec.Body)
	}
	calls := up.calledKeys()[before:]
	if len(calls) != 1 || calls[0] != keyValue(7) {
		t.Errorf("request 3 calls %v, want only key 7 (parked keys must be skipped unseen)", calls)
	}
}

// Defect 5: a non-approved model fails fast, names the allow-list, and costs no key.
func TestNonApprovedModelFailsFastWithoutParking(t *testing.T) {
	up, fake := newKeyedUpstream(t, map[string]behaviour{keyValue(1): {http.StatusOK, bodyOK}})
	withUpstreams(t, map[string]string{"ocgo": fake.URL})
	server := newTestServer(poolKeys(1), "ocgo")

	rec := postChat(t, server, "deepseek-v4.1-flash")
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("got %d, want 400", rec.Code)
	}
	for _, want := range ApprovedModels {
		if !strings.Contains(rec.Body.String(), want) {
			t.Errorf("message %q does not name approved model %s", rec.Body, want)
		}
	}
	if up.callCount() != 0 {
		t.Errorf("non-approved model reached upstream %d times", up.callCount())
	}
	if parked := parkedScopes(t, server, keyValue(1)); len(parked) != 0 {
		t.Errorf("non-approved model parked key: %v", parked)
	}
}

// Defect 4: /v1/models advertises the approved ids, including hy4-flash.
func TestModelsAdvertisesApprovedModels(t *testing.T) {
	_, fake := newKeyedUpstream(t, map[string]behaviour{keyValue(1): {http.StatusOK, bodyOK}})
	withUpstreams(t, map[string]string{"ocgo": fake.URL})
	server := newTestServer(poolKeys(1), "ocgo")
	server.Keys = poolKeys(1)

	req := httptest.NewRequest(http.MethodGet, "/v1/models", nil)
	req.Header.Set("Authorization", "Bearer "+testClientKey)
	rec := httptest.NewRecorder()
	server.Handler().ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("got %d", rec.Code)
	}
	var out struct {
		Data []struct {
			ID string `json:"id"`
		} `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &out); err != nil {
		t.Fatal(err)
	}
	got := map[string]bool{}
	for _, model := range out.Data {
		got[model.ID] = true
	}
	for _, want := range ApprovedModels {
		if !got[want] {
			t.Errorf("/v1/models omits %s: %s", want, rec.Body)
		}
	}
}

// Defect 2 as the operator observed it: an iceman request routed first to a key that returns a
// data-policy 400 must be answered by the next key, not returned to the client.
func TestIcemanFailsOverPastDataPolicy400(t *testing.T) {
	up, fake := newKeyedUpstream(t, map[string]behaviour{
		keyValue(1): {http.StatusBadRequest, bodyDataPolicy},
		keyValue(2): {http.StatusOK, bodyOK},
	})
	withUpstreams(t, map[string]string{"ocgo": fake.URL})
	server := newTestServer(poolKeys(2), "ocgo")

	rec := postChat(t, server, "iceman-contributor-free")
	if rec.Code != http.StatusOK {
		t.Fatalf("client got %d, want 200 from key 2; body=%s", rec.Code, rec.Body)
	}
	if up.callCount() != 2 {
		t.Errorf("upstream calls %d, want 2", up.callCount())
	}
}

// A 400 that is the client's own fault is still relayed, not punished across every key.
func TestClientMalformed400IsRelayed(t *testing.T) {
	up, fake := newKeyedUpstream(t, map[string]behaviour{
		keyValue(1): {http.StatusBadRequest, `{"error":{"type":"bad_request","message":"max_tokens too large"}}`},
		keyValue(2): {http.StatusOK, bodyOK},
	})
	withUpstreams(t, map[string]string{"ocgo": fake.URL})
	server := newTestServer(poolKeys(2), "ocgo")

	rec := postChat(t, server, "hy4-flash")
	if rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), "max_tokens") {
		t.Fatalf("got %d %s, want the upstream 400 relayed", rec.Code, rec.Body)
	}
	if up.callCount() != 1 {
		t.Errorf("upstream calls %d, want 1 (no failover for a non-invalid_request 400)", up.callCount())
	}
}
