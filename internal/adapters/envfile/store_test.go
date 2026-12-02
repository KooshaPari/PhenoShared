package envfile_test

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"ocgo/internal/adapters/envfile"
	"ocgo/internal/adapters/keyinput"
)

func read(t *testing.T, path string) string {
	t.Helper()
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	return string(data)
}

func TestInitCreatesMode600(t *testing.T) {
	path := filepath.Join(t.TempDir(), "ocgo.env")
	created, err := envfile.NewStore(path).Init()
	if err != nil || !created {
		t.Fatalf("Init() = %v, %v", created, err)
	}
	info, err := os.Stat(path)
	if err != nil {
		t.Fatal(err)
	}
	if perm := info.Mode().Perm(); perm != 0o600 {
		t.Fatalf("mode = %o, want 600", perm)
	}
	created, err = envfile.NewStore(path).Init()
	if err != nil || created {
		t.Fatalf("second Init() = %v, %v; want existing", created, err)
	}
}

func TestSetGetListRemove(t *testing.T) {
	path := filepath.Join(t.TempDir(), "ocgo.env")
	s := envfile.NewStore(path)
	if _, err := s.Set("OC_ASU_API_KEY", "sk-aaaa1111", envfile.InPlace); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Set("MINIMAX_API_KEY", "mm-bbbb2222", envfile.InPlace); err != nil {
		t.Fatal(err)
	}
	value, ok, err := s.Get("OC_ASU_API_KEY")
	if err != nil || !ok || value != "sk-aaaa1111" {
		t.Fatalf("Get = %q, %v, %v", value, ok, err)
	}
	entries, err := s.List()
	if err != nil || len(entries) != 2 {
		t.Fatalf("List = %v, %v", entries, err)
	}
	removed, _, err := s.Remove("OC_ASU_API_KEY")
	if err != nil || !removed {
		t.Fatalf("Remove = %v, %v", removed, err)
	}
	if _, ok, _ := s.Get("OC_ASU_API_KEY"); ok {
		t.Fatal("key still present after Remove")
	}
	removed, _, err = s.Remove("OC_ASU_API_KEY")
	if err != nil || removed {
		t.Fatalf("second Remove = %v, %v; want false", removed, err)
	}
}

