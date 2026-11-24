package proxy

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"ocgo/internal/ports"
)


func gatewayAuth(req *http.Request) {
	req.Header.Set("Authorization", "Bearer "+testClientKey)
	req.RemoteAddr = "127.0.0.1:12345"
}
func TestGatewayFamiliesAndExplicitModelOwnership(t *testing.T) {
	for name, prefix := range map[string]string{"openrouter": "OR_", "nvidia": "NV_", "kilo": "KG_"} {
		family, ok := Families[name]
		if !ok || family.NamePrefix != prefix || !family.RateLimited {
			t.Errorf("family %q = %#v, exists=%v", name, family, ok)
		}
	}
	for name, want := range map[string]string{
		"openrouter": "https://openrouter.ai/api",
		"nvidia":     "https://integrate.api.nvidia.com",
		"kilo":       "https://ai-gateway.kilo.ai/api",
	} {
		if got := Families[name].Upstream; got != want {
			t.Errorf("%s upstream = %q, want %q", name, got, want)
		}
	}
	checks := []struct{ model, want string }{
		{"openrouter/free", "openrouter"}, {"meta/llama-3.1-8b-instruct", "ocgo"},
		{"nvidia/nemotron-3.5-super-vl-120b-a12b", "nvidia"},
		{"kilo-auto/free", "kilo"}, {"anthropic/claude-sonnet-4.6", "ocgo"},
	}
	server := New(nil)
	for _, check := range checks {
		if got := server.familyForModel(check.model, "ocgo"); got != check.want {
			t.Errorf("familyForModel(%q) = %q, want %q", check.model, got, check.want)
		}
	}
}

func TestParseFreeCataloguesByProviderContract(t *testing.T) {
	openRouter := `{"data":[{"id":"vendor/model:free"},{"id":"vendor/model-paid"},{"id":"openrouter/free"},{"id":"foo/free","pricing":{"prompt":"0","completion":"0"}}]}`
	if got := parseModelCatalogue(strings.NewReader(openRouter), "openrouter"); len(got) != 1 || got[0] != "vendor/model:free" {
		t.Fatalf("OpenRouter free list = %v", got)
	}
	kilo := `{"data":[{"id":"vendor/model:free"},{"id":"vendor/model-paid"},{"id":"vendor/metadata-free","free":true}]}`
	if got := parseModelCatalogue(strings.NewReader(kilo), "kilo"); len(got) != 2 || got[0] != "vendor/model:free" || got[1] != "vendor/metadata-free" {
		t.Fatalf("Kilo free list = %v", got)
	}
	nvidia := `{"data":[{"id":"nvidia/nemotron-free","free":true},{"id":"nvidia/nemotron-zero","pricing":{"prompt":"0","completion":"0"}},{"id":"nvidia/nemotron-paid","pricing":{"prompt":"0.1","completion":"0.2"}}]}`
	if got := parseModelCatalogue(strings.NewReader(nvidia), "nvidia"); len(got) != 2 || got[0] != "nvidia/nemotron-free" || got[1] != "nvidia/nemotron-zero" {
		t.Fatalf("NVIDIA must require explicit free metadata; got %v", got)
	}
}

func TestProviderSpecificAliasesAndExplicitModels(t *testing.T) {
	if family, ok := freeAliasFamily("free", "free"); !ok || family != "" {
		t.Fatalf("generic free alias = %q, %v", family, ok)
	}
	if family, ok := freeAliasFamily("openrouter-free", "free"); !ok || family != "openrouter" {
		t.Fatalf("OpenRouter alias = %q, %v", family, ok)
	}
	if family, ok := freeAliasFamily("nv-free", "free"); !ok || family != "nvidia" {
		t.Fatalf("NVIDIA alias = %q, %v", family, ok)
	}
	if family, ok := freeAliasFamily("kg-free", "free"); !ok || family != "kilo" {
		t.Fatalf("Kilo alias = %q, %v", family, ok)
	}
	if _, ok := freeAliasFamily("anthropic/claude-opus-4.7", "free"); ok {
		t.Fatal("a concrete model must not be treated as an alias")
	}
}

