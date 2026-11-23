// Package console is the owner's local control surface: a loopback-only HTTP API plus one
// embedded page, so the pool and the plan state can be inspected without a terminal.
//
// Security posture (deliberate, not incidental):
//   - binds loopback only, and rejects a non-loopback Host header (DNS rebinding);
//   - every request needs a bearer token or the session cookie minted from a single-use,
//     short-lived bootstrap nonce, so the token never appears in a URL, history or referrer;
//   - credentials never leave the process: the pool's key values are not in any response,
//     and a key's error is rendered as text rather than serialised as an object;
//   - the page is one embedded document with no external scripts, fonts or styles.
package console

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"fmt"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"ocgo/internal/app"
)

// CookieName is the session cookie the bootstrap nonce exchanges for.
const CookieName = "ocgo_console"

// Options configure the console. App is required; everything else has a working default.
type Options struct {
	App *app.App
	// PoolHandler, when set, receives every path the console does not own, which is how
	// the OpenAI-compatible pool rides on the same authenticated listener.
	PoolHandler http.Handler
	// PoolStatus, when set, is served verbatim at /api/pool.
	PoolStatus func() any
	// Reload, when set, backs POST /api/reload (re-read the env file, resync the pool).
	Reload func(ctx context.Context) (any, error)

	EnvPath   string
	Version   string
	Token     string // explicit token; empty means load-or-create beneath TokenPath
	TokenPath string
	NonceTTL  time.Duration
	Logf      func(format string, args ...any)
	Now       func() time.Time
}

// Console is the console adapter.
type Console struct {
	opts  Options
	token string

	mu     sync.Mutex
	nonces map[string]time.Time
}

// New validates the options, resolves the token and returns a ready console.
func New(opts Options) (*Console, error) {
	if opts.App == nil {
		return nil, fmt.Errorf("console: app is required")
	}
	if opts.NonceTTL <= 0 {
		opts.NonceTTL = 2 * time.Minute
	}
	if opts.Now == nil {
		opts.Now = time.Now
	}
	if opts.Logf == nil {
		opts.Logf = func(string, ...any) {}
	}
	if opts.TokenPath == "" {
		opts.TokenPath = DefaultTokenPath()
	}
	token := strings.TrimSpace(opts.Token)
	if token == "" {
		resolved, err := ResolveToken("", opts.TokenPath)
		if err != nil {
			return nil, err
		}
		token = resolved
	}
	if len(token) < 16 {
		return nil, fmt.Errorf("console: token must be at least 16 characters")
	}
	return &Console{opts: opts, token: token, nonces: map[string]time.Time{}}, nil
}

// ResolveToken returns an explicit token, or the one stored at path, creating it 0600 with 32
// random bytes on first use. Exported so a caller that hosts the pool can reuse the same
// credential for both surfaces instead of minting a second one.
func ResolveToken(explicit, path string) (string, error) {
	if token := strings.TrimSpace(explicit); token != "" {
		if len(token) < 16 {
			return "", fmt.Errorf("console: token must be at least 16 characters")
		}
		return token, nil
	}
	if path == "" {
		path = DefaultTokenPath()
	}
	return loadOrCreateToken(path)
}

// DefaultTokenPath is where the generated token lives: user-only, 0600.
func DefaultTokenPath() string {
	home, err := os.UserHomeDir()
	if err != nil {
		return filepath.Join(".ocgo", "console.token")
	}
	return filepath.Join(home, ".ocgo", "console.token")
}

// Token returns the bearer token, for the CLI to print once on startup.
func (c *Console) Token() string { return c.token }

// Address validates a listen address and refuses anything that is not loopback.
func Address(addr string) (string, error) {
	host, port, err := net.SplitHostPort(addr)
	if err != nil {
		return "", fmt.Errorf("console: invalid address %q: %w", addr, err)
	}
	if host == "" {
		return "", fmt.Errorf("console: address %q has no host; use 127.0.0.1:%s", addr, port)
	}
	if !isLoopbackHost(host) {
		return "", fmt.Errorf("console: %q is not a loopback address; the console only serves 127.0.0.1 or [::1]", host)
	}
	return net.JoinHostPort(host, port), nil
}