// Canonical files must end up byte-identical whether the write used the in-place path or the
// full-rewrite path: requirement 3's "same observable end state".
func TestInPlaceAndRewriteProduceIdenticalBytes(t *testing.T) {
	dir := t.TempDir()
	inPlace := filepath.Join(dir, "in-place.env")
	rewrite := filepath.Join(dir, "rewrite.env")
	const seed = "# header\nOC_KEEP_API_KEY=keep-vvvv\nOC_ROTATE_API_KEY=old-1111\nMINIMAX_API_KEY=mm-2222\n"
	for _, p := range []string{inPlace, rewrite} {
		if err := os.WriteFile(p, []byte(seed), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := envfile.NewStore(inPlace).Set("OC_ROTATE_API_KEY", "new-3333", envfile.InPlace); err != nil {
		t.Fatal(err)
	}
	if _, err := envfile.NewStore(rewrite).Set("OC_ROTATE_API_KEY", "new-3333", envfile.Rewrite); err != nil {
		t.Fatal(err)
	}
	if a, b := read(t, inPlace), read(t, rewrite); a != b {
		t.Fatalf("in-place and rewrite differ:\n--- in-place ---\n%s\n--- rewrite ---\n%s", a, b)
	}
	want := "# header\nOC_KEEP_API_KEY=keep-vvvv\nOC_ROTATE_API_KEY=new-3333\nMINIMAX_API_KEY=mm-2222\n"
	if got := read(t, inPlace); got != want {
		t.Fatalf("content = %q, want %q", got, want)
	}
}

func TestRewriteNormalisesDriftedLines(t *testing.T) {
	path := filepath.Join(t.TempDir(), "drift.env")
	seed := "export OC_A_API_KEY=\"quote-a\"\nOC_A_API_KEY=dupe-a\nexport OC_B_API_KEY='quote-b'\n"
	if err := os.WriteFile(path, []byte(seed), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := envfile.NewStore(path).Set("OC_B_API_KEY", "fresh-b", envfile.Rewrite); err != nil {
		t.Fatal(err)
	}
	want := "OC_A_API_KEY=dupe-a\nOC_B_API_KEY=fresh-b\n"
	if got := read(t, path); got != want {
		t.Fatalf("rewrite content = %q, want %q", got, want)
	}
}

func TestSetIsAtomicAndBacksUp(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "ocgo.env")
	if err := os.WriteFile(path, []byte("OC_X_API_KEY=one\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := envfile.NewStore(path).Set("OC_X_API_KEY", "two", envfile.InPlace); err != nil {
		t.Fatal(err)
	}
	backups, err := filepath.Glob(path + ".*.bak")
	if err != nil {
		t.Fatal(err)
	}
	if len(backups) == 0 {
		t.Fatal("no timestamped backup written")
	}
	if got := read(t, backups[0]); got != "OC_X_API_KEY=one\n" {
		t.Fatalf("backup = %q, want previous content", got)
	}
	if info, _ := os.Stat(path); info.Mode().Perm() != 0o600 {
		t.Fatalf("mode after set = %o, want 600", info.Mode().Perm())
	}
	// No stray temp files left behind.
	leftovers, _ := filepath.Glob(filepath.Join(dir, ".ocgo-env-*"))
	if len(leftovers) != 0 {
		t.Fatalf("temp files left behind: %v", leftovers)
	}
}

// Requirement 4(b): every entry mode must land the same (name, value) and therefore the same
// bytes in the file.
func TestEntryModesProduceIdenticalFileContent(t *testing.T) {
	const name = "OC_ICLOUD_API_KEY"
	const value = "sk-secret-9999"
	modes := []struct {
		label string
		in    keyinput.Input
	}{
		{"value flag", keyinput.Input{Name: name, Value: value}},
		{"env var", keyinput.Input{Name: name, EnvValue: value}},
		{"stdin bare", keyinput.Input{Name: name, Stdin: strings.NewReader(value + "\n"), StdinIsTTY: false}},
		{"stdin pasted", keyinput.Input{Stdin: strings.NewReader("export " + name + `="` + value + `"` + "\n"), StdinIsTTY: false, Paste: true}},
		{"interactive prompt", keyinput.Input{Name: name, StdinIsTTY: true, Prompt: func(string) (string, error) { return value, nil }}},
	}

	dir := t.TempDir()
	contents := map[string]string{}
	for _, mode := range modes {
		name, got, err := keyinput.Resolve(mode.in)
		if err != nil {
			t.Fatalf("%s: Resolve: %v", mode.label, err)
		}
		if name != "OC_ICLOUD_API_KEY" || got != value {
			t.Fatalf("%s: Resolve = %q, %q", mode.label, name, got)
		}
		path := filepath.Join(dir, strings.ReplaceAll(mode.label, " ", "-")+".env")
		if err := os.WriteFile(path, []byte("# seed\n"), 0o600); err != nil {
			t.Fatal(err)
		}
		if _, err := envfile.NewStore(path).Set(name, got, envfile.InPlace); err != nil {
			t.Fatalf("%s: Set: %v", mode.label, err)
		}
		contents[mode.label] = read(t, path)
	}
	want := "# seed\nOC_ICLOUD_API_KEY=sk-secret-9999\n"
	for label, got := range contents {
		if got != want {
			t.Fatalf("%s produced %q, want %q", label, got, want)
		}
	}
}

func TestMask(t *testing.T) {
	tests := map[string]string{
		"":                "(empty)",
		"ab":              "**",
		"abcd":            "****",
		"sk-1234567890ab": "****90ab",
		"12345":           "****2345",
	}
	for in, want := range tests {
		if got := envfile.Mask(in); got != want {
			t.Errorf("Mask(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestParsePasted(t *testing.T) {
	name, value, err := envfile.ParsePasted(`export OC_FOO_API_KEY="abc123"`)
	if err != nil || name != "OC_FOO_API_KEY" || value != "abc123" {
		t.Fatalf("ParsePasted = %q, %q, %v", name, value, err)
	}
	if _, _, err := envfile.ParsePasted("not a pair"); err == nil {
		t.Fatal("ParsePasted accepted garbage")
	}
}

// TestBackupsInTheSameSecondDoNotOverwrite pins the fixed defect where two writes inside one
// second produced the same backup name, so the second destroyed the first backup's content.
func TestBackupsInTheSameSecondDoNotOverwrite(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "target.env")
	if err := os.WriteFile(path, []byte("OC_A_API_KEY=v0\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	store := envfile.NewStore(path)
	first, err := store.Set("OC_A_API_KEY", "v1", envfile.InPlace)
	if err != nil || first == "" {
		t.Fatalf("first backup = %q, %v", first, err)
	}
	second, err := store.Set("OC_A_API_KEY", "v2", envfile.InPlace)
	if err != nil || second == "" {
		t.Fatalf("second backup = %q, %v", second, err)
	}
	if first == second {
		t.Fatalf("both writes chose the same backup path %q", first)
	}
	if got := read(t, first); got != "OC_A_API_KEY=v0\n" {
		t.Fatalf("first backup content = %q, want the original", got)
	}
	if got := read(t, second); got != "OC_A_API_KEY=v1\n" {
		t.Fatalf("second backup content = %q, want the pre-second-write state", got)
	}
}
