package proxy

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"

	"ocgo/internal/domain"
)

// FreeAliasCandidates returns the concrete models the `free` alias may resolve to for a
// family. An explicit FreeModels list always wins, because the operator may want to pin a
// subset. Otherwise the upstream catalogue is queried once every ten minutes and filtered to
// the ids ending in `-free`, which is the definition of the alias.
func (s *Server) FreeAliasCandidates(ctx context.Context, family string, requested string) []string {
	candidates := s.freeAliasCandidates(ctx, family, requested)
	if family == "ocgo" && candidates != nil {
		// The alias may only resolve to operator-approved models on the ocgo pool.
		return approvedOnly(candidates)
	}
	return candidates
}

func (s *Server) freeAliasCandidates(ctx context.Context, family string, requested string) []string {
	if s.FreeAlias == "" {
		s.FreeAlias = "free"
	}
	if requested != s.FreeAlias && requested != s.FreeAlias+"-any" {
		return nil
	}
	if len(s.FreeModels) > 0 {
		return domain.Dedupe(s.FreeModels)
	}
	s.freeMu.Lock()
	defer s.freeMu.Unlock()
	if !s.freeAt.IsZero() && time.Since(s.freeAt) < 10*time.Minute {
		return s.freeCache
	}
	s.freeAt = time.Now()
	s.freeCache = domain.FreeModelIDs(s.catalogue(ctx, family))
	return s.freeCache
}

// catalogue lists model ids from the upstream /v1/models endpoint using a ready pool key.
// Any failure yields nil, which leaves the alias unresolved rather than sending a model name
// the client never asked to use.
func (s *Server) catalogue(ctx context.Context, family string) []string {
	var key *Key
	if pool, ok := s.Pools[family]; ok {
		if keys := pool.Candidates(1); len(keys) > 0 {
			key = keys[0]
		}
	}
	if key == nil {
		for _, pool := range s.Pools {
			if keys := pool.Candidates(1); len(keys) > 0 {
				key = keys[0]
				break
			}
		}
	}
	if key == nil {
		return nil
	}
	upstream := Families[family].Upstream
	if upstream == "" {
		upstream = Families[s.DefaultFamily].Upstream
	}
	if upstream == "" {
		return nil
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet,
		strings.TrimSuffix(upstream, "/")+"/v1/models", nil)
	if err != nil {
		return nil
	}
	req.Header.Set("Authorization", "Bearer "+key.Value)
	req.Header.Set("Accept", "application/json")
	// The upstream rejects requests without a session id (MissingSessionID), and this is an
	// upstream call like any other.
	if s.SessionID != "" && req.Header.Get("x-opencode-session") == "" {
		req.Header.Set("x-opencode-session", s.SessionID)
	}
	resp, err := s.client.Do(req)
	if err != nil {
		return nil
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		return nil
	}
	var payload struct {
		Data []struct {
			ID string `json:"id"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return nil
	}
	ids := make([]string, 0, len(payload.Data))
	for _, model := range payload.Data {
		ids = append(ids, model.ID)
	}
	return ids
}

// resolveModel expands a model alias (`free`) to a concrete model, pinned per session.
// It returns the rewritten body and whether anything changed.
func (s *Server) resolveModel(ctx context.Context, family, session string, body []byte) ([]byte, bool) {
	if s.Sticky == nil {
		return body, false
	}
	requested := ModelOf(body)
	if requested == "" {
		return body, false
	}

	// A route-pinned name such as "ocgo-pool:deepseek-v4.1-flash" carries a provider prefix
	// the upstream does not know. Strip it even when no alias applies, otherwise the request
	// fails upstream as an unknown model.
	stripped := StripProviderPrefix(requested)
	prefixChanged := stripped != requested
	if prefixChanged {
		s.Logger.Printf("model prefix stripped: %q -> %q", requested, stripped)
		requested = stripped
		if rewritten, ok := RewriteModel(body, requested); ok {
			body = rewritten
		}
	}

	candidates := s.FreeAliasCandidates(ctx, family, requested)
	if len(candidates) == 0 {
		return body, prefixChanged
	}
	resolved := s.Sticky.Model(session, requested, candidates)
	if resolved == requested {
		return body, prefixChanged
	}
	s.Logger.Printf("model alias %q -> %q (session %s)", requested, resolved, shortSession(session))
	rewritten, ok := RewriteModel(body, resolved)
	if !ok {
		return body, prefixChanged
	}
	return rewritten, true
}

// shortSession keeps the log line readable without exposing the hashed conversation content.
func shortSession(session string) string {
	if len(session) > 8 {
		return session[:8]
	}
	if session == "" {
		return "anonymous"
	}
	return session
}

// aliasFailover moves a session's alias pin to the next candidate after a failed attempt.
// It returns the next model, or "" once every candidate has been tried.
func (s *Server) aliasFailover(ctx context.Context, family, session string, requested string) string {
	if s.Sticky == nil {
		return ""
	}
	candidates := s.FreeAliasCandidates(ctx, family, requested)
	if len(candidates) < 2 {
		return ""
	}
	next := s.Sticky.Rotate(session, candidates)
	if next == "" {
		return ""
	}
	s.Logger.Printf("model alias %q failover -> %q (session %s)", requested, next, shortSession(session))
	return next
}

// DescribeAlias is the startup line for the free alias: the resolved list when it is
// configured, and a note when it will be discovered from the upstream catalogue.
func (s *Server) DescribeAlias() string {
	if len(s.FreeModels) > 0 {
		return fmt.Sprintf("%s -> %v", s.FreeAlias, domain.Dedupe(s.FreeModels))
	}
	return s.FreeAlias + " -> discovered from upstream -free model ids"
}
