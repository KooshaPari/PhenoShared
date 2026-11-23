// Command ocgo-tray is the cross-platform system-tray companion to the ocgo CLI.
//
// Build notes: fyne.io/systray is pure Go on Windows and Linux (D-Bus StatusNotifier), but
// needs cgo on macOS for AppKit, so the macOS binary must be built on the Mac itself.
package main

import (
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"ocgo/internal/adapters/api"
	"ocgo/internal/adapters/console"
	"ocgo/internal/adapters/envfile"
	"ocgo/internal/adapters/tray"
	"ocgo/internal/app"
	"ocgo/internal/ports"
)

func main() {
	env := flag.String("env", defaultEnv(), "env file holding the API keys")
	refresh := flag.Duration("refresh", 30*time.Second, "how often to repaint the menu")
	consoleView := flag.String("console", "", "executable for the console view (default: this binary, watch)")
	consoleURL := flag.String("console-url", "http://127.0.0.1:8792", "running console to open in the browser")
	tokenPath := flag.String("token-file", console.DefaultTokenPath(), "0600 token used to mint a browser session")
	flag.Parse()

	consoleProgram, consoleArgs := *consoleView, []string{"watch"}
	if consoleProgram == "" {
		self, err := os.Executable()
		if err == nil {
			// the console view lives in the ocgo binary, not in the tray binary
			consoleProgram, consoleArgs = sibling(self, "ocgo"), []string{"watch"}
		} else {
			consoleProgram, consoleArgs = "ocgo", []string{"watch"}
		}
	}

	instance := app.New(
		envfile.New(*env),
		map[string]ports.UsageSource{
			"ocgo":    api.NewOpenCode(),
			"minimax": api.NewMiniMax(),
		},
		nil, // the tray shows live key state only; demand is the CLI's job
	)

	fmt.Printf("ocgo-tray: watching %s every %s\n", *env, refresh)
	tray.Run(tray.Options{
		App:         instance,
		Refresh:     *refresh,
		ConsoleApp:  consoleProgram,
		ConsoleArgs: consoleArgs,
		ConsoleURL:  *consoleURL,
		TokenPath:   *tokenPath,
		Logf: func(format string, args ...any) {
			fmt.Fprintf(os.Stderr, "ocgo-tray: "+format+"\n", args...)
		},
	})
}

func defaultEnv() string {
	home, err := os.UserHomeDir()
	if err != nil {
		return "Ocgo.env"
	}
	return filepath.Join(home, "Ocgo.env")
}

// sibling finds a sibling executable next to the running one, falling back to PATH lookup.
func sibling(self, name string) string {
	dir := filepath.Dir(self)
	for _, candidate := range []string{
		filepath.Join(dir, name),
		filepath.Join(dir, name+".exe"),
	} {
		if info, err := os.Stat(candidate); err == nil && !info.IsDir() {
			return candidate
		}
	}
	return name
}
