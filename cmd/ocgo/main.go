// Command ocgo is the single entry point for the whole toolbox: usage, burn, capacity.
package main

import (
	"context"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"ocgo/internal/adapters/api"
	"ocgo/internal/adapters/envfile"
	"ocgo/internal/adapters/proxy"
	"ocgo/internal/adapters/render"
	"ocgo/internal/adapters/sessions"
	"ocgo/internal/app"
	"ocgo/internal/domain"
	"ocgo/internal/ports"
)

const version = "0.1.0"

func main() {
	if len(os.Args) < 2 {
		usage()
		os.Exit(2)
	}
	var err error
	switch os.Args[1] {
	case "usage":
		err = runUsage(os.Args[2:])
	case "burn":
		err = runBurn(os.Args[2:])
	case "capacity":
		err = runCapacity(os.Args[2:])
	case "serve":
		err = runServe(os.Args[2:])
	case "console":
		err = runConsole(os.Args[2:])
	case "watch":
		err = runWatch(os.Args[2:])
	case "env":
		err = runEnv(os.Args[2:])
	case "version", "--version", "-v":
		fmt.Printf("ocgo %s\n", version)
	case "help", "--help", "-h":
		usage()
	default:
		fmt.Fprintf(os.Stderr, "ocgo: unknown command %q\n\n", os.Args[1])
		usage()
		os.Exit(2)
	}
	if err != nil {
		fmt.Fprintf(os.Stderr, "ocgo: %v\n", err)
		os.Exit(1)
	}
}

func usage() {
	fmt.Print(`ocgo — plan usage, projections and capacity for OpenCode Go + MiniMax

  ocgo usage    [--env PATH] [--provider all|ocgo|minimax|claude] [--json] [--no-bar]
  ocgo burn     [--env PATH] [--provider ...] [--hours 720] [--cells 56] [--canonical] [--json]
  ocgo capacity [--env PATH] [--provider ...] [--sessions DIR ...] [--json]
  ocgo serve    [--env PATH] [--addr 127.0.0.1:8791] [--default-family ocgo]
                [--priority ocgo,minimax,claude,luna] [--claude] [--luna]
  ocgo console  [--env PATH] [--addr 127.0.0.1:8792] [--proxy] [--open]
                [--token TOKEN] [--token-file PATH]
  ocgo watch    [--env PATH] [--interval 30s] [--once] [--no-clear]
  ocgo env      init | ls | get <NAME> | add [NAME] | update [NAME] | rm <NAME>

  usage     current windows per key (5h / Weekly / Monthly)
  burn      projected drain in plans + forward blackout windows
  capacity  measured demand (requests, tokens, req/h/chat, chats/h, concurrency) and the
            requests each remaining window can still serve
  serve     OpenAI-compatible key pool: rotation, cooldowns, stream self-heal, Luna fallback
  console   local control surface: one embedded page plus an authenticated JSON API on
            127.0.0.1; --proxy mounts the pool on the same listener
  watch     small console view that repaints in place
  env       create, read (gated), update and delete the API keys in the env file;
            list shows derived labels and masked values only

Keys come from OC_*_API_KEY / MINIMAX_*_API_KEY in the env file. Demand is measured from the
jcode and kcode session stores (timestamps and token counts only).
`)
}

func defaultEnv() string {
	home, err := os.UserHomeDir()
	if err != nil {
		return "Ocgo.env"
	}
	return filepath.Join(home, "Ocgo.env")
}

func defaultSessionDirs() []string {
	home, err := os.UserHomeDir()
	if err != nil {
		return nil
	}
	return []string{
		filepath.Join(home, ".jcode", "sessions"),
		filepath.Join(home, ".kcode", "sessions"),
	}
}

func buildApp(envPath string, sessionDirs []string) *app.App {
	return app.New(
		envfile.New(envPath),
		map[string]ports.UsageSource{
			"ocgo":    api.NewOpenCode(),
			"minimax": api.NewMiniMax(),
			"claude":  proxy.NewClaudeUsage(defaultClaudeAuth()),
		},
		sessions.New(sessionDirs...),
	)
}

