// Package proxy is the adapter that turns the key pool into an OpenAI-compatible endpoint.
// It is deliberately separate from the domain: routing, cooldowns and streaming live here,
// while the pure budget maths stays in internal/domain.
package proxy

import (
	"crypto/sha256"
	"encoding/hex"
	"sort"
	"strings"
	"sync"
	"time"

	"ocgo/internal/ports"
)

// Family is one upstream pool: which credentials feed it and where it points.
type Family struct {
	Name       string
	Upstream   string
	Mounts     []string
	NamePrefix string
	// ModelPrefixes are the model ids the family owns, matched case-insensitively. A family
	// with no prefixes owns nothing by name: it only serves the family a request resolved to,
	// which is what keeps an ocgo model id from being forwarded to MiniMax (and vice versa).
	ModelPrefixes []string
	// RateLimited marks free gateway pools whose availability is controlled by provider
	// throttling, not subscription-plan quota counters.
	RateLimited bool
}

// Families are the pools this proxy serves.
var Families = map[string]Family{
	"ocgo": {
		Name:       "ocgo",
		Upstream:   "https://opencode.ai/zen/go",
		Mounts:     []string{"/ocgo", "/zen-go"},
		NamePrefix: "OC_",
	},
	"minimax": {
		Name:          "minimax",
		Upstream:      "https://api.minimax.io",
		Mounts:        []string{"/minimax"},
		NamePrefix:    "MINIMAX_",
		ModelPrefixes: []string{"minimax-", "abab", "speech-", "hailuo"},
	},
	"openrouter": {
		Name: "openrouter", Upstream: "https://openrouter.ai/api", Mounts: []string{"/openrouter"},
		NamePrefix: "OR_", ModelPrefixes: []string{"openrouter/"}, RateLimited: true,
	},
	"nvidia": {
		Name: "nvidia", Upstream: "https://integrate.api.nvidia.com", Mounts: []string{"/nvidia"},
		NamePrefix: "NV_", ModelPrefixes: []string{"nvidia/"}, RateLimited: true,
	},
	"kilo": {
		Name: "kilo", Upstream: "https://ai-gateway.kilo.ai/api", Mounts: []string{"/kilo"},
		NamePrefix: "KG_", ModelPrefixes: []string{"kilo-auto/"}, RateLimited: true,
	},
}

// Claims reports whether this family owns `model` by name.
func (f Family) Claims(model string) bool {
	model = strings.ToLower(strings.TrimSpace(model))
	if model == "" {
		return false
	}
	for _, prefix := range f.ModelPrefixes {
		if strings.HasPrefix(model, strings.ToLower(prefix)) {
			return true
		}
	}
	return false
}

// familyForModel redirects a bare /v1 request to the family that owns the model, so a
// MiniMax model is served by the MiniMax pool instead of being forwarded to zen and
// rejected. Unknown models stay on the requested family.
func (s *Server) familyForModel(model, fallback string) string {
	if model == "" {
		return fallback
	}
	if family, ok := freeAliasFamily(model, s.FreeAlias); ok && family != "" {
		return family
	}
	if s.Claude != nil && isClaudeModel(model) {
		return "claude"
	}
	if Families[fallback].Claims(model) {
		return fallback
	}
	names := make([]string, 0, len(Families))
	for name := range Families {
		names = append(names, name)
	}
	sort.Strings(names)
	for _, name := range names {
		if name != fallback && Families[name].Claims(model) {
			return name
		}
	}
	return fallback
}

// tierServesModel reports whether one pooled tier may be handed `model`. The family the
// request resolved to always may; any other family only when it owns the model, because
// forwarding a foreign id produces a provider 400 instead of a retryable failure.
func (s *Server) tierServesModel(family, tier, model string) bool {
	if model == "" || tier == family {
		return true
	}
	if isClaudeModel(model) {
		return tier == "claude"
	}
	return Families[tier].Claims(model)
}

// bridgeOwns reports whether an OAuth bridge can serve the requested model. An empty model
// (no field set) is allowed through so the bridge may apply its own default.
func (s *Server) bridgeOwns(name, model string) bool {
	if model == "" {
		return true
	}
	switch name {
	case "claude":
		return isClaudeModel(model)
	}
	// luna is the generic last resort and may answer any id, so it is never restricted here.
	return true
}

func isClaudeModel(model string) bool {
	model = strings.ToLower(strings.TrimSpace(model))
	return strings.HasPrefix(model, "claude")
}

var cooldown = map[string]time.Duration{
	"auth":    60 * time.Minute,
	"payment": 30 * time.Minute,
	"rate":    5 * time.Minute,
	"server":  time.Minute,
	"network": 30 * time.Second,
}

const maxSteps = 3

// retryable statuses park the key and move to the next one.
var retryable = map[int]bool{
	401: true, 402: true, 403: true, 408: true, 429: true,
	500: true, 502: true, 503: true, 504: true, 529: true,
}

