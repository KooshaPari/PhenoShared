package proxy

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"math/rand"
	"strings"
	"sync"
	"time"
)

// Sticky keeps per-session choices stable so provider-side KV caches stay warm.
//
// Two things are pinned for a session:
//   - which pooled key serves it, because the provider caches prompt state per credential;
//   - which concrete model a `-free` alias resolves to, because switching models discards the
//     cache entirely.
//
// A session is identified by the client's own conversation id when it sends one, and otherwise
// by a hash of the first user message, which is stable across turns of the same chat.
type Sticky struct {
	TTL time.Duration

	mu       sync.Mutex
	entries  map[string]*stickyEntry
	rand     *rand.Rand
	lastGCAt time.Time
}

type stickyEntry struct {
	keyID    string
	provider string
	model    string
	failed   map[string]bool
	expires  time.Time
}

// NewSticky builds the session affinity table. TTL bounds how long an idle session keeps its
// pin; a session that keeps talking refreshes it.
func NewSticky(ttl time.Duration) *Sticky {
	if ttl <= 0 {
		ttl = 12 * time.Hour
	}
	return &Sticky{
		TTL:     ttl,
		entries: map[string]*stickyEntry{},
		rand:    rand.New(rand.NewSource(time.Now().UnixNano())),
	}
}

// SessionID derives a stable id for a conversation.
//
// Order of preference: the client's explicit session header, then the first user message. The
// header wins because a harness can rotate it; the message hash is the fallback that still
// keeps a chat together when the harness sends no id at all.
func SessionID(header func(string) string, body []byte) string {
	for _, name := range []string{"x-session-id", "x-opencode-session", "x-conversation-id"} {
		if value := strings.TrimSpace(header(name)); value != "" {
			return "h:" + shortHash(value)
		}
	}
	var payload struct {
		Messages []struct {
			Role    string          `json:"role"`
			Content json.RawMessage `json:"content"`
		} `json:"messages"`
	}
	if err := json.Unmarshal(body, &payload); err == nil {
		for _, message := range payload.Messages {
			if message.Role != "user" {
				continue
			}
			var text string
			if err := json.Unmarshal(message.Content, &text); err != nil {
				text = string(message.Content) // multimodal content: hash the raw JSON
			}
			if text = strings.TrimSpace(text); text != "" {
				return "m:" + shortHash(text)
			}
		}
	}
	return ""
}

func shortHash(value string) string {
	sum := sha256.Sum256([]byte(value))
	return hex.EncodeToString(sum[:])[:16]
}