// Nonce mints a single-use bootstrap code and its expiry.
func (c *Console) Nonce() (string, time.Time) {
	buf := make([]byte, 24)
	if _, err := rand.Read(buf); err != nil {
		panic("console: crypto/rand unavailable: " + err.Error())
	}
	code := hex.EncodeToString(buf)
	expiry := c.opts.Now().Add(c.opts.NonceTTL)

	c.mu.Lock()
	defer c.mu.Unlock()
	now := c.opts.Now()
	// Drop expired codes on every mint so the map cannot grow without bound.
	for key, at := range c.nonces {
		if now.After(at) {
			delete(c.nonces, key)
		}
	}
	c.nonces[code] = expiry
	return code, expiry
}

// BootstrapURL is the one URL a user or the tray opens: it exchanges a fresh nonce for the
// session cookie and redirects to the page, so the token is never in the address bar.
func (c *Console) BootstrapURL(base string) string {
	code, _ := c.Nonce()
	return strings.TrimRight(base, "/") + "/auth?code=" + code
}

// Handler returns the routed handler.
func (c *Console) Handler() http.Handler { return http.HandlerFunc(c.route) }

func (c *Console) route(w http.ResponseWriter, r *http.Request) {
	secure(w)
	if !hostAllowed(r) {
		http.Error(w, "console: host not allowed", http.StatusForbidden)
		return
	}
	switch {
	case r.URL.Path == "/auth":
		c.auth(w, r)
		return
	case r.URL.Path == "/api/status", r.URL.Path == "/api/keys",
		r.URL.Path == "/api/capacity", r.URL.Path == "/api/pool", r.URL.Path == "/api/reload",
		r.URL.Path == "/api/bootstrap":
		if !c.authorised(r) {
			c.unauthorised(w, r)
			return
		}
		c.api(w, r)
		return
	case r.URL.Path == "/" || r.URL.Path == "/index.html":
		if !c.authorised(r) {
			c.unauthorised(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		_, _ = w.Write([]byte(page(c.opts.Version)))
		return
	}
	if c.opts.PoolHandler != nil {
		c.opts.PoolHandler.ServeHTTP(w, r)
		return
	}
	http.NotFound(w, r)
}

// auth consumes a bootstrap nonce and installs the session cookie.
func (c *Console) auth(w http.ResponseWriter, r *http.Request) {
	code := r.URL.Query().Get("code")
	if code == "" || !c.consumeNonce(code) {
		http.Error(w, "console: bootstrap code is missing, already used or expired; re-open the console from the tray", http.StatusUnauthorized)
		return
	}
	http.SetCookie(w, &http.Cookie{
		Name:     CookieName,
		Value:    c.token,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteStrictMode,
		MaxAge:   12 * 60 * 60,
	})
	http.Redirect(w, r, "/", http.StatusSeeOther)
}

func (c *Console) consumeNonce(code string) bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	expiry, ok := c.nonces[code]
	if !ok {
		return false
	}
	delete(c.nonces, code) // single use, whatever the outcome
	return !c.opts.Now().After(expiry)
}

// authorised accepts the bearer header or the cookie, compared in constant time.
func (c *Console) authorised(r *http.Request) bool {
	token := strings.TrimSpace(strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer "))
	if token == "" {
		if cookie, err := r.Cookie(CookieName); err == nil {
			token = cookie.Value
		}
	}
	return token != "" && subtle.ConstantTimeCompare([]byte(token), []byte(c.token)) == 1
}

// unauthorised explains how to authenticate without leaking whether a token exists.
func (c *Console) unauthorised(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("WWW-Authenticate", `Bearer realm="ocgo console"`)
	if strings.Contains(r.Header.Get("Accept"), "text/html") {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.WriteHeader(http.StatusUnauthorized)
		_, _ = w.Write([]byte(`<!doctype html><meta charset=utf-8><title>ocgo console</title>
<style>body{font:14px/1.5 ui-monospace,monospace;margin:3rem auto;max-width:34rem;padding:0 1rem}</style>
<h1>ocgo console</h1>
<p>This surface needs a session. Open the bootstrap URL printed by <code>ocgo console</code>,
or click <em>Open console</em> in the tray.</p>`))
		return
	}
	http.Error(w, "console: authentication required", http.StatusUnauthorized)
}

func (c *Console) api(w http.ResponseWriter, r *http.Request) {
	switch r.URL.Path {
	case "/api/status":
		c.writeJSON(w, http.StatusOK, c.status(r))
	case "/api/keys":
		c.writeJSON(w, http.StatusOK, c.keys(r))
	case "/api/capacity":
		c.writeJSON(w, http.StatusOK, c.capacity(r))
	case "/api/pool":
		if c.opts.PoolStatus == nil {
			c.writeJSON(w, http.StatusServiceUnavailable, map[string]any{
				"error": "no pool is hosted here; start it with ocgo serve, or ocgo console --proxy",
			})
			return
		}
		c.writeJSON(w, http.StatusOK, c.opts.PoolStatus())
	case "/api/bootstrap":
		// A caller holding the token (the tray, or a script) mints a one-shot browser session
		// without ever putting the token itself in a URL.
		c.writeJSON(w, http.StatusOK, map[string]string{"url": c.BootstrapURL("http://" + r.Host)})
	case "/api/reload":
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", http.MethodPost)
			c.writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "POST required"})
			return
		}
		if c.opts.Reload == nil {
			c.writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "reload is not wired here"})
			return
		}
		result, err := c.opts.Reload(r.Context())
		if err != nil {
			c.writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		c.writeJSON(w, http.StatusOK, map[string]any{"reloaded": true, "pool": result})
	}
}

