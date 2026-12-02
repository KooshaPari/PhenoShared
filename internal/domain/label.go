package domain

import "strings"

// Label is the human-readable identity derived from a key name. It is purely a function of
// the name, so there is no manual labelling step and no state to keep in sync.
//
//	OC_ICLOUD_API_KEY        -> Type OpenCode Go, Name Icloud,     What an API key
//	OPENCODE_GO_POOL_KEY     -> Type OpenCode Go, Name Pool,       What a pool key
//	MINIMAX_API_KEY          -> Type MiniMax,     Name (none),     What an API key
//	GEMINI_FOO_API_KEY       -> Type Gemini,      Name Foo,        What an API key
type Label struct {
	Type string
	Name string
	What string
}

// nameNone is rendered when a key carries no middle segment, e.g. MINIMAX_API_KEY.
const nameNone = "(none)"

// knownPrefixes maps a literal prefix to the product name it identifies. The longest match
// wins, so OPENCODE_GO_ is checked before the shorter OC_ family.
var knownPrefixes = []struct {
	prefix string
	kind   string
}{
	{"OPENCODE_GO_", "OpenCode Go"},
	{"OC_", "OpenCode Go"},
	{"MINIMAX_", "MiniMax"},
}

// DeriveLabel builds a Label from a key name. Unknown prefixes degrade to a title-cased
// version of their first segment instead of failing, so a new family still reads sensibly.
func DeriveLabel(name string) Label {
	upper := strings.ToUpper(strings.TrimSpace(name))
	if upper == "" {
		return Label{Type: "Unknown", Name: nameNone, What: "a key"}
	}

	kind := ""
	rest := upper
	for _, p := range knownPrefixes {
		if strings.HasPrefix(upper, p.prefix) {
			kind = p.kind
			rest = strings.TrimPrefix(upper, p.prefix)
			break
		}
	}
	if kind == "" {
		// Unknown family: the segment before the first underscore is the type.
		segment, remainder, found := strings.Cut(upper, "_")
		if !found {
			// No underscore at all: the whole name is the type, with no middle segment.
			return Label{Type: titleCase(upper), Name: nameNone, What: "a key"}
		}
		kind = titleCase(segment)
		rest = remainder
	}

	what, middle := splitSuffix(rest)
	if middle == "" {
		return Label{Type: kind, Name: nameNone, What: what}
	}
	return Label{Type: kind, Name: titleCase(middle), What: what}
}

// splitSuffix peels the known "what" suffixes off the remainder and returns the phrase plus
// the middle segment that names the key.
func splitSuffix(rest string) (what, middle string) {
	switch {
	// A bare `API_KEY` / `POOL_KEY` remainder means the key has no middle segment, e.g.
	// MINIMAX_API_KEY -> MiniMax / (none).
	case rest == "API_KEY":
		return "an API key", ""
	case rest == "POOL_KEY":
		return "a pool key", "Pool"
	case strings.HasSuffix(rest, "_API_KEY"):
		return "an API key", strings.TrimSuffix(rest, "_API_KEY")
	case strings.HasSuffix(rest, "_POOL_KEY"):
		return "a pool key", strings.TrimSuffix(rest, "_POOL_KEY")
	case strings.HasSuffix(rest, "_KEY"):
		return "a key", strings.TrimSuffix(rest, "_KEY")
	case strings.HasSuffix(rest, "_TOKEN"):
		return "a token", strings.TrimSuffix(rest, "_TOKEN")
	default:
		return "an API key", rest
	}
}

// titleCase lowercases the rest and upper-cases the first rune: GMAILDEF -> Gmaildef,
// GMAIL2 -> Gmail2. It is deliberately ASCII-only; key names are.
func titleCase(segment string) string {
	segment = strings.Trim(segment, "_")
	if segment == "" {
		return ""
	}
	lower := strings.ToLower(segment)
	return strings.ToUpper(lower[:1]) + lower[1:]
}
