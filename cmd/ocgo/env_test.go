package main

import (
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"ocgo/internal/adapters/envfile"
)

// captureStdout runs f with os.Stdout redirected and returns everything it printed.
func captureStdout(t *testing.T, f func() error) (string, error) {
	t.Helper()
	r, w, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}
	old := os.Stdout
	os.Stdout = w
	runErr := f()
	os.Stdout = old
	if err := w.Close(); err != nil {
		t.Fatal(err)
	}
	out, err := io.ReadAll(r)
	if err != nil {
		t.Fatal(err)
	}
	r.Close()
	return string(out), runErr
}

// isolatedHome points $HOME at a scratch dir so the DEFAULT env path is never the operator's
// real ~/Ocgo.env. Every test that runs a subcommand uses this.
func isolatedHome(t *testing.T) (home, defaultPath string) {
	t.Helper()
	home = t.TempDir()
	t.Setenv("HOME", home)
	t.Setenv("OCGO_KEY_VALUE", "")
	return home, filepath.Join(home, "Ocgo.env")
}

func requireAbsent(t *testing.T, path string) {
	t.Helper()
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Fatalf("default env file %s was written (err=%v); --env was ignored", path, err)
	}
}

// TestEnvWritesHonourEnvFlagInAnyPosition is the regression for the flag-order bug: stdlib flag
// stops at the first positional, so `add KEY --env PATH` silently wrote to the default file.
// Every writing subcommand is exercised with the flag BEFORE and AFTER its positional.
func TestEnvWritesHonourEnvFlagInAnyPosition(t *testing.T) {
	type envCase struct {
		name  string
		seed  string
		args  func(path string, flagLast bool) []string
		check func(t *testing.T, body, out string)
	}
	cases := []envCase{
		{
			name: "add",
			args: func(p string, last bool) []string {
				if last {
					return []string{"add", "OC_ICLOUD_API_KEY", "--env", p, "--value", "cccc3333"}
				}
				return []string{"add", "--env", p, "--value", "cccc3333", "OC_ICLOUD_API_KEY"}
			},
			check: func(t *testing.T, body, out string) {
				if !strings.Contains(body, "OC_ICLOUD_API_KEY=cccc3333") {
					t.Fatalf("add did not write the key: %q", body)
				}
			},
		},
		{
			name: "update",
			seed: "OC_ICLOUD_API_KEY=old-1111\n",
			args: func(p string, last bool) []string {
				if last {
					return []string{"update", "OC_ICLOUD_API_KEY", "--value", "new-2222", "--env", p, "--mode", "rewrite"}
				}
				return []string{"update", "--env", p, "--mode", "rewrite", "--value", "new-2222", "OC_ICLOUD_API_KEY"}
			},
			check: func(t *testing.T, body, out string) {
				if !strings.Contains(body, "OC_ICLOUD_API_KEY=new-2222") || strings.Contains(body, "old-1111") {
					t.Fatalf("update did not replace the key: %q", body)
				}
			},
		},
		{
			name: "rm",
			seed: "OC_KEEP_API_KEY=keep\nOC_ICLOUD_API_KEY=gone\n",
			args: func(p string, last bool) []string {
				if last {
					return []string{"rm", "OC_ICLOUD_API_KEY", "--env", p}
				}
				return []string{"rm", "--env", p, "OC_ICLOUD_API_KEY"}
			},
			check: func(t *testing.T, body, out string) {
				if strings.Contains(body, "OC_ICLOUD_API_KEY") || !strings.Contains(body, "OC_KEEP_API_KEY=keep") {
					t.Fatalf("rm touched the wrong lines: %q", body)
				}
			},
		},
		{
			name: "ls",
			seed: "OC_ICLOUD_API_KEY=aaaa3333\n",
			args: func(p string, last bool) []string {
				if last {
					return []string{"ls", "--env", p, "--json"}
				}
				return []string{"ls", "--json", "--env", p}
			},
			check: func(t *testing.T, body, out string) {
				if !strings.Contains(out, "OC_ICLOUD_API_KEY") {
					t.Fatalf("ls did not read the --env file: %q", out)
				}
				if strings.Contains(out, "aaaa3333") {
					t.Fatalf("ls leaked a secret value: %q", out)
				}
				if body != "OC_ICLOUD_API_KEY=aaaa3333\n" {
					t.Fatalf("ls modified the file: %q", body)
				}
			},
		},
	}

	for _, tc := range cases {
		for _, last := range []bool{false, true} {
			name := tc.name + "/flag-first"
			if last {
				name = tc.name + "/flag-last"
			}
			t.Run(name, func(t *testing.T) {
				_, defaultPath := isolatedHome(t)
				path := filepath.Join(t.TempDir(), "target.env")
				if tc.seed != "" {
					if err := os.WriteFile(path, []byte(tc.seed), 0o600); err != nil {
						t.Fatal(err)
					}
				}
				out, err := captureStdout(t, func() error { return runEnv(tc.args(path, last)) })
				if err != nil {
					t.Fatalf("runEnv = %v", err)
				}
				body, err := os.ReadFile(path)
				if err != nil {
					t.Fatalf("target %s was not written: %v", path, err)
				}
				tc.check(t, string(body), out)
				requireAbsent(t, defaultPath)
			})
		}
	}
}

