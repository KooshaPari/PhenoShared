package proxy

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"ocgo/internal/domain"
)

// FreeAliasCandidates returns eligible concrete free models for a provider-scoped alias.
// Native provider aliases such as openrouter/free and kilo-auto/free are passed through as
// single candidates. Other aliases are discovered from the provider's own model catalogue.
func (s *Server) FreeAliasCandidates(ctx context.Context, family string, requested string) []string {
	if s.FreeAlias == "" {
		s.FreeAlias = "free"
	}
	if requested == "openrouter/free" && family == "openrouter" {
		return []string{requested}
	}
	if requested == "kilo-auto/free" && family == "kilo" {
		return []string{requested}
	}
	aliasFamily, isAlias := freeAliasFamily(requested, s.FreeAlias)
	if !isAlias {
		return nil
	}
	if aliasFamily != "" {
		family = aliasFamily
	}
	if len(s.FreeModels) > 0 {
		return filterFreeModels(s.FreeModels, family)
	}
	cacheKey := family + ":" + requested
	s.freeMu.Lock()
	defer s.freeMu.Unlock()
	if !s.freeAt.IsZero() && time.Since(s.freeAt) < 10*time.Minute && s.freeCacheKey == cacheKey {
		return append([]string(nil), s.freeCache...)
	}
	s.freeCache = s.freeModelsFromCatalogue(ctx, family)
	s.freeCacheKey = cacheKey
	s.freeAt = time.Now()
	return append([]string(nil), s.freeCache...)
}

// filterFreeModels keeps the ids a configured --free-models list offers for a family. The
// ids the upstream has retired are dropped here too: an operator list must not reintroduce a
// model the upstream has deprecated.
func filterFreeModels(models []string, family string) []string {
	switch family {
	case "ocgo":
		// The ocgo free tier is the `-free` id suffix.
		return domain.FreeModelIDs(models)
	case "openrouter":
		return domain.Dedupe(liveModels(models, func(model string) bool {
			return strings.HasSuffix(model, ":free")
		}))
	case "nvidia":
		return domain.Dedupe(liveModels(models, isNVIDIAChatModel))
	case "kilo":
		return domain.Dedupe(liveModels(models, func(model string) bool {
			return model == "kilo-auto/free" || strings.HasSuffix(model, ":free")
		}))
	}
	return nil
}

// liveModels keeps the ids that satisfy keep and drops the ones the upstream has retired.
func liveModels(models []string, keep func(string) bool) []string {
	var out []string
	for _, model := range models {
		if domain.IsRetiredModel(model) || !keep(model) {
			continue
		}
		out = append(out, model)
	}
	return out
}

func freeAliasFamily(model, configured string) (string, bool) {
	switch model {
	case "openrouter-free":
		return "openrouter", true
	case "nv-free":
		return "nvidia", true
	case "kg-free", "kilo-auto/free":
		return "kilo", true
	case configured, configured + "-any":
		return "", true
	default:
		return "", false
	}
}

// freeModelsFromCatalogue lists the provider's own free models for an alias. Each family has
// its own free contract, and the ids the upstream has retired are never offered.
func (s *Server) freeModelsFromCatalogue(ctx context.Context, family string) []string {
	models := s.catalogue(ctx, family)
	switch family {
	case "ocgo":
		// The ocgo catalogue is the free tier itself: every `-free` id, minus the retired ones.
		return domain.FreeModelIDs(models)
	case "openrouter":
		// :free is the OpenRouter contract for a no-cost model.
		return domain.Dedupe(liveModels(models, func(model string) bool {
			return strings.HasSuffix(model, ":free")
		}))
	case "nvidia":
		return domain.Dedupe(liveModels(models, isNVIDIAChatModel))
	case "kilo":
		// The catalogue already carries the provider's free markers for this family.
		return domain.Dedupe(liveModels(models, func(string) bool { return true }))
	}
	return nil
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
	return parseModelCatalogue(resp.Body, family)
}

type catalogueEntry struct {
	ID      string `json:"id"`
	Pricing struct {
		Prompt     string `json:"prompt"`
		Completion string `json:"completion"`
	} `json:"pricing"`
	Free bool   `json:"free"`
	Type string `json:"type"`
}

func parseModelCatalogue(body io.Reader, family string) []string {
	var payload struct {
		Data []catalogueEntry `json:"data"`
	}
	if json.NewDecoder(body).Decode(&payload) != nil {
		return nil
	}
	var ids []string
	for _, model := range payload.Data {
		if model.ID == "" {
			continue
		}
		free := model.Free || strings.EqualFold(model.Type, "free")
		switch family {
		case "ocgo":
			free = free || strings.HasSuffix(model.ID, "-free")
		case "openrouter":
			// :free is the OpenRouter contract for a no-cost model; zero pricing metadata
			// alone is not treated as proof that a funded account is unnecessary.
			free = strings.HasSuffix(model.ID, ":free")
		case "kilo":
			free = strings.HasSuffix(model.ID, ":free") || free
		case "nvidia":
			// API Catalog availability does not itself prove an endpoint is free. Require
			// explicit free metadata or zero prompt and completion prices.
			free = free || (model.Pricing.Prompt == "0" && model.Pricing.Completion == "0")
		}
		if free {
			ids = append(ids, model.ID)
		}
	}
	return domain.Dedupe(ids)
}

func isNVIDIAChatModel(id string) bool {
	// Catalog includes embedding, rerank, safety and multimodal generation APIs. Restrict
	// the openai-compatible chat pool to the text-generation families with documented IDs.
	for _, prefix := range []string{"nvidia/", "meta/", "google/", "deepseek-ai/", "deepseek/", "qwen/", "z-ai/", "openai/", "mistralai/", "minimaxai/", "moonshotai/", "stepfun-ai/", "poolside/", "microsoft/"} {
		if strings.HasPrefix(strings.ToLower(id), prefix) {
			return true
		}
	}
	return false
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

// DescribeAlias is the startup line for the free alias: the resolved list when it is
// configured, and a note when it will be discovered from the upstream catalogue.
func (s *Server) DescribeAlias() string {
	if len(s.FreeModels) > 0 {
		return fmt.Sprintf("%s -> %v", s.FreeAlias, domain.Dedupe(s.FreeModels))
	}
	return s.FreeAlias + " -> discovered from upstream -free model ids"
}