// Key is one credential with its health state.
type Key struct {
	Name          string
	Value         string
	ID            string
	CooldownUntil time.Time
	Strikes       int
	OK            int
	Fail          int
	Healed        int
	LastStatus    int
	// parks holds per-scope cooldowns: "model:<id>" for a per-model refusal and "tier:<paid|free>"
	// for a usage limit. Only a 401 parks the whole key.
	parks map[string]*park
}

// park is one scoped cooldown and how many times it has been struck in a row.
type park struct {
	until   time.Time
	strikes int
}

// Pool is the round-robin rotation for one family.
type Pool struct {
	Family string
	mu     sync.Mutex
	keys   []*Key
	cursor int
}

func newPool(family string) *Pool { return &Pool{Family: family} }

func idOf(value string) string {
	sum := sha256.Sum256([]byte(value))
	return hex.EncodeToString(sum[:])[:8]
}

// Sync adopts the current key list, keeping state for keys that survive a reload.
func (p *Pool) Sync(refs []ports.KeyRef) {
	p.mu.Lock()
	defer p.mu.Unlock()
	previous := map[string]*Key{}
	for _, key := range p.keys {
		previous[key.ID] = key
	}
	var next []*Key
	for _, ref := range refs {
		ident := idOf(ref.Value)
		key, ok := previous[ident]
		if !ok {
			key = &Key{ID: ident}
		}
		key.Name = ref.Name
		key.Value = ref.Value
		next = append(next, key)
	}
	p.keys = next
	if len(p.keys) > 0 {
		p.cursor %= len(p.keys)
	}
}

// Len reports how many keys the pool currently holds.
func (p *Pool) Len() int {
	p.mu.Lock()
	defer p.mu.Unlock()
	return len(p.keys)
}

// Candidates returns up to limit keys, ready ones first, then the ones recovering soonest.
func (p *Pool) Candidates(limit int) []*Key {
	return p.CandidatesFor(limit, "")
}

// CandidatesFor is Candidates for one model. Keys parked for that model (or its quota tier) are
// dropped before the limit is applied, so they never consume an attempt: a request for a model
// that only one key serves still reaches that key.
func (p *Pool) CandidatesFor(limit int, model string) []*Key {
	p.mu.Lock()
	defer p.mu.Unlock()
	if len(p.keys) == 0 {
		return nil
	}
	now := time.Now()
	n := len(p.keys)
	start := p.cursor % n
	var ready, cooling []*Key
	for i := 0; i < n; i++ {
		key := p.keys[(start+i)%n]
		if key.parkedFor(model, now) {
			continue
		}
		if key.CooldownUntil.After(now) {
			cooling = append(cooling, key)
		} else {
			ready = append(ready, key)
		}
	}
	if len(ready) == 0 {
		if Families[p.Family].RateLimited {
			return nil
		}
		sort.Slice(cooling, func(i, j int) bool { return cooling[i].CooldownUntil.Before(cooling[j].CooldownUntil) })
		ready = cooling
	}
	if limit > 0 && len(ready) > limit {
		ready = ready[:limit]
	}
	return ready
}

// parkedFor reports whether this key is parked for model's scope or its quota tier.
func (k *Key) parkedFor(model string, now time.Time) bool {
	if model == "" {
		return false
	}
	for _, scope := range []string{"model:" + strings.ToLower(model), "tier:" + tierOf(model)} {
		if pk, ok := k.parks[scope]; ok && pk.until.After(now) {
			return true
		}
	}
	return false
}

// RecordModelFailure parks one key for a single model, or for a quota tier on a 429. The
// cooldown doubles per consecutive strike of that scope, as RecordFailure does for the key.
func (p *Pool) RecordModelFailure(key *Key, model, class string, status int, retryAfter time.Duration) time.Duration {
	p.mu.Lock()
	defer p.mu.Unlock()
	scope := "model:" + strings.ToLower(model)
	if status == 429 {
		scope = "tier:" + tierOf(model)
	}
	if key.parks == nil {
		key.parks = map[string]*park{}
	}
	pk := key.parks[scope]
	if pk == nil {
		pk = &park{}
		key.parks[scope] = pk
	}
	pk.strikes++
	if pk.strikes > maxSteps {
		pk.strikes = maxSteps
	}
	wait := cooldown[class] * time.Duration(1<<uint(pk.strikes-1))
	if retryAfter > wait {
		wait = retryAfter
	}
	pk.until = time.Now().Add(wait)
	key.Fail++
	key.LastStatus = status
	return wait
}

// Advance moves the rotation past a key that served a request.
func (p *Pool) Advance(key *Key) {
	p.mu.Lock()
	defer p.mu.Unlock()
	for i, candidate := range p.keys {
		if candidate == key {
			p.cursor = (i + 1) % len(p.keys)
			return
		}
	}
}

// RecordOK clears the key's strikes.
func (p *Pool) RecordOK(key *Key) {
	p.mu.Lock()
	defer p.mu.Unlock()
	key.Strikes = 0
	key.CooldownUntil = time.Time{}
	key.OK++
	key.LastStatus = 200
}