func TestEnvInitHonoursEnvFlag(t *testing.T) {
	_, defaultPath := isolatedHome(t)
	path := filepath.Join(t.TempDir(), "fresh.env")
	if _, err := captureStdout(t, func() error { return runEnv([]string{"init", "--env", path}) }); err != nil {
		t.Fatalf("init = %v", err)
	}
	info, err := os.Stat(path)
	if err != nil {
		t.Fatalf("--env target was not created: %v", err)
	}
	if perm := info.Mode().Perm(); perm != 0o600 {
		t.Fatalf("mode = %o, want 600", perm)
	}
	requireAbsent(t, defaultPath)
}

// TestEnvGetParsesEnvFlagAfterPositional covers the gated subcommand: the gate refuses in a test
// process (no TTY, no sudo), but the flag must still resolve before the gate so a real caller
// reaches the right file. We assert the parse, not the reveal.
func TestEnvGetParsesEnvFlagAfterPositional(t *testing.T) {
	args := []string{"OC_ICLOUD_API_KEY", "--env", "/scratch/t.env"}
	fs := envFlagSet("get")
	if err := parseAnywhere(fs, args); err != nil {
		t.Fatal(err)
	}
	if got := fs.Lookup("env").Value.String(); got != "/scratch/t.env" {
		t.Fatalf("env = %q, want /scratch/t.env", got)
	}
	if got := strings.TrimSpace(fs.Arg(0)); got != "OC_ICLOUD_API_KEY" {
		t.Fatalf("positional = %q, want OC_ICLOUD_API_KEY", got)
	}
}

// TestParseAnywhereKeepsEveryFlag makes the permutation itself explicit for each spelling.
func TestParseAnywhereKeepsEveryFlag(t *testing.T) {
	cases := []struct {
		name string
		args []string
		want string
	}{
		{"flag first", []string{"--env", "/a", "KEY"}, "/a"},
		{"flag last", []string{"KEY", "--env", "/a"}, "/a"},
		{"equals form", []string{"KEY", "--env=/a"}, "/a"},
		{"single dash", []string{"KEY", "-env", "/a"}, "/a"},
		{"flag between positionals", []string{"KEY", "--env", "/a", "OTHER"}, "/a"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			fs := envFlagSet("add")
			if err := parseAnywhere(fs, tc.args); err != nil {
				t.Fatal(err)
			}
			if got := fs.Lookup("env").Value.String(); got != tc.want {
				t.Fatalf("env = %q, want %q", got, tc.want)
			}
			if got := strings.TrimSpace(fs.Arg(0)); got != "KEY" {
				t.Fatalf("first positional = %q, want KEY", got)
			}
		})
	}
}