func TestFreeCatalogueUsesProviderSpecificModelsEndpoint(t *testing.T) {
	for _, test := range []struct {
		family, mount, path, model string
	}{
		{"openrouter", "/openrouter", "/v1/models", "qwen/qwen3-32b:free"},
		{"nvidia", "/nvidia", "/v1/models", "nvidia/nemotron-3.5-super-vl-120b-a12b"},
		{"kilo", "/kilo", "/v1/models", "minimax/minimax-m2.1:free"},
	} {
		t.Run(test.family, func(t *testing.T) {
			var seenPath string
			fake := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				seenPath = r.URL.Path
				w.Header().Set("Content-Type", "application/json")
				if test.family == "nvidia" {
					w.Write([]byte(`{"data":[{"id":"` + test.model + `","free":true}]}`))
					return
				}
				w.Write([]byte(`{"data":[{"id":"` + test.model + `"}]}`))
			}))
			defer fake.Close()
			original := Families[test.family]
			original.Upstream = fake.URL
			Families[test.family] = original
			t.Cleanup(func() { Families[test.family] = original })

			server := New(staticKeys{{Name: test.family + "_API_KEY", Value: "test-token", Provider: test.family}})
			server.Pools[test.family].Sync([]ports.KeyRef{{Name: test.family + "_API_KEY", Value: "test-token", Provider: test.family}})
			got := server.catalogue(context.Background(), test.family)
			if seenPath != test.path {
				t.Fatalf("catalogue path = %q, want %q", seenPath, test.path)
			}
			if len(got) != 1 || got[0] != test.model {
				t.Fatalf("catalogue = %v, want [%s]", got, test.model)
			}
		})
	}
}

func TestProviderRetryAfterAndResetParsingBoundaries(t *testing.T) {
	now := time.Date(2026, 11, 24, 10, 0, 0, 0, time.UTC)
	tests := []struct {
		name, value string
		want        time.Duration
		ok          bool
	}{
		{"delta seconds", "12", 12 * time.Second, true},
		{"unix seconds", "1795514405", 5 * time.Second, true},
		{"unix milliseconds", "1795514405000", 5 * time.Second, true},
		{"HTTP date", now.Add(9 * time.Second).Format(http.TimeFormat), 9 * time.Second, true},
		{"malformed", "nextweek", 0, false},
		{"huge relative", "999999999999999999999999", 0, false},
		{"negative", "-5", 0, false},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			got, ok := parseResetTime(test.value, now)
			if ok != test.ok {
				t.Fatalf("ok = %v, want %v", ok, test.ok)
			}
			if ok && got.Sub(now) != test.want {
				t.Fatalf("delta = %s, want %s", got.Sub(now), test.want)
			}
		})
	}
	header := make(http.Header)
	header.Set("X-RateLimit-Reset", fmt.Sprint(now.Add(3*time.Hour).UnixMilli()))
	if got := providerRetryAfter("openrouter", header, now); got != 15*time.Minute {
		t.Errorf("huge reset bound = %s, want 15m", got)
	}
	header.Set("Retry-After", now.Add(8*time.Second).Format(http.TimeFormat))
	if got := providerRetryAfter("openrouter", header, now); got != 8*time.Second {
		t.Errorf("Retry-After precedence = %s, want 8s", got)
	}
	header.Set("Retry-After", "999999999999999999999999")
	if got := providerRetryAfter("openrouter", header, now); got != 0 {
		t.Errorf("malformed Retry-After = %s, want no explicit delay", got)
	}
	header.Del("Retry-After")
	if got := providerRetryAfter("ocgo", header, now); got != 0 {
		t.Errorf("legacy reset header should not affect quota provider = %s", got)
	}
}

func TestRateLimitedPoolCooldownIsBoundedWithoutQuotaCounters(t *testing.T) {
	pool := newPool("kilo")
	key := &Key{ID: "safe-id"}
	wait := pool.RecordFailure(key, "rate", http.StatusTooManyRequests, 72*time.Hour)
	if wait != 15*time.Minute {
		t.Fatalf("cooldown = %s, want 15m cap", wait)
	}
	status := pool.Snapshot()
	if len(status) != 0 {
		t.Fatalf("unsynced pool status = %v", status)
	}
	if key.Fail != 1 || key.LastStatus != http.StatusTooManyRequests || key.CooldownUntil.Sub(time.Now()) > 15*time.Minute {
		t.Fatalf("rate-limit state = %#v", key)
	}
	if classifyForFamily("kilo", 429) != "rate" || classifyForFamily("minimax", 429) != "rate" {
		t.Fatal("429 classification must remain rate-limited, not plan quota")
	}
	short := &Key{ID: "short-retry"}
	if got := pool.RecordFailure(short, "rate", http.StatusTooManyRequests, 8*time.Second); got != 8*time.Second {
		t.Fatalf("explicit Retry-After cooldown = %s, want 8s", got)
	}
}

