package main

import (
	"bufio"
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"

	"ocgo/internal/adapters/envfile"
	"ocgo/internal/adapters/keygate"
	"ocgo/internal/adapters/keyinput"
	"ocgo/internal/domain"
)

func usageEnv() {
	fmt.Print(`ocgo env — create, read, update and delete the API keys in the env file

  ocgo env init    [--env PATH]
  ocgo env ls      [--env PATH] [--json]
  ocgo env get     <NAME> [--env PATH]
  ocgo env add     [NAME] [--env PATH] [--value V | --paste | <stdin>] [--mode in-place|rewrite]
  ocgo env update  [NAME] [--env PATH] [--value V | --paste | <stdin>] [--mode in-place|rewrite]
  ocgo env rm      <NAME> [--env PATH]

  ls      every key with its derived label and a masked value; never prints a secret
  get     reveal one value; gated by an interactive terminal plus sudo --validate
  add     create a key that must not exist yet
  update  replace a key that must exist
  rm      delete a key

Value sources for add/update, in order: --value V, the OCGO_KEY_VALUE environment variable,
stdin (piped, or a pasted KEY=value line with --paste), then an interactive no-echo prompt.
A pasted line is normalised with the surrounding quotes and any "export " removed.

Every write is atomic (temp file + rename), leaves the file mode 600, and copies the previous
content to <env>.<UTC timestamp>.bak first.
`)
}

func runEnv(args []string) error {
	if len(args) == 0 {
		usageEnv()
		return nil
	}
	switch args[0] {
	case "init":
		return envInit(args[1:])
	case "ls", "list":
		return envList(args[1:])
	case "get":
		return envGet(args[1:])
	case "add":
		return envWrite(args[1:], true)
	case "update", "set":
		return envWrite(args[1:], false)
	case "rm", "remove", "delete":
		return envRemove(args[1:])
	case "help", "--help", "-h":
		usageEnv()
		return nil
	default:
		usageEnv()
		return fmt.Errorf("unknown env subcommand %q", args[0])
	}
}

func envInit(args []string) error {
	fs := envFlagSet("init")
	if err := parseAnywhere(fs, args); err != nil {
		return err
	}
	env := flagString(fs, "env")
	if err := checkEnvTarget(args, env); err != nil {
		return err
	}
	created, err := envfile.NewStore(env).Init()
	if err != nil {
		return err
	}
	if created {
		fmt.Printf("created %s (mode 600)\n", env)
	} else {
		fmt.Printf("exists  %s (mode 600)\n", env)
	}
	return nil
}

func envList(args []string) error {
	fs := envFlagSet("ls")
	if err := parseAnywhere(fs, args); err != nil {
		return err
	}
	env := flagString(fs, "env")
	asJSON := flagBool(fs, "json")
	if err := checkEnvTarget(args, env); err != nil {
		return err
	}
	entries, err := envfile.NewStore(env).List()
	if err != nil {
		return err
	}

	type row struct {
		Key    string `json:"key"`
		Masked string `json:"masked"`
		Type   string `json:"type"`
		Name   string `json:"name"`
		What   string `json:"what"`
	}
	rows := make([]row, 0, len(entries))
	for _, e := range entries {
		label := domain.DeriveLabel(e.Name)
		rows = append(rows, row{
			Key:    e.Name,
			Masked: envfile.Mask(e.Value),
			Type:   label.Type,
			Name:   label.Name,
			What:   label.What,
		})
	}
	if asJSON {
		return renderJSON(os.Stdout, rows)
	}
	if len(rows) == 0 {
		fmt.Printf("no keys in %s\n", env)
		return nil
	}

	keyW, maskW, typeW, nameW := len("KEY"), len("MASKED"), len("TYPE"), len("NAME")
	for _, r := range rows {
		keyW = max(keyW, len(r.Key))
		maskW = max(maskW, len(r.Masked))
		typeW = max(typeW, len(r.Type))
		nameW = max(nameW, len(r.Name))
	}
	fmt.Printf("%-*s  %-*s  %-*s  %-*s  %s\n", keyW, "KEY", maskW, "MASKED", typeW, "TYPE", nameW, "NAME", "WHAT")
	for _, r := range rows {
		fmt.Printf("%-*s  %-*s  %-*s  %-*s  %s\n", keyW, r.Key, maskW, r.Masked, typeW, r.Type, nameW, r.Name, r.What)
	}
	return nil
}

