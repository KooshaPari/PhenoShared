package domain

import "strings"

// DefaultPriority is the provider chain the proxy walks when a request cannot be served by
// the family it asked for. Pooled keys come first (cheapest and already paid for), then the
// OAuth bridges, which burn a subscription rather than a key.
var DefaultPriority = []string{"ocgo", "minimax", "openrouter", "nvidia", "kilo", "luna"}

// PriorityAfter rotates a priority order so that `requested` is tried first and everything
// after it keeps the configured order. A requested tier that is not in the order is inserted
// at the head, so an explicit mount still tries what was actually asked for before falling
// back. Unknown, empty or duplicate entries are dropped.
//
// The returned slice is always a fresh copy: callers mutate it when ordering attempts.
func PriorityAfter(order []string, requested string) []string {
	clean := Dedupe(order)
	requested = strings.TrimSpace(requested)
	if requested == "" {
		return clean
	}
	start := -1
	for i, tier := range clean {
		if tier == requested {
			start = i
			break
		}
	}
	if start < 0 {
		return append([]string{requested}, clean...)
	}
	out := make([]string, 0, len(clean))
	out = append(out, clean[start:]...)
	out = append(out, clean[:start]...)
	return out
}

// Dedupe trims, drops empties, and removes repeated tiers while preserving first-seen order.
func Dedupe(values []string) []string {
	seen := map[string]bool{}
	var out []string
	for _, value := range values {
		value = strings.TrimSpace(value)
		if value == "" || seen[value] {
			continue
		}
		seen[value] = true
		out = append(out, value)
	}
	return out
}

// FreeModelIDs filters a provider's model list down to the free tier: every id that ends in
// "-free", in the order the provider returned them. Duplicates are removed because the same
// model can appear under several owners.
func FreeModelIDs(ids []string) []string {
	seen := map[string]bool{}
	var out []string
	for _, id := range ids {
		id = strings.TrimSpace(id)
		if id == "" || seen[id] || !strings.HasSuffix(id, "-free") || id == "-free" {
			continue
		}
		seen[id] = true
		out = append(out, id)
	}
	return out
}

// SplitList parses a comma-separated flag value into a trimmed, de-duplicated slice.
func SplitList(value string) []string {
	return Dedupe(strings.Split(value, ","))
}