func TestRateLimitedPoolDoesNotSelectCoolingKeys(t *testing.T) {
	pool := newPool("openrouter")
	pool.Sync([]ports.KeyRef{{Name: "OR_PRIMARY_API_KEY", Value: "openrouter-cooldown-test", Provider: "openrouter"}})
	key := pool.keys[0]
	pool.RecordFailure(key, "rate", http.StatusTooManyRequests, time.Minute)
	if got := pool.Candidates(1); len(got) != 0 {
		t.Fatalf("cooling gateway candidates = %v, want none", got)
	}
	key.CooldownUntil = time.Now().Add(-time.Second)
	if got := pool.Candidates(1); len(got) != 1 || got[0] != key {
		t.Fatalf("ready gateway candidates = %v, want the recovered key", got)
	}
}

func TestGatewayPublicRoutesModelPinsMaskAndHealth(t *testing.T) {
	for _, test := range []struct {
		family, mount, model, wantPath, wantModel string
	}{
		{"openrouter", "/openrouter", "qwen/qwen3-32b:free", "/v1/chat/completions", "qwen/qwen3-32b:free"},
		{"nvidia", "/nvidia", "nvidia/nemotron-3.5-super-vl-120b-a12b", "/v1/chat/completions", "nvidia/nemotron-3.5-super-vl-120b-a12b"},
		{"kilo", "/kilo", "minimax/minimax-m2.1:free", "/v1/chat/completions", "minimax/minimax-m2.1:free"},
	} {
		t.Run(test.family, func(t *testing.T) {
			rec, fake := newUpstream(t, http.StatusOK)
			withUpstreams(t, map[string]string{test.family: fake.URL})
			ref := ports.KeyRef{Name: strings.ToUpper(test.family) + "_A_API_KEY", Value: "provider-secret-test-value", Provider: test.family}
			server := newTestServer(staticKeys{ref}, test.family)
			if test.family == "nvidia" {
				server.FreeModels = []string{test.model}
			}
			body := fmt.Sprintf(`{"model":%q,"messages":[{"role":"user","content":"hello"}]}`, test.model)
			req := httptest.NewRequest(http.MethodPost, test.mount+"/v1/chat/completions", strings.NewReader(body))
	gatewayAuth(req)
			req.Header.Set("Content-Type", "application/json")
			resp := httptest.NewRecorder()
			server.Handler().ServeHTTP(resp, req)
			if resp.Code != http.StatusOK {
				t.Fatalf("mounted chat status=%d body=%s", resp.Code, resp.Body.String())
			}
			modelsReq := httptest.NewRequest(http.MethodGet, test.mount+"/v1/models", nil)
	gatewayAuth(modelsReq)
			modelsResp := httptest.NewRecorder()
			server.Handler().ServeHTTP(modelsResp, modelsReq)
			if modelsResp.Code != http.StatusOK {
				t.Fatalf("mounted models status=%d body=%s", modelsResp.Code, modelsResp.Body.String())
			}
			models, _, paths := rec.seen()
			if len(models) != 2 || models[0] != test.wantModel || len(paths) != 2 || paths[0] != test.wantPath || paths[1] != "/v1/models" {
				t.Fatalf("forwarded models=%v paths=%v, want [%s] [%s]", models, paths, test.wantModel, test.wantPath)
			}

			poolReq := httptest.NewRequest(http.MethodGet, "/pool", nil)
	gatewayAuth(poolReq)
			poolResp := httptest.NewRecorder()
			server.Handler().ServeHTTP(poolResp, poolReq)
			if strings.Contains(poolResp.Body.String(), ref.Value) || !strings.Contains(poolResp.Body.String(), "rateLimited") {
				t.Fatalf("pool status leaked credential or omitted rate-limit state: %s", poolResp.Body.String())
			}
			healthReq := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	gatewayAuth(healthReq)
			healthResp := httptest.NewRecorder()
			server.Handler().ServeHTTP(healthResp, healthReq)
			if healthResp.Code != http.StatusOK || !strings.Contains(healthResp.Body.String(), `"`+test.family+`": 1`) {
				t.Fatalf("health response missing %s pool: %s", test.family, healthResp.Body.String())
			}

			reloadReq := httptest.NewRequest(http.MethodPost, "/reload", nil)
	gatewayAuth(reloadReq)
			reloadResp := httptest.NewRecorder()
			server.Handler().ServeHTTP(reloadResp, reloadReq)
			if reloadResp.Code != http.StatusOK || !strings.Contains(reloadResp.Body.String(), `"`+test.family+`": 1`) {
				t.Fatalf("reload response missing %s pool: %s", test.family, reloadResp.Body.String())
			}
		})
	}
}

