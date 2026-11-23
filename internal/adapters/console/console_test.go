package console

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"ocgo/internal/app"
	"ocgo/internal/domain"
	"ocgo/internal/ports"
)

const testToken = "0123456789abcdef0123456789abcdef"

type fakeKeys struct{ refs []ports.KeyRef }

func (f fakeKeys) Discover(context.Context) ([]ports.KeyRef, error) { return f.refs, nil }

type fakeUsage struct{}

func (fakeUsage) Usage(_ context.Context, key ports.KeyRef) (domain.KeyUsage, error) {
	now := time.Now().UTC()
	return domain.KeyUsage{
		Name:     key.Name,
		Provider: key.Provider,
		Value:    key.Value,
		Windows: map[domain.WindowKind]domain.Window{
			domain.FiveHour: {Kind: domain.FiveHour, Used: 42, ResetsAt: now.Add(2 * time.Hour)},
			domain.Weekly:   {Kind: domain.Weekly, Used: 88, ResetsAt: now.Add(40 * time.Hour)},
		},
		Models: []string{"deepseek-v4.1-flash"},
	}, nil
}

func newTestConsole(t *testing.T) (*Console, *httptest.Server) {
	t.Helper()
	instance := app.New(
		fakeKeys{refs: []ports.KeyRef{{Name: "OC_1_API_KEY", Value: "SECRET-VALUE-NEVER-ON-THE-WIRE", Provider: "ocgo"}}},
		map[string]ports.UsageSource{"ocgo": fakeUsage{}},
		nil,
	)
	clock := time.Now().UTC()
	c, err := New(Options{
		App:      instance,
		Token:    testToken,
		Version:  "test",
		EnvPath:  "/tmp/Ocgo.env",
		NonceTTL: time.Minute,
		Now:      func() time.Time { return clock },
		PoolHandler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("X-Pool", "yes")
			w.WriteHeader(http.StatusTeapot)
		}),
		PoolStatus: func() any { return map[string]string{"status": "hosted"} },
		Reload: func(context.Context) (any, error) {
			return map[string]int{"ocgo": 1}, nil
		},
	})
	if err != nil {
		t.Fatalf("New: %v", err)
	}
	server := httptest.NewServer(c.Handler())
	t.Cleanup(server.Close)
	return c, server
}

func request(t *testing.T, method, target, token string) *http.Response {
	t.Helper()
	req, err := http.NewRequest(method, target, nil)
	if err != nil {
		t.Fatalf("request: %v", err)
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatalf("do: %v", err)
	}
	return resp
}

func TestAPIRefusesUnauthenticated(t *testing.T) {
	_, server := newTestConsole(t)
	resp := request(t, http.MethodGet, server.URL+"/api/status", "")
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("status without token = %d, want 401", resp.StatusCode)
	}
	if got := resp.Header.Get("WWW-Authenticate"); !strings.Contains(got, "Bearer") {
		t.Fatalf("WWW-Authenticate = %q, want a Bearer challenge", got)
	}
}

func TestBearerTokenReachesAPI(t *testing.T) {
	_, server := newTestConsole(t)
	resp := request(t, http.MethodGet, server.URL+"/api/status", testToken)
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("status = %d, want 200", resp.StatusCode)
	}
	var view nowView
	if err := json.NewDecoder(resp.Body).Decode(&view); err != nil {
		t.Fatalf("decode: %v", err)
	}
	if !view.OK || view.Keys.Total != 1 || view.Keys.Ready != 1 {
		t.Fatalf("unexpected status payload: %+v", view)
	}
	if !view.Pool.Hosted {
		t.Fatal("pool should report as hosted")
	}
}

func TestResponsesNeverCarryTheKeyValue(t *testing.T) {
	_, server := newTestConsole(t)
	for _, path := range []string{"/api/status", "/api/keys"} {
		resp := request(t, http.MethodGet, server.URL+path, testToken)
		body := make([]byte, 64<<10)
		n, _ := resp.Body.Read(body)
		resp.Body.Close()
		if strings.Contains(string(body[:n]), "SECRET-VALUE-NEVER-ON-THE-WIRE") {
			t.Fatalf("%s leaked the key value", path)
		}
	}
}

func TestBootstrapNonceInstallsCookieAndIsSingleUse(t *testing.T) {
	c, server := newTestConsole(t)
	code, _ := c.Nonce()
	authURL := server.URL + "/auth?code=" + url.QueryEscape(code)

	// The bootstrap answers with a redirect; look at that response, not the page it points at.
	client := &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error {
		return http.ErrUseLastResponse
	}}
	authReq, err := http.NewRequest(http.MethodGet, authURL, nil)
	if err != nil {
		t.Fatalf("auth request: %v", err)
	}
	resp, err := client.Do(authReq)
	if err != nil {
		t.Fatalf("auth: %v", err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusSeeOther {
		t.Fatalf("bootstrap = %d, want 303", resp.StatusCode)
	}
	var cookie *http.Cookie
	for _, candidate := range resp.Cookies() {
		if candidate.Name == CookieName {
			cookie = candidate
		}
	}
	if cookie == nil {
		t.Fatal("bootstrap did not set the session cookie")
	}
	if !cookie.HttpOnly || cookie.SameSite != http.SameSiteStrictMode {
		t.Fatalf("cookie flags = HttpOnly:%v SameSite:%v, want true/Strict", cookie.HttpOnly, cookie.SameSite)
	}

	// The cookie authenticates the page.
	req, _ := http.NewRequest(http.MethodGet, server.URL+"/", nil)
	req.AddCookie(cookie)
	pageResp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatalf("page: %v", err)
	}
	pageResp.Body.Close()
	if pageResp.StatusCode != http.StatusOK {
		t.Fatalf("page with cookie = %d, want 200", pageResp.StatusCode)
	}

	// Replaying the same code is refused.
	replay := request(t, http.MethodGet, authURL, "")
	replay.Body.Close()
	if replay.StatusCode != http.StatusUnauthorized {
		t.Fatalf("replayed nonce = %d, want 401", replay.StatusCode)
	}
}

