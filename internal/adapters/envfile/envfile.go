// Package envfile discovers keys from an env file. Adapter for ports.KeySource.
package envfile

import (
	"bufio"
	"context"
	"os"
	"os/exec"
	"regexp"
	"strings"

	"ocgo/internal/ports"
)

var keyName = regexp.MustCompile(`(?i)^(OC|MINIMAX|OR|NV|KG)_([A-Z0-9]+_)*API_KEY$`)

// Source reads keys from one env file; the file is re-read on every Discover so edits are
// picked up without a restart.
type Source struct {
	Path string
}

func New(path string) *Source { return &Source{Path: path} }

// Discover returns configured credentials for the supported provider families. Gateway
// prefixes are intentionally matched dynamically, so OR_ACCOUNT_API_KEY, NV_TEAM_API_KEY,
// and KG_PRIMARY_API_KEY follow the existing pool naming convention.
func (s *Source) Discover(_ context.Context) ([]ports.KeyRef, error) {
	file, err := os.Open(s.Path)
	if err != nil {
		return nil, err
	}
	defer file.Close()

	var keys []ports.KeyRef
	seen := map[string]bool{}
	scanner := bufio.NewScanner(file)
	scanner.Buffer(make([]byte, 0, 64*1024), 1024*1024)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		line = strings.TrimPrefix(line, "export ")
		name, value, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		name = strings.TrimSpace(name)
		value = strings.Trim(strings.TrimSpace(value), `"'`)
		if !keyName.MatchString(name) || value == "" || seen[value] {
			continue
		}
		seen[value] = true
		keys = append(keys, ports.KeyRef{Name: name, Value: value, Provider: providerFor(name, value)})
	}
	if err := scanner.Err(); err != nil {
		return nil, err
	}
	return keys, nil
}

// providerFor prefers the variable name (the documented convention) and falls back to the
// value's prefix, which is what actually distinguishes the two credential families.
func providerFor(name, value string) string {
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

// EnsureExecutable is a small helper for installers: it resolves a binary on PATH.
func EnsureExecutable(name string) (string, bool) {
	path, err := exec.LookPath(name)
	if err != nil {
		return "", false
	}
	return path, true
}