func TestGatewayRejectsUnverifiedPaidModelBeforeForwarding(t *testing.T) {
	for _, test := range []struct{ family, path, model string }{
		{"openrouter", "/openrouter/v1/chat/completions", "anthropic/claude-sonnet-4.6"},
		{"nvidia", "/nvidia/v1/chat/completions", "meta/llama-paid"},
		{"kilo", "/kilo/v1/chat/completions", "anthropic/claude-sonnet-4.6"},
	} {
		t.Run(test.family, func(t *testing.T) {
			rec, fake := newUpstream(t, http.StatusOK)
			withUpstreams(t, map[string]string{test.family: fake.URL})
			ref := ports.KeyRef{Name: "test", Value: "provider-secret-test-value", Provider: test.family}
			server := newTestServer(staticKeys{ref}, test.family)
			body := fmt.Sprintf(`{"model":%q,"messages":[{"role":"user","content":"hi"}]}`, test.model)
			req := httptest.NewRequest(http.MethodPost, test.path, strings.NewReader(body))
	gatewayAuth(req)
			resp := httptest.NewRecorder()
			server.Handler().ServeHTTP(resp, req)
			if resp.Code != http.StatusBadRequest {
				t.Fatalf("status = %d, want 400", resp.Code)
			}
			models, _, _ := rec.seen()
			for _, forwarded := range models {
				if forwarded == test.model {
					t.Fatalf("unverified model was forwarded: %v", models)
				}
			}
		})
	}
}

func TestExplicitProviderModelPinsAreNotOverridden(t *testing.T) {
	for _, test := range []struct{ slug, family, model string }{
		{"openrouter-pool", "openrouter", "vendor/model:free"},
		{"nvidia", "nvidia", "nvidia/nemotron-3.5-super-vl-120b-a12b"},
		{"kilo-pool", "kilo", "vendor/model:free"},
	} {
		if got := pinnedModelFamily(test.slug + ":" + test.model); got != test.family {
			t.Errorf("pinnedModelFamily = %q, want %q", got, test.family)
		}
		if got := StripProviderPrefix(test.slug + ":" + test.model); got != test.model {
			t.Errorf("StripProviderPrefix = %q, want %q", got, test.model)
		}
	}
}

func TestExplicitProviderPinSelectsGatewayOnBareV1Route(t *testing.T) {
	openRouterRec, openRouterUpstream := newUpstream(t, http.StatusOK)
	ocgoRec, ocgoUpstream := newUpstream(t, http.StatusOK)
	withUpstreams(t, map[string]string{"openrouter": openRouterUpstream.URL, "ocgo": ocgoUpstream.URL})
	keys := staticKeys{
		{Name: "OR_A_API_KEY", Value: "openrouter-pin-test-key", Provider: "openrouter"},
		{Name: "OC_A_API_KEY", Value: "oc_sk_pin_test", Provider: "ocgo"},
	}
	server := newTestServer(keys, "ocgo", "openrouter")
	body := `{"model":"openrouter-pool:qwen/qwen3-32b:free","messages":[{"role":"user","content":"hi"}]}`
	req := httptest.NewRequest(http.MethodPost, "/v1/chat/completions", strings.NewReader(body))
	gatewayAuth(req)
	resp := httptest.NewRecorder()
	server.Handler().ServeHTTP(resp, req)
	if resp.Code != http.StatusOK {
		t.Fatalf("status = %d, body=%s", resp.Code, resp.Body.String())
	}
	models, _, _ := openRouterRec.seen()
	if len(models) != 1 || models[0] != "qwen/qwen3-32b:free" {
		t.Fatalf("OpenRouter got models %v", models)
	}
	if models, _, _ := ocgoRec.seen(); len(models) != 0 {
		t.Fatalf("explicit pin was overridden by ocgo: %v", models)
	}
}

