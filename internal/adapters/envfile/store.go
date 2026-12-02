// Package envfile reads and writes the plain `KEY=value` env file the CLI already consumes.
// This file adds the CRUD half (Store) alongside the read-only Discover half (Source).
package envfile

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

// validName is the accepted shape of an environment variable name.
var validName = regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_]*$`)

// ErrMissingName / ErrMissingValue are returned by ParsePasted for malformed input.
var (
	ErrMissingName  = errors.New("no KEY=value found in input")
	ErrInvalidName  = errors.New("invalid environment variable name")
	ErrValueNewline = errors.New("value must not contain a newline")
)

// Entry is one `KEY=value` pair from the file.
type Entry struct {
	Name  string
	Value string
}

// WriteMode selects which write path Set uses. Both converge on the same end state for a
// canonically formatted file; they differ only in how much of the rest of the file they
// normalise.
type WriteMode int

const (
	// InPlace touches only the target key's line, leaving every other line byte-for-byte as
	// it was. This is the default because it produces the smallest diff on a hand-curated file.
	InPlace WriteMode = iota
	// Rewrite re-renders every entry line canonically as `NAME=value` (dropping `export `
	// prefixes and stray quoting). It exists so a file that has drifted, gained duplicate
	// keys or mixed quoting styles can be healed in one operation. With a canonical file the
	// resulting bytes are identical to InPlace, so callers never observe a format difference.
	Rewrite
)

// Store is a CRUD view over one env file.
type Store struct{ Path string }

func NewStore(path string) *Store { return &Store{Path: path} }

// line is one physical file line. An entry line also carries its parsed name and value; a
// raw line (comment, blank, foreign assignment) is kept verbatim.
type line struct {
	raw   string
	entry bool
	name  string
	value string
}

// Load parses the file into lines. A missing file is treated as empty so `add` and `init`
// do not need a special case.
func (s *Store) Load() ([]line, error) {
	data, err := os.ReadFile(s.Path)
	if err != nil {
		if os.IsNotExist(err) {
			return nil, nil
		}
		return nil, err
	}
	return parseLines(string(data)), nil
}

func parseLines(text string) []line {
	text = strings.ReplaceAll(text, "\r\n", "\n")
	text = strings.TrimSuffix(text, "\n")
	if text == "" {
		return nil
	}
	raw := strings.Split(text, "\n")
	lines := make([]line, 0, len(raw))
	for _, r := range raw {
		if name, value, ok := parseAssignment(r); ok {
			lines = append(lines, line{raw: r, entry: true, name: name, value: value})
			continue
		}
		lines = append(lines, line{raw: r})
	}
	return lines
}

// parseAssignment recognises `NAME=value`, `export NAME=value`, and quoted values.
func parseAssignment(text string) (name, value string, ok bool) {
	trimmed := strings.TrimSpace(text)
	if trimmed == "" || strings.HasPrefix(trimmed, "#") {
		return "", "", false
	}
	trimmed = strings.TrimPrefix(trimmed, "export ")
	name, value, ok = strings.Cut(trimmed, "=")
	if !ok {
		return "", "", false
	}
	name = strings.TrimSpace(name)
	if !validName.MatchString(name) {
		return "", "", false
	}
	value = strings.TrimSpace(value)
	if len(value) >= 2 {
		if (value[0] == '"' && value[len(value)-1] == '"') || (value[0] == '\'' && value[len(value)-1] == '\'') {
			value = value[1 : len(value)-1]
		}
	}
	return name, value, true
}

// List returns every assignment in file order. Values are included for internal use; callers
// that print must mask them.
func (s *Store) List() ([]Entry, error) {
	lines, err := s.Load()
	if err != nil {
		return nil, err
	}
	var out []Entry
	for _, l := range lines {
		if l.entry {
			out = append(out, Entry{Name: l.name, Value: l.value})
		}
	}
	return out, nil
}

// Get returns one key's value.
func (s *Store) Get(name string) (string, bool, error) {
	entries, err := s.List()
	if err != nil {
		return "", false, err
	}
	for _, e := range entries {
		if e.Name == name {
			return e.Value, true, nil
		}
	}
	return "", false, nil
}

// Set writes one key. Existing occurrences of the name are replaced in place (at the first
// occurrence) and any duplicates collapse into that one line; a new name is appended.
func (s *Store) Set(name, value string, mode WriteMode) error {
	if !validName.MatchString(name) {
		return fmt.Errorf("%w: %q", ErrInvalidName, name)
	}
	if strings.ContainsAny(value, "\r\n") {
		return ErrValueNewline
	}
	lines, err := s.Load()
	if err != nil {
		return err
	}

	placed := false
	lastIdx := map[string]int{}
	if mode == Rewrite {
		for i, l := range lines {
			if l.entry {
				lastIdx[l.name] = i
			}
		}
	}
	out := make([]line, 0, len(lines)+1)
	for i, l := range lines {
		if l.entry && l.name == name {
			if !placed {
				out = append(out, line{raw: name + "=" + value, entry: true, name: name, value: value})
				placed = true
			}
			continue // drop duplicate occurrences
		}
		if l.entry && mode == Rewrite {
			if lastIdx[l.name] != i {
				continue // heal duplicates: keep the last occurrence only
			}
			out = append(out, line{raw: l.name + "=" + l.value, entry: true, name: l.name, value: l.value})
			continue
		}
		out = append(out, l)
	}
	if !placed {
		out = append(out, line{raw: name + "=" + value, entry: true, name: name, value: value})
	}
	return s.save(out)
}

// Remove deletes every line for the name. It reports whether anything matched.
func (s *Store) Remove(name string) (bool, error) {
	lines, err := s.Load()
	if err != nil {
		return false, err
	}
	found := false
	out := make([]line, 0, len(lines))
	for _, l := range lines {
		if l.entry && l.name == name {
			found = true
			continue
		}
		out = append(out, l)
	}
	if !found {
		return false, nil
	}
	return true, s.save(out)
}

// Init creates the file (or confirms it exists) with mode 600.
func (s *Store) Init() (bool, error) {
	if _, err := os.Stat(s.Path); err == nil {
		return false, os.Chmod(s.Path, 0o600)
	} else if !os.IsNotExist(err) {
		return false, err
	}
	header := line{raw: "# ocgo env file — created by `ocgo env init`"}
	return true, s.save([]line{header})
}

// save renders and atomically replaces the file: temp file in the same directory, fsync,
// rename. The previous content is copied to a timestamped backup first.
func (s *Store) save(lines []line) error {
	if err := os.MkdirAll(filepath.Dir(s.Path), 0o700); err != nil {
		return err
	}
	if err := s.backup(); err != nil {
		return err
	}
	data := render(lines)
	dir := filepath.Dir(s.Path)
	tmp, err := os.CreateTemp(dir, ".ocgo-env-*")
	if err != nil {
		return err
	}
	tmpPath := tmp.Name()
	defer os.Remove(tmpPath) // no-op after a successful rename
	if err := tmp.Chmod(0o600); err != nil {
		tmp.Close()
		return err
	}
	if _, err := tmp.Write(data); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Sync(); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	return os.Rename(tmpPath, s.Path)
}

// backup copies the current file to <path>.<UTC timestamp>.bak when it exists.
func (s *Store) backup() error {
	data, err := os.ReadFile(s.Path)
	if err != nil {
		if os.IsNotExist(err) {
			return nil
		}
		return err
	}
	stamp := time.Now().UTC().Format("20060102T150405Z")
	dest := fmt.Sprintf("%s.%s.bak", s.Path, stamp)
	if err := os.WriteFile(dest, data, 0o600); err != nil {
		return err
	}
	return os.Chmod(dest, 0o600)
}

// render joins lines with a single trailing newline.
func render(lines []line) []byte {
	if len(lines) == 0 {
		return nil
	}
	var b strings.Builder
	for _, l := range lines {
		b.WriteString(l.raw)
		b.WriteByte('\n')
	}
	return []byte(b.String())
}

// Mask renders a value as `****` plus its last four characters; short values are all stars.
func Mask(value string) string {
	r := []rune(value)
	if len(r) == 0 {
		return "(empty)"
	}
	if len(r) <= 4 {
		return strings.Repeat("*", len(r))
	}
	return "****" + string(r[len(r)-4:])
}

// ParsePasted accepts a pasted `KEY=value` line (with or without `export ` and quotes) and
// returns the normalised name and value.
func ParsePasted(input string) (name, value string, err error) {
	name, value, ok := parseAssignment(input)
	if !ok {
		if strings.TrimSpace(input) == "" {
			return "", "", ErrMissingName
		}
		return "", "", fmt.Errorf("%w: %q", ErrMissingName, strings.TrimSpace(input))
	}
	return name, value, nil
}