// TestCheckEnvTargetFailsClosed proves an explicit --env can never be silently replaced by the
// default: a mismatch is an error, and two spellings of the same path are not a mismatch.
func TestCheckEnvTargetFailsClosed(t *testing.T) {
	dir := t.TempDir()
	match := filepath.Join(dir, "same.env")
	cases := []struct {
		name    string
		args    []string
		resolve string
		wantErr bool
	}{
		{"explicit and equal", []string{"--env", match}, match, false},
		{"explicit trailing", []string{"KEY", "--env", match}, match, false},
		{"explicit relative vs absolute", []string{"--env", "same.env"}, match, false},
		{"explicit mismatch", []string{"KEY", "--env", "/elsewhere/other.env"}, match, true},
		{"no flag", []string{"KEY"}, match, false},
	}
	// A relative path in the table resolves against the working directory, so run inside dir.
	old, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Chdir(dir); err != nil {
		t.Fatal(err)
	}
	defer os.Chdir(old)

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			err := checkEnvTarget(tc.args, tc.resolve)
			if (err != nil) != tc.wantErr {
				t.Fatalf("checkEnvTarget(%v, %q) = %v, want error %v", tc.args, tc.resolve, err, tc.wantErr)
			}
		})
	}
}

// TestBackupMessageNamesTheRealFile requires the printed backup path to exist on disk with the
// pre-write content, instead of a literal "<UTC timestamp>" placeholder.
func TestBackupMessageNamesTheRealFile(t *testing.T) {
	_, defaultPath := isolatedHome(t)
	path := filepath.Join(t.TempDir(), "target.env")
	original := "OC_ICLOUD_API_KEY=old-1111\n"
	if err := os.WriteFile(path, []byte(original), 0o600); err != nil {
		t.Fatal(err)
	}

	out, err := captureStdout(t, func() error {
		return runEnv([]string{"update", "OC_ICLOUD_API_KEY", "--value", "new-2222", "--env", path})
	})
	if err != nil {
		t.Fatalf("update = %v", err)
	}
	var backup string
	for _, line := range strings.Split(out, "\n") {
		if rest, ok := strings.CutPrefix(line, "backup written to "); ok {
			backup = strings.TrimSpace(rest)
		}
	}
	if backup == "" {
		t.Fatalf("no backup path printed; output: %q", out)
	}
	if strings.Contains(backup, "<UTC timestamp>") {
		t.Fatalf("backup message is a placeholder: %q", backup)
	}
	if !strings.HasSuffix(backup, ".bak") {
		t.Fatalf("backup path %q does not look like a backup", backup)
	}
	body, err := os.ReadFile(backup)
	if err != nil {
		t.Fatalf("printed backup %q does not exist: %v", backup, err)
	}
	if string(body) != original {
		t.Fatalf("backup content = %q, want %q", body, original)
	}
	if _, err := captureStdout(t, func() error { return runEnv([]string{"rm", "OC_ICLOUD_API_KEY", "--env", path}) }); err != nil {
		t.Fatalf("rm = %v", err)
	}
	requireAbsent(t, defaultPath)
}

// TestStoreReportsBackupPath pins the store-side contract the message depends on.
func TestStoreReportsBackupPath(t *testing.T) {
	path := filepath.Join(t.TempDir(), "target.env")
	store := envfile.NewStore(path)
	if backup, err := store.Set("OC_A_API_KEY", "v1", envfile.InPlace); err != nil || backup != "" {
		t.Fatalf("first Set backup = %q, %v; want empty (no previous file)", backup, err)
	}
	backup, err := store.Set("OC_A_API_KEY", "v2", envfile.InPlace)
	if err != nil || backup == "" {
		t.Fatalf("second Set backup = %q, %v; want a real path", backup, err)
	}
	if _, err := os.Stat(backup); err != nil {
		t.Fatalf("reported backup missing: %v", err)
	}
	if _, _, err := store.Remove("OC_NOPE_API_KEY"); err != nil {
		t.Fatalf("Remove miss = %v", err)
	}
}