func TestGateway429HonorsRetryAfterAndKeepsResetAsFallback(t *testing.T) {
	var gatewayCalls int
	fake := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gatewayCalls++
		w.Header().Set("Retry-After", "2")
		w.Header().Set("X-RateLimit-Reset", fmt.Sprint(time.Now().Add(30*time.Minute).Unix()))
		w.WriteHeader(http.StatusTooManyRequests)
	}))
	defer fake.Close()
	nvidiaRec, nvidiaUpstream := newUpstream(t, http.StatusOK)
	withUpstreams(t, map[string]string{"openrouter": fake.URL, "nvidia": nvidiaUpstream.URL})
	refs := staticKeys{
		{Name: "OR_PRIMARY_API_KEY", Value: "openrouter-test-secret", Provider: "openrouter"},
		{Name: "NV_PRIMARY_API_KEY", Value: "nvidia-test-secret", Provider: "nvidia"},
	}
	server := newTestServer(refs, "openrouter", "nvidia")
	body := `{"model":"nvidia/nemotron:free","messages":[{"role":"user","content":"hello"}]}`
	request := func() *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodPost, "/openrouter/v1/chat/completions", strings.NewReader(body))
	gatewayAuth(req)
		resp := httptest.NewRecorder()
		server.Handler().ServeHTTP(resp, req)
		return resp
	}
	resp := request()
	if resp.Code != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, want exhausted explicitly selected provider after 429", resp.Code)
	}
	status := server.Pools["openrouter"].Snapshot()
	if len(status) != 1 || status[0].LastStatus != http.StatusTooManyRequests {
		t.Fatalf("gateway key status = %#v", status)
	}
	parked := strings.Join(status[0].Parked, ",")
	if !strings.Contains(parked, "tier:") {
		t.Fatalf("expected tier park after 429, got %#v", status[0].Parked)
	}
	// Per-model/tier parking is preserved; key-level cooldown may remain ready.
	if status[0].State == "cooling" && (status[0].CooldownSeconds <= 0 || status[0].CooldownSeconds > 3) {
		t.Fatalf("Retry-After cooldown = %.2fs, want approximately 2s, not reset fallback", status[0].CooldownSeconds)
	}
	if got, _, _ := nvidiaRec.seen(); len(got) != 0 {
		t.Fatalf("explicit OpenRouter request fell over to NVIDIA: %v", got)
	}
	if second := request(); second.Code != http.StatusServiceUnavailable {
		t.Fatalf("request during cooldown status = %d, want 503", second.Code)
	}
	if gatewayCalls != 1 {
		t.Fatalf("cooling OpenRouter key retried %d times, want one initial attempt", gatewayCalls)
	}
}

func TestGatewayKeyFailoverMovesPastRateLimitedKey(t *testing.T) {
	var mu sync.Mutex
	var auths, models []string
	fake := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requestBody, _ := io.ReadAll(r.Body)
		auth := r.Header.Get("Authorization")
		mu.Lock()
		auths = append(auths, auth)
		models = append(models, ModelOf(requestBody))
		mu.Unlock()
		if auth == "Bearer openrouter-key-a" {
			w.Header().Set("Retry-After", "1")
			w.WriteHeader(http.StatusTooManyRequests)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = io.WriteString(w, `{"id":"ok","choices":[]}`)
	}))
	defer fake.Close()
	withUpstreams(t, map[string]string{"openrouter": fake.URL})
	keys := staticKeys{
		{Name: "OR_A_API_KEY", Value: "openrouter-key-a", Provider: "openrouter"},
		{Name: "OR_B_API_KEY", Value: "openrouter-key-b", Provider: "openrouter"},
	}
	server := newTestServer(keys, "openrouter")
	server.MaxAttempts = 2
	server.FreeModels = []string{"vendor/one:free", "vendor/two:free"}
	for i := 0; i < 2; i++ {
		body := `{"model":"openrouter-free","messages":[{"role":"user","content":"same conversation"}]}`
		req := httptest.NewRequest(http.MethodPost, "/openrouter/v1/chat/completions", strings.NewReader(body))
	gatewayAuth(req)
		req.Header.Set("x-session-id", "conversation-failover")
		resp := httptest.NewRecorder()
		server.Handler().ServeHTTP(resp, req)
		if resp.Code != http.StatusOK {
			t.Fatalf("request %d status = %d, want 200 after second key succeeds; body=%s", i, resp.Code, resp.Body.String())
		}
	}
	mu.Lock()
	gotAuths := append([]string(nil), auths...)
	gotModels := append([]string(nil), models...)
	mu.Unlock()
	if len(gotAuths) != 3 || gotAuths[0] != "Bearer openrouter-key-a" || gotAuths[1] != "Bearer openrouter-key-b" || gotAuths[2] != "Bearer openrouter-key-b" {
		t.Fatalf("key failover/stickiness order = %v", gotAuths)
	}
	if len(gotModels) != 3 || gotModels[0] != gotModels[1] || gotModels[1] != gotModels[2] {
		t.Fatalf("free model alias changed during key failover/session reuse: %v", gotModels)
	}
}

