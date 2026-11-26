package domain

import "math/rand"

// DefaultSessionCap is how many concurrently active sessions one provider accepts. A new
// session goes to a provider below the cap; an existing one stays wherever it was pinned.
const DefaultSessionCap = 3

// Provider is one placement candidate: a pooled provider family, how many sessions are
// currently active on it, and whether it can serve at all right now.
type Provider struct {
	Name   string
	Active int
	Usable bool
}

// Place chooses a provider for a NEW session. Providers arrive in priority order, which only
// fixes the candidate order so an injected rand stays reproducible; selection itself is
// uniform over every provider with Active < cap and Usable, so load spreads instead of always
// filling the head of the priority list.
//
// It returns ok=false when no provider has capacity or is usable, leaving the caller free to
// queue, or to fall through to the next priority tier.
func Place(providers []Provider, cap int, rng *rand.Rand) (name string, ok bool) {
	if cap <= 0 {
		cap = DefaultSessionCap
	}
	eligible := make([]Provider, 0, len(providers))
	for _, provider := range providers {
		if provider.Name == "" || !provider.Usable || provider.Active >= cap {
			continue
		}
		eligible = append(eligible, provider)
	}
	if len(eligible) == 0 {
		return "", false
	}
	if rng == nil {
		rng = rand.New(rand.NewSource(1)) // deterministic fallback; callers should inject
	}
	return eligible[rng.Intn(len(eligible))].Name, true
}