// secure sets the headers a single-document console needs and nothing wider.
func secure(w http.ResponseWriter) {
	h := w.Header()
	h.Set("Content-Security-Policy",
		"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
	h.Set("X-Content-Type-Options", "nosniff")
	h.Set("Referrer-Policy", "no-referrer")
	h.Set("Cache-Control", "no-store")
}

// hostAllowed rejects a Host that is not loopback, which defeats DNS rebinding.
func hostAllowed(r *http.Request) bool {
	host := r.Host
	if h, _, err := net.SplitHostPort(host); err == nil {
		host = h
	}
	return isLoopbackHost(host)
}

func isLoopbackHost(host string) bool {
	host = strings.Trim(host, "[]")
	if strings.EqualFold(host, "localhost") {
		return true
	}
	ip := net.ParseIP(host)
	return ip != nil && ip.IsLoopback()
}

// loadOrCreateToken reads the token file, creating it 0600 with 32 random bytes.
func loadOrCreateToken(path string) (string, error) {
	data, err := os.ReadFile(path)
	if err == nil {
		if token := strings.TrimSpace(string(data)); len(token) >= 16 {
			return token, nil
		}
	} else if !os.IsNotExist(err) {
		return "", fmt.Errorf("console: read token: %w", err)
	}
	if dir := filepath.Dir(path); dir != "" && dir != "." {
		if err := os.MkdirAll(dir, 0o700); err != nil {
			return "", fmt.Errorf("console: create token directory: %w", err)
		}
	}
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return "", fmt.Errorf("console: generate token: %w", err)
	}
	token := hex.EncodeToString(buf)
	if err := os.WriteFile(path, []byte(token+"\n"), 0o600); err != nil {
		return "", fmt.Errorf("console: write token: %w", err)
	}
	return token, nil
}