func runUsage(args []string) error {
	fs := flag.NewFlagSet("usage", flag.ExitOnError)
	env := fs.String("env", defaultEnv(), "env file holding the API keys")
	provider := fs.String("provider", "all", "all | ocgo | minimax")
	asJSON := fs.Bool("json", false, "machine-readable output")
	noBar := fs.Bool("no-bar", false, "omit the percentage bar")
	if err := fs.Parse(args); err != nil {
		return err
	}

	ctx := context.Background()
	keys, err := buildApp(*env, nil).Usage(ctx, *provider)
	if err != nil {
		return err
	}
	if *asJSON {
		return render.JSON(os.Stdout, keys)
	}
	render.Usage(os.Stdout, keys, time.Now().UTC(), !*noBar)
	return nil
}

func runBurn(args []string) error {
	fs := flag.NewFlagSet("burn", flag.ExitOnError)
	env := fs.String("env", defaultEnv(), "env file holding the API keys")
	provider := fs.String("provider", "all", "all | ocgo | minimax")
	hours := fs.Int("hours", 720, "projection horizon in hours")
	cells := fs.Int("cells", 56, "timeline cells")
	canonical := fs.Bool("canonical", false, "start each cycle at its boundary with zero usage")
	canonicalWindow := fs.String("canonical-window", "all", "all | monthly | weekly — which cycles the canonical clock applies to")
	asJSON := fs.Bool("json", false, "machine-readable output")
	detail := fs.Bool("detail", false, "per-request token mix, concurrency, and calendar projections")
	if err := fs.Parse(args); err != nil {
		return err
	}

	kinds := map[domain.WindowKind]bool{}
	if *canonical {
		switch *canonicalWindow {
		case "monthly":
			kinds[domain.Monthly] = true
		case "weekly":
			kinds[domain.Weekly] = true
		default:
			kinds[domain.Monthly] = true
			kinds[domain.Weekly] = true
		}
	}

	ctx := context.Background()
	reports, err := buildApp(*env, nil).Burn(ctx, app.BurnOptions{
		Provider:       *provider,
		Horizon:        time.Duration(*hours) * time.Hour,
		Step:           time.Hour,
		Canonical:      *canonical,
		CanonicalKinds: kinds,
	})
	if err != nil {
		return err
	}
	if *asJSON {
		return render.JSON(os.Stdout, reports)
	}
	render.Burn(os.Stdout, reports, time.Now().UTC(), *hours, *cells)
	if *detail {
		instance := buildApp(*env, defaultSessionDirs())
		stats, _, err := instance.Demand.Stats(ctx, domain.MonthStart(time.Now().UTC()))
		if err != nil {
			return err
		}
		rows, err := instance.MeasureCapacity(ctx, *provider)
		if err != nil {
			return err
		}
		fmt.Println()
		render.Capacity(os.Stdout, stats, rows, true)
	}
	if *canonical {
		fmt.Printf("\ncanonical clock: each cycle starts at its boundary with zero usage; resets are injections (%s)\n", *canonicalWindow)
	}
	return nil
}

func runCapacity(args []string) error {
	fs := flag.NewFlagSet("capacity", flag.ExitOnError)
	env := fs.String("env", defaultEnv(), "env file holding the API keys")
	provider := fs.String("provider", "all", "all | ocgo | minimax")
	asJSON := fs.Bool("json", false, "machine-readable output")
	detail := fs.Bool("detail", false, "per-request token mix, concurrency, and 5h/weekly/monthly calendar projections")
	var dirs stringSlice
	fs.Var(&dirs, "sessions", "session store directory (repeatable)")
	if err := fs.Parse(args); err != nil {
		return err
	}
	sessionDirs := dirs
	if len(sessionDirs) == 0 {
		sessionDirs = defaultSessionDirs()
	}

	ctx := context.Background()
	instance := buildApp(*env, sessionDirs)
	now := time.Now().UTC()
	stats, spans, err := instance.Demand.Stats(ctx, domain.MonthStart(now))
	if err != nil {
		return err
	}
	rows, err := instance.MeasureCapacity(ctx, *provider)
	if err != nil {
		return err
	}
	if *asJSON {
		return render.JSON(os.Stdout, map[string]any{
			"measured": stats, "capacity": rows, "chats": spans,
		})
	}
	render.Capacity(os.Stdout, stats, rows, *detail)
	return nil
}

// stringSlice is a repeatable string flag.
type stringSlice []string

func (s *stringSlice) String() string { return fmt.Sprint([]string(*s)) }

func (s *stringSlice) Set(value string) error {
	*s = append(*s, value)
	return nil
}

// splitList parses a comma-separated flag into trimmed, de-duplicated values.
func splitList(value string) []string { return domain.SplitList(value) }