func TestExpiredNonceIsRefused(t *testing.T) {
	clock := time.Now().UTC()
	instance := app.New(fakeKeys{}, map[string]ports.UsageSource{"ocgo": fakeUsage{}}, nil)
	c, err := New(Options{
		App:      instance,
		Token:    testToken,
		NonceTTL: time.Second,
		Now:      func() time.Time { return clock },
	})
	if err != nil {
		t.Fatalf("New: %v", err)
	}
	code, _ := c.Nonce()
	clock = clock.Add(2 * time.Second)
	recorder := httptest.NewRecorder()
	c.Handler().ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "http://127.0.0.1/auth?code="+code, nil))
	if recorder.Code != http.StatusUnauthorized {
		t.Fatalf("expired nonce = %d, want 401", recorder.Code)
	}
}

func TestHostHeaderMustBeLoopback(t *testing.T) {
	c, _ := newTestConsole(t)
	req := httptest.NewRequest(http.MethodGet, "http://rebind.example/api/status", nil)
	req.Host = "rebind.example"
	req.Header.Set("Authorization", "Bearer "+testToken)
	recorder := httptest.NewRecorder()
	c.Handler().ServeHTTP(recorder, req)
	if recorder.Code != http.StatusForbidden {
		t.Fatalf("non-loopback host = %d, want 403", recorder.Code)
	}
}

func TestReloadRequiresPost(t *testing.T) {
	_, server := newTestConsole(t)
	get := request(t, http.MethodGet, server.URL+"/api/reload", testToken)
	get.Body.Close()
	if get.StatusCode != http.StatusMethodNotAllowed {
		t.Fatalf("GET /api/reload = %d, want 405", get.StatusCode)
	}
	post := request(t, http.MethodPost, server.URL+"/api/reload", testToken)
	post.Body.Close()
	if post.StatusCode != http.StatusOK {
		t.Fatalf("POST /api/reload = %d, want 200", post.StatusCode)
	}
}

func TestUnknownPathFallsThroughToThePool(t *testing.T) {
	_, server := newTestConsole(t)
	resp := request(t, http.MethodPost, server.URL+"/v1/chat/completions", "")
	resp.Body.Close()
	if resp.StatusCode != http.StatusTeapot {
		t.Fatalf("pool fall-through = %d, want the pool handler's 418", resp.StatusCode)
	}
}

func TestAddressRefusesNonLoopback(t *testing.T) {
	if _, err := Address("0.0.0.0:8792"); err == nil {
		t.Fatal("0.0.0.0 must be refused")
	}
	if _, err := Address("192.168.1.5:8792"); err == nil {
		t.Fatal("a LAN address must be refused")
	}
	got, err := Address("127.0.0.1:8792")
	if err != nil {
		t.Fatalf("loopback refused: %v", err)
	}
	if got != "127.0.0.1:8792" {
		t.Fatalf("address = %q", got)
	}
}

// TestBootstrapEndpointMintsSession proves the tray's path: a holder of the token trades it for
// a one-shot browser URL, and the URL works without the token ever appearing in it.
func TestBootstrapEndpointMintsSession(t *testing.T) {
	t.Helper()
	c, _ := newTestConsole(t)

	request := httptest.NewRequest(http.MethodPost, "/api/bootstrap", nil)
	request.Host = "127.0.0.1:8792"
	request.Header.Set("Authorization", "Bearer "+testToken)
	recorder := httptest.NewRecorder()
	c.Handler().ServeHTTP(recorder, request)
	if recorder.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", recorder.Code)
	}
	var minted struct {
		URL string `json:"url"`
	}
	if err := json.Unmarshal(recorder.Body.Bytes(), &minted); err != nil {
		t.Fatalf("decode: %v", err)
	}
	if strings.Contains(minted.URL, testToken) {
		t.Fatalf("minted URL leaks the token: %s", minted.URL)
	}
	target, err := url.Parse(minted.URL)
	if err != nil {
		t.Fatalf("parse minted URL: %v", err)
	}
	code := target.Query().Get("code")
	if code == "" {
		t.Fatalf("minted URL carries no code: %s", minted.URL)
	}

	authRequest := httptest.NewRequest(http.MethodGet, "/auth?code="+code, nil)
	authRequest.Host = "127.0.0.1:8792"
	authRecorder := httptest.NewRecorder()
	c.Handler().ServeHTTP(authRecorder, authRequest)
	if authRecorder.Code != http.StatusSeeOther {
		t.Fatalf("auth status = %d, want 303", authRecorder.Code)
	}
	if len(authRecorder.Result().Cookies()) == 0 {
		t.Fatal("auth set no cookie")
	}
}