func TestGatewayAliasModelFailureRetriesNextModelAndKeepsProviderPinned(t *testing.T) {
	var mu sync.Mutex
	var models []string
	fake := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requestBody, _ := io.ReadAll(r.Body)
		model := ModelOf(requestBody)
		mu.Lock()
		models = append(models, model)
		mu.Unlock()
		if model == "vendor/one:free" {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = io.WriteString(w, `{"id":"ok","choices":[]}`)
	}))
	defer fake.Close()
	ocgoRec, ocgoUpstream := newUpstream(t, http.StatusOK)
	withUpstreams(t, map[string]string{"openrouter": fake.URL, "ocgo": ocgoUpstream.URL})
	keys := staticKeys{
		{Name: "OR_A_API_KEY", Value: "openrouter-affinity-test-key", Provider: "openrouter"},
		{Name: "OC_A_API_KEY", Value: "oc_sk_affinity_test", Provider: "ocgo"},
	}
	server := newTestServer(keys, "openrouter", "ocgo")
	server.MaxAttempts = 1
	server.FreeModels = []string{"vendor/one:free", "vendor/two:free"}
	request := func() *httptest.ResponseRecorder {
		body := `{"model":"openrouter-free","messages":[{"role":"user","content":"same conversation"}]}`
		req := httptest.NewRequest(http.MethodPost, "/openrouter/v1/chat/completions", strings.NewReader(body))
	gatewayAuth(req)
		req.Header.Set("x-session-id", "model-failover-affinity")
		resp := httptest.NewRecorder()
		server.Handler().ServeHTTP(resp, req)
		return resp
	}
	for i := 0; i < 2; i++ {
		resp := request()
		if resp.Code != http.StatusOK {
			t.Fatalf("request %d status = %d, want 200 after alias failover; body=%s", i, resp.Code, resp.Body.String())
		}
	}
	mu.Lock()
	gotModels := append([]string(nil), models...)
	mu.Unlock()
	if len(gotModels) != 3 || !strings.HasSuffix(gotModels[0], "one:free") || !strings.HasSuffix(gotModels[1], "two:free") || gotModels[1] != gotModels[2] {
		t.Fatalf("alias failure retry/model affinity sequence = %v", gotModels)
	}
	if got, _, _ := ocgoRec.seen(); len(got) != 0 {
		t.Fatalf("failed OpenRouter alias changed provider on retry: ocgo received %v", got)
	}
	if status := server.Pools["openrouter"].Snapshot(); len(status) != 1 || status[0].State != "ready" || status[0].Fail != 0 {
		t.Fatalf("model-unavailable response must not cool key: %#v", status)
	}
}