func envGet(args []string) error {
	fs := envFlagSet("get")
	if err := parseAnywhere(fs, args); err != nil {
		return err
	}
	env := flagString(fs, "env")
	if err := checkEnvTarget(args, env); err != nil {
		return err
	}
	name := strings.TrimSpace(fs.Arg(0))
	if name == "" {
		return fmt.Errorf("usage: ocgo env get <NAME>")
	}
	// Fail closed: no terminal, no sudo, or a failed sudo all refuse before the value is read.
	if err := keygate.Default().Require(); err != nil {
		return err
	}
	value, ok, err := envfile.NewStore(env).Get(name)
	if err != nil {
		return err
	}
	if !ok {
		return fmt.Errorf("no such key %q in %s", name, env)
	}
	// The value goes straight to stdout. It is never logged, never written to a temp file,
	// and the command line the shell records contains only the key NAME.
	fmt.Println(value)
	return nil
}

func envWrite(args []string, create bool) error {
	verb := "update"
	if create {
		verb = "add"
	}
	fs := envFlagSet(verb)
	if err := parseAnywhere(fs, args); err != nil {
		return err
	}
	env := flagString(fs, "env")
	if err := checkEnvTarget(args, env); err != nil {
		return err
	}
	modeValue, err := parseMode(flagString(fs, "mode"))
	if err != nil {
		return err
	}

	in := keyinput.Input{
		Name:       strings.TrimSpace(fs.Arg(0)),
		Value:      flagString(fs, "value"),
		EnvValue:   os.Getenv("OCGO_KEY_VALUE"),
		Stdin:      os.Stdin,
		StdinIsTTY: keygate.StdinIsTerminal(),
		Paste:      flagBool(fs, "paste"),
		Prompt:     hiddenPrompt,
	}
	name, secret, err := keyinput.Resolve(in)
	if err != nil {
		return err
	}
	if strings.ContainsAny(secret, "\r\n") {
		return envfile.ErrValueNewline
	}

	store := envfile.NewStore(env)
	entries, err := store.List()
	if err != nil {
		return err
	}
	exists := false
	for _, e := range entries {
		if e.Name == name {
			exists = true
			break
		}
	}
	if create && exists {
		return fmt.Errorf("%s already exists; use: ocgo env update %s", name, name)
	}
	if !create && !exists {
		return fmt.Errorf("%s does not exist; use: ocgo env add %s", name, name)
	}
	backup, err := store.Set(name, secret, modeValue)
	if err != nil {
		return err
	}

	label := domain.DeriveLabel(name)
	fmt.Printf("%sd %s  (Type: %s  Name: %s  What: %s  Value: %s)\n",
		verb, name, label.Type, label.Name, label.What, envfile.Mask(secret))
	printBackup(backup)
	return nil
}

// parseAnywhere parses flags regardless of where they appear. Go's stdlib parser stops at the
// first non-flag argument, so `ocgo env add KEY --env P` silently dropped --env and wrote to
// the default file. Every env subcommand goes through this so no subcommand can regress.
func parseAnywhere(fs *flag.FlagSet, args []string) error {
	return fs.Parse(permuteFlags(fs, args))
}

// envFlagSet builds the flag set for one env subcommand. Tests build the same set, so a flag
// that exists here is a flag the tests exercise in both argument positions.
func envFlagSet(verb string) *flag.FlagSet {
	fs := flag.NewFlagSet("env "+verb, flag.ExitOnError)
	fs.String("env", defaultEnv(), "env file holding the API keys")
	switch verb {
	case "add", "update":
		fs.String("value", "", "value to store (visible in the process list; prefer stdin)")
		fs.Bool("paste", false, "read a pasted KEY=value line from stdin")
		fs.String("mode", "in-place", "in-place | rewrite")
	case "ls":
		fs.Bool("json", false, "machine-readable output")
	}
	return fs
}

func flagString(fs *flag.FlagSet, name string) string {
	if f := fs.Lookup(name); f != nil {
		return f.Value.String()
	}
	return ""
}

func flagBool(fs *flag.FlagSet, name string) bool {
	value, err := strconv.ParseBool(flagString(fs, name))
	return err == nil && value
}

// permuteFlags moves recognised flags (and the value they consume) ahead of the positionals.
func permuteFlags(fs *flag.FlagSet, args []string) []string {
	flags := make([]string, 0, len(args))
	positional := make([]string, 0, len(args))
	for i := 0; i < len(args); i++ {
		arg := args[i]
		if arg == "--" {
			positional = append(positional, args[i+1:]...)
			break
		}
		if len(arg) < 2 || arg[0] != '-' {
			positional = append(positional, arg)
			continue
		}
		name := strings.TrimLeft(arg, "-")
		if strings.Contains(name, "=") {
			flags = append(flags, arg)
			continue
		}
		if f := fs.Lookup(name); f != nil && !isBoolFlag(f) && i+1 < len(args) {
			i++
			flags = append(flags, arg, args[i])
			continue
		}
		flags = append(flags, arg)
	}
	return append(flags, positional...)
}