// Key returns the pinned key for a session, if the pin is still fresh and the key is usable.
func (s *Sticky) Key(session string, usable func(id string) bool) string {
	if s == nil || session == "" {
		return ""
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	entry, ok := s.entries[session]
	if !ok || time.Now().After(entry.expires) {
		return ""
	}
	if !usable(entry.keyID) {
		delete(s.entries, session) // the pinned key went on cooldown: re-pin on success
		return ""
	}
	return entry.keyID
}

// PinKey records which key served a session.
func (s *Sticky) PinKey(session, keyID string) {
	if s == nil || session == "" || keyID == "" {
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.entry(session).keyID = keyID
}

// Provider returns the pinned provider for a session while the pin is fresh. It never creates
// an entry, so asking about an unknown session costs nothing and does not start a TTL.
func (s *Sticky) Provider(session string) string {
	if s == nil || session == "" {
		return ""
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	entry, ok := s.entries[session]
	if !ok || time.Now().After(entry.expires) {
		return ""
	}
	return entry.provider
}

// PinProvider records which provider serves a session. The pin is independent of the key pin:
// a session keeps its provider even when that provider is at the session cap, because moving
// it would throw away the provider's KV cache.
func (s *Sticky) PinProvider(session, provider string) {
	if s == nil || session == "" || provider == "" {
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.entry(session).provider = provider
}

// ActiveByProvider counts sessions that are active on each provider. A session is active while
// it has a provider pin and has made a request within the TTL, which entry() refreshes. Expired
// entries are dropped as they are counted, so the result is always current.
func (s *Sticky) ActiveByProvider() map[string]int {
	counts := map[string]int{}
	if s == nil {
		return counts
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	now := time.Now()
	for session, entry := range s.entries {
		if now.After(entry.expires) {
			delete(s.entries, session)
			continue
		}
		if entry.provider != "" {
			counts[entry.provider]++
		}
	}
	return counts
}

// Model resolves an alias to a concrete model, choosing once per session and keeping it.
//
// `candidates` is the alias's pool (for `free`, every model whose id ends in `-free`). An empty
// or single-element list is returned unchanged, so this is a no-op for normal model names.
func (s *Sticky) Model(session string, requested string, candidates []string) string {
	if s == nil || len(candidates) == 0 {
		return requested
	}
	if len(candidates) == 1 {
		return candidates[0]
	}
	if session == "" {
		// No conversation id: pick once per process rather than flapping per request.
		session = "\x00global"
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	entry := s.entry(session)
	if entry.model != "" && contains(candidates, entry.model) {
		return entry.model
	}
	entry.model = candidates[s.rand.Intn(len(candidates))]
	return entry.model
}

// Rotate moves the session's model pin to the next candidate that has not failed yet, so a
// dead free model does not pin a conversation. It returns the next model, or "" when every
// candidate has been tried.
func (s *Sticky) Rotate(session string, candidates []string) string {
	if s == nil || len(candidates) < 2 {
		return ""
	}
	if session == "" {
		session = "\x00global"
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	entry := s.entry(session)
	if entry.failed == nil {
		entry.failed = map[string]bool{}
	}
	entry.failed[entry.model] = true
	for _, candidate := range candidates {
		if !entry.failed[candidate] {
			entry.model = candidate
			return candidate
		}
	}
	return ""
}

// entry returns a live entry for the session, refreshing its TTL and collecting expired ones
// occasionally so a long-running proxy does not grow without bound.
func (s *Sticky) entry(session string) *stickyEntry {
	now := time.Now()
	if s.lastGCAt.IsZero() || now.Sub(s.lastGCAt) > 10*time.Minute {
		for id, candidate := range s.entries {
			if now.After(candidate.expires) {
				delete(s.entries, id)
			}
		}
		s.lastGCAt = now
	}
	entry, ok := s.entries[session]
	if !ok {
		entry = &stickyEntry{}
		s.entries[session] = entry
	}
	entry.expires = now.Add(s.TTL)
	return entry
}

// StripProviderPrefix removes a route-pin prefix such as "ocgo-pool:" from a model name.
//
// Harnesses route-pin a model to a provider by writing "<provider>:<model>". The pool is
// already the provider, so the prefix is meaningless upstream and must be dropped or the
// upstream rejects the id as unknown. Only known provider slugs are stripped, so ids that
// legitimately contain a colon (ollama-style "llama3:8b") pass through untouched.
func StripProviderPrefix(model string) string {
	i := strings.IndexByte(model, ':')
	if i <= 0 || i == len(model)-1 {
		return model
	}
	head, tail := model[:i], model[i+1:]
	switch head {
	case "ocgo", "ocgo-pool", "minimax", "minimax-direct", "jcode", "kcode":
		return tail
	}
	return model
}

// RewriteModel swaps the `model` field in a chat-completions body, leaving everything else
// byte-identical apart from key order.
func RewriteModel(body []byte, model string) ([]byte, bool) {
	var payload map[string]json.RawMessage
	if err := json.Unmarshal(body, &payload); err != nil {
		return body, false
	}
	encoded, err := json.Marshal(model)
	if err != nil {
		return body, false
	}
	payload["model"] = encoded
	out, err := json.Marshal(payload)
	if err != nil {
		return body, false
	}
	return out, true
}

// ModelOf reads the requested model from a body.
func ModelOf(body []byte) string {
	var payload struct {
		Model string `json:"model"`
	}
	if err := json.Unmarshal(body, &payload); err != nil {
		return ""
	}
	return payload.Model
}

func contains(values []string, want string) bool {
	for _, value := range values {
		if value == want {
			return true
		}
	}
	return false
}
