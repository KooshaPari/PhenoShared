package proxy

import (
	"bufio"
	"bytes"
	"context"
	"crypto/subtle"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"math/rand"
	"net"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"ocgo/internal/domain"
	"ocgo/internal/ports"
)

var hopByHop = map[string]bool{
	"connection": true, "keep-alive": true, "proxy-authenticate": true,
	"proxy-authorization": true, "te": true, "trailer": true, "trailers": true,
	"transfer-encoding": true, "upgrade": true,
	"x-ocgo-pool-key": true, // local credential: never forwarded upstream
}

// Server is the OpenAI-compatible front door: one pool per family, retrying on the next key.
type Server struct {
	Keys          ports.KeySource
	Pools         map[string]*Pool
	DefaultFamily string
	MaxAttempts   int
	Timeout       time.Duration
	ClientKey     string
	Heal          bool
	SessionID     string
	HealTestAfter int
	Luna          *Luna
	Claude        *Claude
	Priority      []string
	Sticky        *Sticky
	SessionCap    int
	FreeAlias     string
	FreeModels    []string
	Logger        *log.Logger

	client  *http.Client
	reloads atomic.Int64
	// syncs counts attempts, including failures, so a test can tell a refused
	// admin request (no attempt) from a reload that ran (one attempt).
	syncs atomic.Int64

	freeMu       sync.Mutex
	freeCache    []string
	freeCacheKey string
	freeAt       time.Time

	placeMu sync.Mutex
	placeRN *rand.Rand
}

// New builds a server with sane defaults.
func New(keys ports.KeySource) *Server {
	s := &Server{
		Keys:          keys,
		Pools:         map[string]*Pool{},
		DefaultFamily: "ocgo",
		MaxAttempts:   3,
		Timeout:       10 * time.Minute,
		Heal:          true,
		Priority:      append([]string(nil), domain.DefaultPriority...),
		Sticky:        NewSticky(12 * time.Hour),
		SessionCap:    domain.DefaultSessionCap,
		FreeAlias:     "free",
		SessionID:     fmt.Sprintf("ocgo-%d", time.Now().UnixNano()),
		Logger:        log.New(io.Discard, "", 0),
		client:        &http.Client{Timeout: 0}, // streaming: no global deadline
		placeRN:       rand.New(rand.NewSource(time.Now().UnixNano())),
	}
	for name := range Families {
		s.Pools[name] = newPool(name)
	}
	return s
}

// Sync re-reads the key source and refreshes every pool.
func (s *Server) Sync(ctx context.Context) (map[string]int, error) {
	s.syncs.Add(1)
	refs, err := s.Keys.Discover(ctx)
	if err != nil {
		return nil, err
	}
	grouped := map[string][]ports.KeyRef{}
	for _, ref := range refs {
		family := ref.Provider
		if family == "" {
			family = familyFor(ref.Name, ref.Value)
		}
		grouped[family] = append(grouped[family], ref)
	}
	counts := map[string]int{}
	for name, pool := range s.Pools {
		pool.Sync(grouped[name])
		counts[name] = len(grouped[name])
	}
	s.reloads.Add(1)
	return counts, nil
}

// Handler returns the HTTP handler for the proxy.
func (s *Server) Handler() http.Handler {
	return http.HandlerFunc(s.route)
}