// RecordFailure parks the key for a class-based cooldown that doubles per strike.
func (p *Pool) RecordFailure(key *Key, class string, status int, retryAfter time.Duration) time.Duration {
	p.mu.Lock()
	defer p.mu.Unlock()
	key.Strikes++
	if key.Strikes > maxSteps {
		key.Strikes = maxSteps
	}
	wait := cooldown[class] * time.Duration(1<<uint(key.Strikes-1))
	if Families[p.Family].RateLimited && class == "rate" && retryAfter > 0 {
		wait = retryAfter
	} else if retryAfter > wait {
		wait = retryAfter
	}
	if Families[p.Family].RateLimited {
		// Public free tiers are throttling-managed. Bound even valid provider reset
		// metadata so malformed or distant absolute timestamps cannot park a key for weeks.
		if wait < time.Second {
			wait = time.Second
		}
		if wait > 15*time.Minute {
			wait = 15 * time.Minute
		}
	}
	key.CooldownUntil = time.Now().Add(wait)
	key.Fail++
	key.LastStatus = status
	return wait
}

// RecordHeal counts a stream that had to be resumed.
func (p *Pool) RecordHeal(key *Key) {
	p.mu.Lock()
	defer p.mu.Unlock()
	key.Healed++
}

// KeyStatus is the JSON view of one key. Key is whatever the snapshot's mask function produced:
// a tail mask for local rendering, or RedactedKey on the HTTP admin surface. ID is an opaque
// SHA-256 fingerprint that cannot be inverted, so operators can still tell keys apart.
type KeyStatus struct {
	Name            string   `json:"name"`
	Provider        string   `json:"provider"`
	ID              string   `json:"id"`
	Key             string   `json:"key"`
	State           string   `json:"state"`
	CooldownSeconds float64  `json:"cooldownSeconds"`
	Strikes         int      `json:"strikes"`
	OK              int      `json:"ok"`
	Fail            int      `json:"fail"`
	Healed          int      `json:"healed"`
	LastStatus      int      `json:"lastStatus"`
	RateLimited     bool     `json:"rateLimited"`
	Parked          []string `json:"parked,omitempty"`
}

// RedactedKey is what the HTTP admin surface reports instead of a credential. A prefix and
// suffix are still key material: ten known characters plus four is enough to confirm a guess,
// and the pair also fingerprints the key. HTTP callers get nothing back.
const RedactedKey = "<redacted>"

// Snapshot masks every credential and reports the current state. The mask keeps a readable
// hint so a terminal operator can tell two entries apart; it is for local rendering only.
func (p *Pool) Snapshot() []KeyStatus { return p.snapshot(Mask) }

// SnapshotRedacted is Snapshot with no key material at all, for the HTTP admin surface.
func (p *Pool) SnapshotRedacted() []KeyStatus {
	return p.snapshot(func(string) string { return RedactedKey })
}

// snapshot builds the JSON view, delegating how a credential is displayed to maskKey.
func (p *Pool) snapshot(maskKey func(string) string) []KeyStatus {
	p.mu.Lock()
	defer p.mu.Unlock()
	now := time.Now()
	out := make([]KeyStatus, 0, len(p.keys))
	for _, key := range p.keys {
		remaining := 0.0
		state := "ready"
		if key.CooldownUntil.After(now) {
			state = "cooling"
			remaining = key.CooldownUntil.Sub(now).Seconds()
		}
		var parked []string
		for scope, pk := range key.parks {
			if pk.until.After(now) {
				parked = append(parked, scope)
			}
		}
		sort.Strings(parked)
		out = append(out, KeyStatus{
			Name: key.Name, Provider: p.Family, ID: key.ID, Key: maskKey(key.Value), State: state,
			CooldownSeconds: remaining, Strikes: key.Strikes, OK: key.OK,
			Fail: key.Fail, Healed: key.Healed, LastStatus: key.LastStatus,
			RateLimited: Families[p.Family].RateLimited, Parked: parked,
		})
	}
	return out
}

// Mask reduces a credential to at most a 4-character tail. Nothing else about the value is
// revealed: no prefix, no length, no middle. Very short values reveal nothing at all.
func Mask(value string) string {
	if len(value) <= 4 {
		return "…"
	}
	return "…" + value[len(value)-4:]
}

func classify(status int) string {
	switch {
	case status == 401 || status == 403:
		return "auth"
	case status == 402:
		return "payment"
	case status == 429:
		return "rate"
	default:
		return "server"
	}
}

func classifyForFamily(family string, status int) string {
	if Families[family].RateLimited && status == 429 {
		return "rate"
	}
	return classify(status)
}

func familyFor(name, value string) string {
	upper := strings.ToUpper(name)
	switch {
	case strings.HasPrefix(upper, "OR_"):
		return "openrouter"
	case strings.HasPrefix(upper, "NV_"):
		return "nvidia"
	case strings.HasPrefix(upper, "KG_"):
		return "kilo"
	case strings.HasPrefix(upper, "MINIMAX_"):
		return "minimax"
	case strings.HasPrefix(upper, "OC_"):
		return "ocgo"
	case strings.HasPrefix(value, "oc_sk_"):
		return "ocgo"
	default:
		return "minimax"
	}
}

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}