func TestGatewayAliasExhaustionIsRequestScopedAndDoesNotLeakAcrossSessions(t *testing.T) {
	var mu sync.Mutex
	var models []string
	failAll := true
	fake := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requestBody, _ := io.ReadAll(r.Body)
		mu.Lock()
		models = append(models, ModelOf(requestBody))
		shouldFail := failAll
		mu.Unlock()
		if shouldFail {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = io.WriteString(w, `{"id":"ok","choices":[]}`)
	}))
	defer fake.Close()
	ocgoRec, ocgoUpstream := newUpstream(t, http.StatusOK)
	withUpstreams(t, map[string]string{"openrouter": fake.URL, "ocgo": ocgoUpstream.URL})
	keys := staticKeys{
		{Name: "OR_A_API_KEY", Value: "openrouter-epoch-test-key", Provider: "openrouter"},
		{Name: "OC_A_API_KEY", Value: "oc_sk_epoch_test", Provider: "ocgo"},
	}
	server := newTestServer(keys, "openrouter", "ocgo")
	server.MaxAttempts = 1
	server.FreeModels = []string{"vendor/one:free", "vendor/two:free"}
	request := func(session string) *httptest.ResponseRecorder {
		body := `{"model":"openrouter-free","messages":[{"role":"user","content":"hello"}]}`
		req := httptest.NewRequest(http.MethodPost, "/openrouter/v1/chat/completions", strings.NewReader(body))
	gatewayAuth(req)
		req.Header.Set("x-session-id", session)
		resp := httptest.NewRecorder()
		server.Handler().ServeHTTP(resp, req)
		return resp
	}
	if resp := request("exhausted-session"); resp.Code != http.StatusServiceUnavailable {
		t.Fatalf("all-candidate failure status = %d, want 503", resp.Code)
	}
	mu.Lock()
	firstRequest := append([]string(nil), models...)
	models = nil
	failAll = false
	mu.Unlock()
	if len(firstRequest) != 2 || firstRequest[0] != "vendor/one:free" || firstRequest[1] != "vendor/two:free" {
		t.Fatalf("candidate exhaustion tried %d models or repeated: %v", len(firstRequest), firstRequest)
	}
	if resp := request("exhausted-session"); resp.Code != http.StatusOK {
		t.Fatalf("same session fresh episode after exhaustion status = %d, want 200", resp.Code)
	}
	mu.Lock()
	secondRequest := append([]string(nil), models...)
	mu.Unlock()
	if len(secondRequest) != 1 || secondRequest[0] != "vendor/one:free" {
		t.Fatalf("failed candidate set leaked across requests: %v", secondRequest)
	}
	if resp := request("separate-session"); resp.Code != http.StatusOK {
		t.Fatalf("separate session status = %d, want 200", resp.Code)
	}
	mu.Lock()
	thirdRequest := append([]string(nil), models[1:]...)
	mu.Unlock()
	if len(thirdRequest) != 1 || thirdRequest[0] != "vendor/one:free" {
		t.Fatalf("candidate preference leaked across sessions: %v", thirdRequest)
	}
	if got, _, _ := ocgoRec.seen(); len(got) != 0 {
		t.Fatalf("exhausted OpenRouter alias crossed into OCGO: %v", got)
	}
}

func TestGatewayAliasKeepsModelAndKeyPinnedForSession(t *testing.T) {
	var mu sync.Mutex
	var auths, models []string
	fake := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Model string `json:"model"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		mu.Lock()
		auths = append(auths, r.Header.Get("Authorization"))
		models = append(models, body.Model)
		mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		_, _ = io.WriteString(w, `{"id":"ok","choices":[]}`)
	}))
	defer fake.Close()
	withUpstreams(t, map[string]string{"openrouter": fake.URL})
	keys := staticKeys{
		{Name: "OR_A_API_KEY", Value: "openrouter-session-a", Provider: "openrouter"},
		{Name: "OR_B_API_KEY", Value: "openrouter-session-b", Provider: "openrouter"},
	}
	server := newTestServer(keys, "openrouter")
	server.FreeModels = []string{"vendor/one:free", "vendor/two:free"}
	if candidates := server.FreeAliasCandidates(context.Background(), "openrouter", "openrouter-free"); len(candidates) != 2 {
		t.Fatalf("OpenRouter alias candidates = %v, want two", candidates)
	}
	for i := 0; i < 2; i++ {
		body := `{"model":"openrouter-free","messages":[{"role":"user","content":"same conversation"}]}`
		req := httptest.NewRequest(http.MethodPost, "/openrouter/v1/chat/completions", strings.NewReader(body))
	gatewayAuth(req)
		req.Header.Set("x-session-id", "conversation-1")
		resp := httptest.NewRecorder()
		server.Handler().ServeHTTP(resp, req)
		if resp.Code != http.StatusOK {
			t.Fatalf("request %d status=%d body=%s", i, resp.Code, resp.Body.String())
		}
	}
	mu.Lock()
	defer mu.Unlock()
	if len(auths) != 2 || auths[0] != auths[1] {
		t.Fatalf("session key pin moved: %v", auths)
	}
	if len(models) != 2 || models[0] != models[1] {
		t.Fatalf("session model pin moved: %v", models)
	}
}