func isBoolFlag(f *flag.Flag) bool {
	bf, ok := f.Value.(interface{ IsBoolFlag() bool })
	return ok && bf.IsBoolFlag()
}

// checkEnvTarget fails closed when --env was passed explicitly but the path that will actually
// be written is not that file. An explicit --env is never silently ignored: on a case-insensitive
// filesystem two spellings can be the same inode, so the comparison is on canonical paths.
func checkEnvTarget(args []string, resolved string) error {
	requested, explicit := explicitEnv(args)
	if !explicit {
		return nil
	}
	same, err := sameFile(requested, resolved)
	if err != nil {
		return err
	}
	if !same {
		return fmt.Errorf("refusing to proceed: --env %q resolved to %q", requested, resolved)
	}
	return nil
}

// explicitEnv finds the --env value on the raw command line, before flag parsing has a chance to
// substitute the default.
func explicitEnv(args []string) (string, bool) {
	for i, arg := range args {
		switch {
		case arg == "--":
			return "", false
		case arg == "-env" || arg == "--env":
			if i+1 < len(args) {
				return args[i+1], true
			}
		case strings.HasPrefix(arg, "-env="):
			return strings.TrimPrefix(arg, "-env="), true
		case strings.HasPrefix(arg, "--env="):
			return strings.TrimPrefix(arg, "--env="), true
		}
	}
	return "", false
}

func sameFile(a, b string) (bool, error) {
	ca, err := canonicalPath(a)
	if err != nil {
		return false, err
	}
	cb, err := canonicalPath(b)
	if err != nil {
		return false, err
	}
	return ca == cb, nil
}

// canonicalPath makes a path absolute and resolves symlinks. A path that does not exist yet has
// its parent resolved, so a new file in a symlinked directory still compares correctly.
func canonicalPath(p string) (string, error) {
	abs, err := filepath.Abs(p)
	if err != nil {
		return "", err
	}
	if resolved, err := filepath.EvalSymlinks(abs); err == nil {
		return resolved, nil
	}
	dir := filepath.Dir(abs)
	if resolvedDir, err := filepath.EvalSymlinks(dir); err == nil {
		return filepath.Join(resolvedDir, filepath.Base(abs)), nil
	}
	return abs, nil
}

// printBackup reports the backup the store actually wrote, never a fabricated name.
func printBackup(path string) {
	if path == "" {
		fmt.Println("no previous file: nothing to back up")
		return
	}
	fmt.Printf("backup written to %s\n", path)
}

func envRemove(args []string) error {
	fs := envFlagSet("rm")
	if err := parseAnywhere(fs, args); err != nil {
		return err
	}
	env := flagString(fs, "env")
	if err := checkEnvTarget(args, env); err != nil {
		return err
	}
	name := strings.TrimSpace(fs.Arg(0))
	if name == "" {
		return fmt.Errorf("usage: ocgo env rm <NAME>")
	}
	removed, backup, err := envfile.NewStore(env).Remove(name)
	if err != nil {
		return err
	}
	if !removed {
		return fmt.Errorf("no such key %q in %s", name, env)
	}
	fmt.Printf("removed %s\n", name)
	printBackup(backup)
	return nil
}

func parseMode(value string) (envfile.WriteMode, error) {
	switch strings.ToLower(strings.TrimSpace(value)) {
	case "in-place", "inplace", "in_place", "":
		return envfile.InPlace, nil
	case "rewrite", "replace", "full":
		return envfile.Rewrite, nil
	default:
		return envfile.InPlace, fmt.Errorf("unknown --mode %q (want in-place or rewrite)", value)
	}
}

// hiddenPrompt reads a value from the terminal with echo disabled. It uses `stty` because the
// project is stdlib-only; when stty is unavailable (e.g. a Windows shell without it) the line
// is still read, with the platform's own echo behaviour.
func hiddenPrompt(name string) (string, error) {
	fmt.Fprintf(os.Stderr, "value for %s (input hidden): ", name)
	restore := hideEcho()
	defer restore()
	line, err := bufio.NewReader(os.Stdin).ReadString('\n')
	if err != nil && line == "" {
		return "", err
	}
	return strings.TrimRight(line, "\r\n"), nil
}

func hideEcho() func() {
	off := exec.Command("stty", "-echo")
	off.Stdin = os.Stdin
	if err := off.Run(); err != nil {
		return func() {}
	}
	return func() {
		on := exec.Command("stty", "echo")
		on.Stdin = os.Stdin
		_ = on.Run()
		fmt.Fprintln(os.Stderr)
	}
}

func renderJSON(w *os.File, value any) error {
	enc := json.NewEncoder(w)
	enc.SetIndent("", "  ")
	return enc.Encode(value)
}