func (s *Server) route(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()

	// Admin routes can force a resync, so entitlement is decided before any sync
	// runs. Checking it after the sync on entry let an unauthenticated caller from
	// any address make the pool re-read its key source by asking for /reload.
	admin := adminPaths[r.URL.Path]
	if admin && !s.adminAllowed(r) {
		s.writeJSON(w, http.StatusForbidden, map[string]string{
			"error": "admin route: loopback caller or the pool client key required"})
		return
	}
	// An unentitled caller learns nothing about the admin surface, so entitlement is
	// decided before the verb is judged; a wrong verb is 405 only for a caller that
	// could have used it.
	if r.URL.Path == "/reload" && r.Method != http.MethodPost {
		s.methodNotAllowed(w, http.MethodPost)
		return
	}

	// An ordinary request refreshes the pools it is about to use. Admin routes read
	// state or resync on their own, so a second sync here would only double the work.
	if !admin {
		if _, err := s.Sync(ctx); err != nil {
			s.Logger.Printf("sync: %v", err)
		}
	}

	switch r.URL.Path {
	case "/healthz", "/health":
		s.writeJSON(w, http.StatusOK, map[string]any{
			"ok": true, "families": s.counts(), "reloads": s.reloads.Load(),
			"heal": s.Heal, "luna": s.Luna != nil, "claude": s.Claude != nil,
			"priority": s.Priority, "sessionCap": s.SessionCap,
		})
		return
	case "/pool", "/pools", "/pool/status":
		if !s.adminAllowed(r) {
			s.writeJSON(w, http.StatusForbidden, map[string]string{
				"error": "admin route: loopback caller or the pool client key required"})
			return
		}
		pools := map[string][]KeyStatus{}
		for name, pool := range s.Pools {
			pools[name] = pool.SnapshotRedacted()
		}
		s.writeJSON(w, http.StatusOK, map[string]any{
			"defaultFamily": s.DefaultFamily, "reloads": s.reloads.Load(), "pools": pools,
		})
		return
	case "/reload":
		if !s.adminAllowed(r) {
			s.writeJSON(w, http.StatusForbidden, map[string]string{
				"error": "admin route: loopback caller or the pool client key required"})
			return
		}
		// Kept here as well as in route: /reload is the one admin route that writes.
		if r.Method != http.MethodPost {
			s.methodNotAllowed(w, http.MethodPost)
			return
		}
		counts, err := s.Sync(ctx)
		if err != nil {
			s.writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
		s.writeJSON(w, http.StatusOK, map[string]any{"reloaded": true, "families": counts})
		return
	}

	if !s.authorised(r) {
		s.writeJSON(w, http.StatusUnauthorized, map[string]any{
			"error": map[string]string{"message": "invalid pool client key", "type": "auth_error"}})
		return
	}

	family, _, upstreamPath, mounted := s.resolve(r.URL.Path)
	body, err := io.ReadAll(io.LimitReader(r.Body, 64<<20))
	if err != nil {
		s.writeJSON(w, http.StatusBadRequest, map[string]any{"error": map[string]string{"message": err.Error()}})
		return
	}
	if r.URL.RawQuery != "" {
		upstreamPath += "?" + r.URL.RawQuery
	}

	// Session affinity: resolve a model alias once per conversation and pin the key that serves
	// it, so the provider's prompt cache stays warm across turns.
	session := SessionID(r.Header.Get, body)
	requestedModel := ModelOf(body)
	// A bare /v1 path defaults to the ocgo family, but a model another family owns must go
	// to that family: forwarding a MiniMax id to zen (or the reverse) is a guaranteed 400.
	if !mounted {
		if pinnedFamily := pinnedModelFamily(requestedModel); pinnedFamily != "" {
			family = pinnedFamily
		} else {
			family = s.familyForModel(requestedModel, family)
		}
	}
	if Families[family].RateLimited {
		pool := s.Pools[family]
		if pool == nil || len(pool.Candidates(1)) == 0 {
			s.writeJSON(w, http.StatusServiceUnavailable, map[string]any{"error": map[string]string{
				"message": "selected free gateway has no ready keys",
				"type":    "pool_exhausted",
			}})
			return
		}
	}
	if resolved, ok := s.resolveModel(ctx, family, session, body); ok {
		body = resolved
	}
	if family == "ocgo" && upstreamPath == "/v1/models" && r.Method == http.MethodGet {
		s.writeJSON(w, http.StatusOK, s.modelList(ctx, family))
		return
	}
	// Only operator-approved models are served. Refusing here costs no key: the provider would
	// answer 403 "Model access is disabled" on every key and each would be parked for nothing.
	if model := ModelOf(body); family == "ocgo" && model != "" && !IsApproved(model) {
		s.writeJSON(w, http.StatusBadRequest, map[string]any{"error": map[string]string{
			"message": notApprovedMessage(model), "type": "model_not_approved"}})
		return
	}
	if isRateLimitedGateway(family) && r.Method == http.MethodPost &&
		strings.Contains(upstreamPath, "/chat/completions") && ModelOf(body) != "" &&
		!s.isFreeGatewayModel(ctx, family, ModelOf(body)) {
		s.writeJSON(w, http.StatusBadRequest, map[string]any{"error": map[string]string{
			"message": "model is not verified as free for this provider; select a provider free alias or a free catalogue model",
			"type":    "unsupported_model",
		}})
		return
	}

	streamWanted := bytes.Contains(bytes.ToLower(bytes.ReplaceAll(body, []byte(" "), nil)), []byte(`"stream":true`))

	served, lastStatus := s.walk(w, r, family, session, upstreamPath, body, streamWanted)

	// Alias failover: if the pinned -free model failed, move the session to the next one and
	// retry. Without this a dead free model would pin a conversation until the TTL expired.
	candidates := s.FreeAliasCandidates(ctx, family, requestedModel)
	attemptedModels := map[string]bool{}
	if resolvedModel := ModelOf(body); resolvedModel != "" && contains(candidates, resolvedModel) {
		attemptedModels[resolvedModel] = true
	}
	for !served && lastStatus == http.StatusNotFound && len(candidates) > 1 {
		next := ""
		for _, candidate := range candidates {
			if !attemptedModels[candidate] {
				next = candidate
				break
			}
		}
		if next == "" {
			break
		}
		attemptedModels[next] = true
		if rewritten, ok := RewriteModel(body, next); ok {
			body = rewritten
		}
		served, lastStatus = s.walk(w, r, family, session, upstreamPath, body, streamWanted)
	}
	if served {
		return
	}

	s.Logger.Printf("%s %s%s exhausted (last=%d)", r.Method, family, upstreamPath, lastStatus)
	s.writeJSON(w, http.StatusServiceUnavailable, map[string]any{"error": map[string]any{
		"message": "every pool and fallback login is rate limited or failing",
		"type":    "pool_exhausted",
	}})
}

func isRateLimitedGateway(family string) bool {
	return Families[family].RateLimited
}

func (s *Server) isFreeGatewayModel(ctx context.Context, family, model string) bool {
	switch family {
	case "openrouter":
		if model == "openrouter/free" || strings.HasSuffix(model, ":free") {
			return true
		}
	case "kilo":
		if model == "kilo-auto/free" || strings.HasSuffix(model, ":free") || strings.HasSuffix(model, "-free") {
			return true
		}
	}
	if model == "" {
		return false
	}
	alias := map[string]string{"nvidia": "nv-free", "openrouter": "openrouter-free", "kilo": "kg-free"}[family]
	return alias != "" && contains(s.FreeAliasCandidates(ctx, family, alias), model)
}

// tier is one rung of the fallback chain: a pooled family or an OAuth bridge.
type tier struct {
	name   string
	pool   *Pool
	bridge *Bridge
}

// Bridge answers a request from a subscription login instead of a pooled key. Serve reports
// false only when nothing was written to the client, so the next tier can still try.
type Bridge struct {
	Name  string
	Serve func(s *Server, r *http.Request, w http.ResponseWriter, body []byte, streamWanted bool) bool
}

// bridge resolves a priority entry to a configured OAuth bridge, or nil for a pooled tier.
func (s *Server) bridge(name string) *Bridge {
	switch name {
	case "luna":
		if s.Luna == nil {
			return nil
		}
		return &Bridge{Name: name, Serve: (*Server).serveLuna}
	case "claude":
		if s.Claude == nil {
			return nil
		}
		return &Bridge{Name: name, Serve: func(s *Server, r *http.Request, w http.ResponseWriter, body []byte, streamWanted bool) bool {
			return s.serveClaude(w, r, body, streamWanted)
		}}
	default:
		return nil
	}
}

// chain orders the tiers to try for a request that resolved to `family`: the requested
// family first, then the configured priority. Unconfigured bridges and empty pools drop out,
// and the OAuth bridges are repeated at the end so haiku and luna get a second chance at
// each other if the first login refuses.
func (s *Server) chain(family string) []tier {
	order := s.Priority
	if len(order) == 0 {
		order = domain.DefaultPriority
	}
	var tiers []tier
	var bridges []tier
	for _, name := range domain.PriorityAfter(order, family) {
		if bridge := s.bridge(name); bridge != nil {
			bridges = append(bridges, tier{name: name, bridge: bridge})
			continue
		}
		if pool, ok := s.Pools[name]; ok && pool.Len() > 0 {
			tiers = append(tiers, tier{name: name, pool: pool})
		}
	}
	tiers = append(tiers, bridges...)
	if len(bridges) > 1 {
		for i := len(bridges) - 1; i >= 0; i-- {
			tiers = append(tiers, bridges[i])
		}
	}
	return tiers
}

// tiers orders the fallback chain for one request.
//
// A session that already has a provider pin keeps that provider first, even when the provider
// is at its session cap: moving a live conversation would discard the provider-side KV cache,
// so stickiness always wins. A session with no pin is a NEW placement and is chosen uniformly
// at random among providers below the cap. If nothing has capacity the chain keeps its plain
// priority order, so the request is still served and the pin is learned from the outcome.
func (s *Server) tiers(family, session, model string) []tier {
	base := s.chain(family)
	// Only the family the request resolved to, plus families that own the model by name, may
	// receive it. A pooled tier forwards the body verbatim, so a foreign id is a provider 400
	// rather than a retryable failure and must be skipped.
	servable := make([]tier, 0, len(base))
	for _, step := range base {
		if step.bridge != nil {
			if !Families[family].RateLimited {
				servable = append(servable, step)
			}
			continue
		}
		if Families[family].RateLimited {
			if step.name == family {
				servable = append(servable, step)
			}
		} else if s.tierServesModel(family, step.name, model) {
			servable = append(servable, step)
		}
	}
	base = servable
	if s.Sticky == nil || session == "" {
		return base
	}
	if pinned := s.Sticky.Provider(session); pinned != "" {
		return prefer(base, pinned)
	}
	placed, ok := s.place(base)
	if !ok {
		return base
	}
	return prefer(base, placed)
}

// place asks the domain to pick a provider for a new session. Only pooled tiers are placement
// candidates: bridges are OAuth logins without a per-session key to pin. Candidates are passed
// in chain order so the injected rand makes the choice reproducible.
func (s *Server) place(tiers []tier) (string, bool) {
	active := s.Sticky.ActiveByProvider()
	providers := make([]domain.Provider, 0, len(tiers))
	for _, step := range tiers {
		if step.pool == nil {
			continue
		}
		providers = append(providers, domain.Provider{
			Name:   step.name,
			Active: active[step.name],
			Usable: step.pool.Len() > 0 && len(step.pool.Candidates(1)) > 0,
		})
	}
	s.placeMu.Lock()
	defer s.placeMu.Unlock()
	if s.placeRN == nil {
		s.placeRN = rand.New(rand.NewSource(time.Now().UnixNano()))
	}
	return domain.Place(providers, s.SessionCap, s.placeRN)
}

// prefer moves the named tier to the front, preserving the order of the rest.
func prefer(tiers []tier, name string) []tier {
	for i, step := range tiers {
		if step.name != name {
			continue
		}
		out := make([]tier, 0, len(tiers))
		out = append(out, step)
		out = append(out, tiers[:i]...)
		out = append(out, tiers[i+1:]...)
		return out
	}
	return tiers
}

// walk tries every tier until one answers. It reports whether the client was served and the
// last retryable status seen, for the final error message.
func (s *Server) walk(w http.ResponseWriter, r *http.Request, family, session, path string,
	body []byte, streamWanted bool) (bool, int) {

	lastStatus := 0
	requested := ModelOf(body)
	for _, step := range s.tiers(family, session, requested) {
		// A tier that cannot own the requested model is skipped outright. Sending a MiniMax id to
		// the Claude bridge only produces a 404 and then a wrong-provider answer from Luna.
		if step.bridge != nil && !s.bridgeOwns(step.name, requested) {
			continue
		}
		if step.bridge != nil {
			if step.bridge.Serve(s, r, w, body, streamWanted) {
				return true, 0
			}
			continue
		}
		upstream := Families[step.name].Upstream
		if upstream == "" {
			continue
		}
		for _, key := range s.candidates(step.pool, session, ModelOf(body)) {
			committed, status := s.attempt(w, r, step.pool, key, upstream, path, body, streamWanted)
			if committed {
				s.Sticky.PinKey(session, key.ID)         // keep this conversation on this key for cache warmth
				s.Sticky.PinProvider(session, step.name) // and on this provider, even at the session cap
				s.Sticky.PinModel(session, ModelOf(body))
				return true, 0
			}
			if status != 0 {
				lastStatus = status
			}
		}
	}
	return false, lastStatus
}

// candidates orders the keys to try: the session's pinned key first (cache-warm), then the
// normal rotation. A successful attempt re-pins the session to whichever key served it.
func (s *Server) candidates(pool *Pool, session, model string) []*Key {
	rotation := pool.CandidatesFor(s.MaxAttempts, model)
	if s.Sticky == nil || session == "" {
		return rotation
	}
	pinned := s.Sticky.Key(session, func(id string) bool {
		for _, key := range rotation {
			if key.ID == id {
				return true
			}
		}
		return false
	})
	if pinned == "" {
		return rotation
	}
	ordered := make([]*Key, 0, len(rotation))
	for _, key := range rotation {
		if key.ID == pinned {
			ordered = append(ordered, key)
		}
	}
	for _, key := range rotation {
		if key.ID != pinned {
			ordered = append(ordered, key)
		}
	}
	return ordered
}

func (s *Server) counts() map[string]int {
	out := map[string]int{}
	for name, pool := range s.Pools {
		out[name] = len(pool.Snapshot())
	}
	return out
}

// authorised is the proxy gate: it decides whether a request may be forwarded upstream.
// With no client key configured the pool serves whoever reaches it, which is the behaviour
// every existing worker depends on, so it is unchanged here.
func (s *Server) authorised(r *http.Request) bool {
	if s.ClientKey == "" {
		return true
	}
	return s.keyMatches(r)
}

// adminAllowed gates the admin surface (/pool, /pools, /pool/status, /reload). Those routes
// read and mutate pool state rather than serve a chat completion, so being on the loopback
// interface is the owner's own-machine entitlement and a matching client key is the operator
// acting from elsewhere. Anything else is refused: a non-loopback caller that presents no
// usable key must not be able to enumerate or reload the pool.
func (s *Server) adminAllowed(r *http.Request) bool {
	if remoteIsLoopback(r.RemoteAddr) {
		return true
	}
	return s.keyMatches(r)
}

// keyMatches reports whether the request presents the configured client key. A pool with no
// client key configured has no key to match, so nothing matches it: the empty string is not a
// credential.
func (s *Server) keyMatches(r *http.Request) bool {
	if s.ClientKey == "" {
		return false
	}
	// Either header entitles the caller on its own, so a client that sends both still works.
	if token := bearerToken(r); token != "" && constantTimeEqual(token, s.ClientKey) {
		return true
	}
	return constantTimeEqual(r.Header.Get("x-ocgo-pool-key"), s.ClientKey)
}

// bearerToken is the Authorization bearer value, or "" when the header is absent or not a bearer.
func bearerToken(r *http.Request) string {
	header := r.Header.Get("Authorization")
	if len(header) < 7 || !strings.EqualFold(header[:7], "bearer ") {
		return ""
	}
	return strings.TrimSpace(header[7:])
}

// constantTimeEqual compares two secrets without leaking where they differ.
func constantTimeEqual(got, want string) bool {
	return subtle.ConstantTimeCompare([]byte(got), []byte(want)) == 1
}

// remoteIsLoopback reports whether the TCP peer is this machine. The check is on the peer the
// kernel reports, not on the listen address, so a pool bound with -addr 0.0.0.0:8791 is still
// safe and a proxied request cannot claim loopback by header. An unparsable or empty peer is
// treated as remote, which fails closed.
func remoteIsLoopback(remoteAddr string) bool {
	host := remoteAddr
	if h, _, err := net.SplitHostPort(remoteAddr); err == nil {
		host = h
	}
	host = strings.Trim(host, "[]")
	if strings.EqualFold(host, "localhost") {
		return true
	}
	ip := net.ParseIP(host)
	return ip != nil && ip.IsLoopback()
}

// resolve maps the incoming path onto a family and its upstream path.
func (s *Server) resolve(path string) (family, upstream, upstreamPath string, mounted bool) {
	for name, config := range Families {
		for _, mount := range config.Mounts {
			if path == mount || strings.HasPrefix(path, mount+"/") {
				return name, config.Upstream, strings.TrimPrefix(path, mount), true
			}
		}
	}
	return s.DefaultFamily, Families[s.DefaultFamily].Upstream, path, false
}

// attempt tries one key. It reports whether the client has been answered, and the retryable
// status when the key should be parked and the next one tried.
func (s *Server) attempt(w http.ResponseWriter, r *http.Request, pool *Pool, key *Key,
	upstream, path string, body []byte, streamWanted bool) (bool, int) {

	target := strings.TrimSuffix(upstream, "/") + path
	req, err := http.NewRequestWithContext(r.Context(), r.Method, target, bytes.NewReader(body))
	if err != nil {
		return false, 0
	}
	for name, values := range r.Header {
		if hopByHop[strings.ToLower(name)] {
			continue
		}
		for _, value := range values {
			req.Header.Add(name, value)
		}
	}
	req.Header.Set("Authorization", "Bearer "+key.Value)
	if s.SessionID != "" && req.Header.Get("x-opencode-session") == "" {
		req.Header.Set("x-opencode-session", s.SessionID)
	}

	resp, err := s.client.Do(req)
	if err != nil {
		wait := pool.RecordFailure(key, "network", 0, 0)
		s.Logger.Printf("key=%s network=%v parked=%s", key.ID, err, wait.Round(time.Second))
		return false, 0
	}

	model := ModelOf(body)
	if resp.StatusCode == http.StatusBadRequest {
		// A 400 is a per-key refusal when the provider says so (data policy, model not
		// served here); anything else is the client's own malformed request and is relayed.
		buf, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
		resp.Body = io.NopCloser(io.MultiReader(bytes.NewReader(buf), resp.Body))
		if bytes.Contains(bytes.ToLower(buf), []byte("invalid_request")) {
			wait := pool.RecordModelFailure(key, model, "auth", resp.StatusCode, 0)
			resp.Body.Close()
			s.Logger.Printf("key=%s model=%s status=400 invalid_request parked=%s retry",
				key.ID, model, wait.Round(time.Second))
			return false, resp.StatusCode
		}
	}
	if Families[pool.Family].RateLimited && resp.StatusCode == http.StatusNotFound && strings.Contains(path, "/chat/completions") {
		io.Copy(io.Discard, io.LimitReader(resp.Body, 1<<20))
		resp.Body.Close()
		return false, resp.StatusCode
	}
	if retryable[resp.StatusCode] {
		retryAfter := providerRetryAfter(pool.Family, resp.Header, time.Now())
		var wait time.Duration
		if resp.StatusCode == http.StatusUnauthorized {
			// Only a 401 says the credential itself is bad, so only a 401 parks the whole key.
			wait = pool.RecordFailure(key, classifyForFamily(pool.Family, resp.StatusCode), resp.StatusCode, retryAfter)
		} else {
			wait = pool.RecordModelFailure(key, model, classifyForFamily(pool.Family, resp.StatusCode), resp.StatusCode, retryAfter)
		}
		io.Copy(io.Discard, io.LimitReader(resp.Body, 1<<20))
		resp.Body.Close()
		s.Logger.Printf("key=%s model=%s status=%d parked=%s retry", key.ID, model, resp.StatusCode, wait.Round(time.Second))
		return false, resp.StatusCode
	}

	if !streamWanted || !strings.Contains(strings.ToLower(resp.Header.Get("Content-Type")), "text/event-stream") {
		s.relayPlain(w, pool, key, resp)
		return true, 0
	}
	s.relayStream(w, r, pool, key, resp, upstream, path, body)
	return true, 0
}

func (s *Server) relayPlain(w http.ResponseWriter, pool *Pool, key *Key, resp *http.Response) {
	defer resp.Body.Close()
	pool.RecordOK(key)
	pool.Advance(key)
	copyHeaders(w.Header(), resp.Header)
	length := resp.Header.Get("Content-Length")
	if length != "" {
		if n, err := strconv.Atoi(length); err == nil {
			w.Header().Set("Content-Length", strconv.Itoa(n))
		}
	}
	w.WriteHeader(resp.StatusCode)
	io.Copy(w, resp.Body)
}

// relayStream forwards SSE, tracking delivered text so a broken stream can be resumed.
func (s *Server) relayStream(w http.ResponseWriter, r *http.Request, pool *Pool, key *Key,
	resp *http.Response, upstream, path string, body []byte) {

	defer resp.Body.Close()
	copyHeaders(w.Header(), resp.Header)
	w.WriteHeader(resp.StatusCode)
	flusher, _ := w.(http.Flusher)

	var out io.Writer = w
	var cut *cutWriter
	if s.HealTestAfter > 0 {
		cut = &cutWriter{inner: w, left: s.HealTestAfter}
		out = cut
	}

	delivered, _, err := pipeSSE(out, resp.Body, flusher, "")
	if err == nil {
		pool.RecordOK(key)
		pool.Advance(key)
		return
	}

	s.Logger.Printf("key=%s stream-error=%v delivered=%dch", key.ID, err, len(delivered))
	if !s.Heal {
		return
	}
	pool.RecordHeal(key)
	if s.heal(w, r, pool, key, upstream, path, body, delivered, flusher) {
		return
	}
	if delivered == "" {
		// nothing reached the caller: let the caller try the next key
		s.Logger.Printf("heal: no key could resume and nothing was delivered")
	}
}

// heal re-opens the request on another key and continues after the delivered prefix.
func (s *Server) heal(w http.ResponseWriter, r *http.Request, pool *Pool, failed *Key,
	upstream, path string, body []byte, delivered string, flusher http.Flusher) bool {

	for _, key := range pool.CandidatesFor(2, ModelOf(body)) {
		if key == failed {
			continue
		}
		req, err := http.NewRequestWithContext(r.Context(), r.Method,
			strings.TrimSuffix(upstream, "/")+path, bytes.NewReader(body))
		if err != nil {
			continue
		}
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Accept", "text/event-stream")
		req.Header.Set("Authorization", "Bearer "+key.Value)
		if s.SessionID != "" {
			req.Header.Set("x-opencode-session", s.SessionID)
		}
		resp, err := s.client.Do(req)
		if err != nil {
			continue
		}
		if retryable[resp.StatusCode] {
			resp.Body.Close()
			continue
		}
		extra, sawDone, err := pipeSSE(w, resp.Body, flusher, delivered)
		resp.Body.Close()
		if err != nil {
			s.Logger.Printf("heal key=%s failed too: %v", key.ID, err)
			return false
		}
		s.Logger.Printf("heal key=%s resumed after %dch +%dch", key.ID, len(delivered), len(extra))
		if !sawDone {
			io.WriteString(w, "data: [DONE]\n\n")
			if flusher != nil {
				flusher.Flush()
			}
		}
		pool.RecordOK(key)
		return true
	}
	return false
}

// pipeSSE forwards event-stream lines, skipping the first `skip` characters of assistant
// content so a resumed stream continues rather than repeating. sawDone reports whether the
// upstream's own [DONE] was forwarded, so the caller never writes a second one.
func pipeSSE(out io.Writer, body io.Reader, flusher http.Flusher, skip string) (string, bool, error) {
	reader := bufio.NewReaderSize(body, 64*1024)
	var sent strings.Builder
	remaining := len(skip)
	for {
		line, err := reader.ReadBytes('\n')
		if len(line) > 0 {
			text := sseContent(line)
			if text != "" && remaining > 0 {
				take := min(len(text), remaining)
				remaining -= take
				text = text[take:]
				if text == "" {
					if err != nil {
						return sent.String(), false, err
					}
					continue
				}
				line = rewriteContent(line, text)
			}
			if _, werr := out.Write(line); werr != nil {
				return sent.String(), false, werr
			}
			if flusher != nil {
				flusher.Flush()
			}
			if text != "" {
				sent.WriteString(text)
			}
			if strings.TrimSpace(string(line)) == "data: [DONE]" {
				return sent.String(), true, nil
			}
		}
		if err != nil {
			if err == io.EOF {
				return sent.String(), false, nil
			}
			return sent.String(), false, err
		}
	}
}

// sseContent extracts choices[0].delta.content from one SSE data line.
func sseContent(line []byte) string {
	trimmed := bytes.TrimSpace(line)
	if !bytes.HasPrefix(trimmed, []byte("data:")) {
		return ""
	}
	var payload struct {
		Choices []struct {
			Delta struct {
				Content string `json:"content"`
			} `json:"delta"`
		} `json:"choices"`
	}
	if json.Unmarshal(bytes.TrimSpace(trimmed[5:]), &payload) != nil || len(payload.Choices) == 0 {
		return ""
	}
	return payload.Choices[0].Delta.Content
}

// rewriteContent replaces the delta content of an SSE line, preserving everything else.
func rewriteContent(line []byte, content string) []byte {
	trimmed := bytes.TrimSpace(line)
	var payload map[string]any
	if json.Unmarshal(bytes.TrimSpace(trimmed[5:]), &payload) != nil {
		return line
	}
	choices, _ := payload["choices"].([]any)
	if len(choices) == 0 {
		return line
	}
	first, _ := choices[0].(map[string]any)
	if first == nil {
		return line
	}
	delta, _ := first["delta"].(map[string]any)
	if delta == nil {
		delta = map[string]any{}
		first["delta"] = delta
	}
	delta["content"] = content
	encoded, err := json.Marshal(payload)
	if err != nil {
		return line
	}
	return append(append([]byte("data: "), encoded...), '\n', '\n')
}

// cutWriter simulates a broken stream after N bytes, for exercising the heal path.
type cutWriter struct {
	inner io.Writer
	left  int
}

func (c *cutWriter) Write(p []byte) (int, error) {
	if c.left <= 0 {
		return 0, io.ErrUnexpectedEOF
	}
	if len(p) > c.left {
		n, _ := c.inner.Write(p[:c.left])
		c.left = 0
		return n, io.ErrUnexpectedEOF
	}
	c.left -= len(p)
	return c.inner.Write(p)
}

// modelList is the local /v1/models answer: the approved ids that some key of the pool is not
// parked for. When every key is parked for every approved id the full approved list is still
// advertised, so a client is never shown an empty catalogue for a transient quota limit.
func (s *Server) modelList(ctx context.Context, family string) map[string]any {
	pool := s.Pools[family]
	now := time.Now()
	var data []map[string]any
	for _, model := range ApprovedModels {
		if pool != nil && !poolHasUnparked(pool, model, now) {
			continue
		}
		data = append(data, map[string]any{"id": model, "object": "model", "owned_by": family})
	}
	if len(data) == 0 {
		for _, model := range ApprovedModels {
			data = append(data, map[string]any{"id": model, "object": "model", "owned_by": family})
		}
	}
	return map[string]any{"object": "list", "data": data}
}

// poolHasUnparked reports whether at least one key may currently serve model.
func poolHasUnparked(pool *Pool, model string, now time.Time) bool {
	pool.mu.Lock()
	defer pool.mu.Unlock()
	for _, key := range pool.keys {
		if !key.parkedFor(model, now) {
			return true
		}
	}
	return false
}

func copyHeaders(dst, src http.Header) {
	for name, values := range src {
		lower := strings.ToLower(name)
		if hopByHop[lower] || lower == "content-length" {
			continue
		}
		for _, value := range values {
			dst.Add(name, value)
		}
	}
}

const maxProviderRetryAfter = 15 * time.Minute // inferred safety cap, not a provider guarantee

func parseRetryAfter(value string, now time.Time) time.Duration {
	if value == "" {
		return 0
	}
	if seconds, err := strconv.Atoi(strings.TrimSpace(value)); err == nil {
		if seconds < 0 {
			return 0
		}
		if seconds >= int(maxProviderRetryAfter/time.Second) {
			return maxProviderRetryAfter
		}
		return minDuration(time.Duration(seconds)*time.Second, maxProviderRetryAfter)
	}
	if when, err := http.ParseTime(value); err == nil {
		if wait := when.Sub(now); wait > 0 {
			return minDuration(wait, maxProviderRetryAfter)
		}
	}
	return 0
}

// adminPaths is the route set whose entitlement is decided before any sync runs. It is built
// once: the switch below matches these paths exactly, so the check and the routing cannot drift.
var adminPaths = map[string]bool{
	"/pool":        true,
	"/pools":       true,
	"/pool/status": true,
	"/reload":      true,
}

// methodNotAllowed answers a call that reached an admin route with the wrong verb. It names the
// allowed method in the header HTTP requires and keeps the JSON shape the other refusals use.
func (s *Server) methodNotAllowed(w http.ResponseWriter, allow string) {
	w.Header().Set("Allow", allow)
	s.writeJSON(w, http.StatusMethodNotAllowed, map[string]string{
		"error": "method not allowed: use " + allow})
}

func pinnedModelFamily(model string) string {
	if i := strings.IndexByte(model, ':'); i > 0 {
		switch model[:i] {
		case "openrouter", "openrouter-pool":
			return "openrouter"
		case "nvidia", "nvidia-pool":
			return "nvidia"
		case "kilo", "kilo-pool":
			return "kilo"
		}
	}
	return ""
}

func providerRetryAfter(family string, headers http.Header, now time.Time) time.Duration {
	if retryAfter := strings.TrimSpace(headers.Get("Retry-After")); retryAfter != "" {
		// Retry-After is the explicit server instruction. Do not extend it with reset
		// metadata, which can describe a different window or use provider-specific units.
		return parseRetryAfter(retryAfter, now)
	}
	var wait time.Duration
	if !Families[family].RateLimited {
		return wait
	}
	for _, name := range []string{"X-RateLimit-Reset", "RateLimit-Reset"} {
		value := strings.TrimSpace(headers.Get(name))
		if value == "" {
			continue
		}
		reset, ok := parseResetTime(value, now)
		if ok && reset.After(now) {
			candidate := minDuration(reset.Sub(now), maxProviderRetryAfter)
			if candidate > wait {
				wait = candidate
			}
		}
	}
	return minDuration(wait, maxProviderRetryAfter)
}

func parseResetTime(value string, now time.Time) (time.Time, bool) {
	if value == "" {
		return time.Time{}, false
	}
	if n, err := strconv.ParseInt(value, 10, 64); err == nil {
		// OpenRouter documents millisecond Unix timestamps; RateLimit-Reset commonly
		// carries seconds. Magnitude selects units, not a provider-specific assumption.
		switch {
		case n >= 1_000_000_000_000:
			if n > 253_402_300_799_000 { // year 9999, reject overflow/far-future garbage
				return time.Time{}, false
			}
			return time.UnixMilli(n), true
		case n >= 1_000_000_000:
			if n > 253_402_300_799 {
				return time.Time{}, false
			}
			return time.Unix(n, 0), true
		default:
			// Smaller numeric values are relative seconds, as used by RateLimit-Reset.
			if n < 0 || n > int64(maxProviderRetryAfter/time.Second) {
				return time.Time{}, false
			}
			return now.Add(time.Duration(n) * time.Second), true
		}
	}
	if when, err := http.ParseTime(value); err == nil {
		return when, true
	}
	return time.Time{}, false
}

func minDuration(a, b time.Duration) time.Duration {
	if a > b {
		return b
	}
	return a
}

func (s *Server) writeJSON(w http.ResponseWriter, status int, payload any) {
	body, err := json.MarshalIndent(payload, "", "  ")
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	w.Write(body)
}
