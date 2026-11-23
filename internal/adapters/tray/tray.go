// Package tray is the adapter that surfaces the pool as a system-tray menu. It owns no
// policy: it polls the application layer and repaints menu items.
package tray

import (
	"context"
	"fmt"
	"os"
	"os/exec"
	"runtime"
	"strings"
	"time"

	"fyne.io/systray"

	"ocgo/internal/app"
)

// Options configure the tray run loop.
type Options struct {
	App         *app.App
	Refresh     time.Duration // how often to repaint
	ConsoleApp  string        // executable that shows the console view
	ConsoleArgs []string      // arguments for it
	ConsoleURL  string        // running console, opened in the browser
	TokenPath   string        // 0600 token the console mint endpoint needs
	Logf        func(format string, args ...any)
}

// Run blocks until the user quits. It is the whole tray application.
func Run(opts Options) {
	if opts.Refresh <= 0 {
		opts.Refresh = 30 * time.Second
	}
	logf := opts.Logf
	if logf == nil {
		logf = func(string, ...any) {}
	}

	icon, err := ICO()
	if err != nil {
		logf("icon: %v", err)
	}

	systray.Run(func() {
		if len(icon) > 0 {
			systray.SetIcon(icon)
		}
		systray.SetTitle("ocgo")
		systray.SetTooltip("OpenCode Go + MiniMax plan usage")
		logf("tray: ready, icon %d bytes", len(icon))

		systray.AddSeparator()
		header := systray.AddMenuItem("checking…", "current pool state")
		header.Disable()
		ocgoItem := systray.AddMenuItem("", "OpenCode Go keys")
		ocgoItem.Disable()
		minimaxItem := systray.AddMenuItem("", "MiniMax keys")
		minimaxItem.Disable()
		blackoutItem := systray.AddMenuItem("", "projected blackout")
		blackoutItem.Disable()
		stampItem := systray.AddMenuItem("", "last refresh")
		stampItem.Disable()
		systray.AddSeparator()

		refresh := systray.AddMenuItem("Refresh now", "re-read the env file and the provider APIs")
		console := systray.AddMenuItem("Open console", "open the local console page in the browser")
		watch := systray.AddMenuItem("Open watch in a terminal", "the text view that repaints in place")
		systray.AddSeparator()
		quit := systray.AddMenuItem("Quit", "stop the tray app (the pool keeps running)")

		paint := func() {
			status, err := currentStatus(opts.App)
			if err != nil {
				header.SetTitle("unavailable")
				logf("status: %v", err)
				return
			}
			header.SetTitle(fmt.Sprintf("%d key(s)", status.Total))
			ocgoItem.SetTitle(fmt.Sprintf("OpenCode Go   %s", summary(status.Families["ocgo"])))
			minimaxItem.SetTitle(fmt.Sprintf("MiniMax       %s", summary(status.Families["minimax"])))
			if status.Blackout == "" {
				blackoutItem.SetTitle("no projected blackout")
			} else {
				blackoutItem.SetTitle("blackout: " + status.Blackout)
			}
			stampItem.SetTitle("updated " + time.Now().Format("15:04:05"))
			systray.SetTooltip(fmt.Sprintf("ocgo · %d key(s) · %d cooling", status.Total, status.Cooling))
		}
		paint()

		go func() {
			ticker := time.NewTicker(opts.Refresh)
			defer ticker.Stop()
			for range ticker.C {
				paint()
			}
		}()
		go func() {
			for {
				select {
				case <-refresh.ClickedCh:
					paint()
				case <-console.ClickedCh:
					if err := consoleSession(opts.ConsoleURL, opts.TokenPath); err != nil {
						logf("console: %v", err)
					}
				case <-watch.ClickedCh:
					if err := openConsole(opts.ConsoleApp, opts.ConsoleArgs); err != nil {
						logf("watch: %v", err)
					}
				case <-quit.ClickedCh:
					systray.Quit()
					return
				}
			}
		}()
	}, func() {
		logf("tray: bye")
	})
}

// Status is the small slice of application state the menu shows.
type Status struct {
	Total    int
	Cooling  int
	Families map[string]familyState
	Blackout string
}

type familyState struct {
	Ready   int
	Cooling int
}

func (f familyState) String() string {
	if f.Cooling > 0 {
		return fmt.Sprintf("%d ready · %d cooling", f.Ready, f.Cooling)
	}
	return fmt.Sprintf("%d ready", f.Ready)
}

func summary(f familyState) string { return f.String() }

// currentStatus reads live key state; the pool snapshot comes from the same application
// core the CLI uses, so the tray can never drift from it.
func currentStatus(instance *app.App) (Status, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()

	keys, err := instance.Usage(ctx, "all")
	if err != nil {
		return Status{}, err
	}
	status := Status{Families: map[string]familyState{}}
	for _, key := range keys {
		status.Total++
		family := status.Families[key.Provider]
		// A key with no usable windows is treated as unavailable rather than ready.
		if key.Err != nil || len(key.Windows) == 0 {
			family.Cooling++
		} else {
			family.Ready++
		}
		status.Families[key.Provider] = family
	}
	return status, nil
}

// openConsole starts the console view in a terminal, best-effort per platform.
func openConsole(program string, args []string) error {
	if program == "" {
		return fmt.Errorf("no console program configured")
	}
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		full := append([]string{program}, args...)
		cmd = exec.Command("cmd", append([]string{"/c", "start", "cmd", "/k"}, full...)...)
	case "darwin":
		script := program + " " + joinArgs(args)
		cmd = exec.Command("osascript", "-e",
			fmt.Sprintf(`tell application "Terminal" to do script %q`, script))
	default:
		terminal := firstTerminal()
		cmd = exec.Command(terminal, append([]string{"-e"}, append([]string{program}, args...)...)...)
	}
	return cmd.Start()
}

func firstTerminal() string {
	if value := os.Getenv("TERMINAL"); value != "" {
		return value
	}
	for _, name := range []string{"x-terminal-emulator", "gnome-terminal", "konsole", "xterm"} {
		if path, err := exec.LookPath(name); err == nil {
			return path
		}
	}
	return "xterm"
}

func joinArgs(args []string) string { return strings.Join(args, " ") }
