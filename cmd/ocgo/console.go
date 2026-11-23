package main

import (
	"context"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/exec"
	"runtime"
	"time"

	"ocgo/internal/adapters/api"
	"ocgo/internal/adapters/console"
	"ocgo/internal/adapters/envfile"
	"ocgo/internal/adapters/proxy"
	"ocgo/internal/app"
	"ocgo/internal/ports"
)

// runConsole serves the local control surface. It is the same application core the CLI and the
// tray use, and with --proxy the OpenAI-compatible pool rides on the same authenticated
// listener, so the console can never describe state the pool does not share.
func runConsole(args []string) error {
	fs := flag.NewFlagSet("console", flag.ExitOnError)
	env := fs.String("env", defaultEnv(), "env file holding the API keys")
	addr := fs.String("addr", "127.0.0.1:8792", "listen address (loopback only)")
	token := fs.String("token", os.Getenv("OCGO_CONSOLE_TOKEN"),
		"bearer token (default: read or create ~/.ocgo/console.token, 0600)")
	tokenFile := fs.String("token-file", console.DefaultTokenPath(), "where the token is stored")
	withProxy := fs.Bool("proxy", false, "also serve the OpenAI-compatible pool on this listener")
	family := fs.String("default-family", "ocgo", "family used for bare /v1 paths (with --proxy)")
	priority := fs.String("priority", "ocgo,minimax", "pool fallback order (with --proxy)")
	sessionCap := fs.Int("session-cap", 3, "sessions a provider accepts (with --proxy)")
	openBrowser := fs.Bool("open", false, "open the browser session once the listener is up")
	if err := fs.Parse(args); err != nil {
		return err
	}

	listen, err := console.Address(*addr)
	if err != nil {
		return err
	}
	secret, err := console.ResolveToken(*token, *tokenFile)
	if err != nil {
		return err
	}

	instance := app.New(envfile.New(*env), map[string]ports.UsageSource{
		"ocgo":    api.NewOpenCode(),
		"minimax": api.NewMiniMax(),
	}, nil)

	opts := console.Options{
		App:       instance,
		EnvPath:   *env,
		Version:   version,
		Token:     secret,
		TokenPath: *tokenFile,
		Logf:      func(format string, args ...any) { log.Printf(format, args...) },
	}

	if *withProxy {
		server := proxy.New(envfile.New(*env))
		server.Logger = log.New(os.Stdout, "ocgo console ", log.Ltime)
		server.DefaultFamily = *family
		server.Priority = splitList(*priority)
		server.SessionCap = *sessionCap
		// One credential for both surfaces: a client holding the console token is also a
		// valid pool client, and there is no second unauthenticated endpoint anywhere.
		server.ClientKey = secret
		if _, err := server.Sync(context.Background()); err != nil {
			return err
		}
		opts.PoolHandler = server.Handler()
		opts.PoolStatus = func() any { return poolStatus(server) }
		opts.Reload = func(ctx context.Context) (any, error) { return server.Sync(ctx) }
	}

	surface, err := console.New(opts)
	if err != nil {
		return err
	}

	base := "http://" + listen
	bootstrap := surface.BootstrapURL(base)
	httpServer := &http.Server{
		Addr:              listen,
		Handler:           surface.Handler(),
		ReadHeaderTimeout: 15 * time.Second,
	}

	fmt.Printf("ocgo console: %s\n", base)
	fmt.Printf("ocgo console: open  %s\n", bootstrap)
	if *token == "" {
		fmt.Printf("ocgo console: token stored in %s (0600)\n", *tokenFile)
	} else {
		fmt.Printf("ocgo console: token from --token or OCGO_CONSOLE_TOKEN\n")
	}
	fmt.Printf("ocgo console: loopback only; every request needs the token or a browser session\n")
	if *withProxy {
		fmt.Printf("ocgo console: pool mounted here (default family %s, priority %v)\n",
			*family, splitList(*priority))
	}
	if *openBrowser {
		go func() {
			time.Sleep(300 * time.Millisecond) // let the listener bind first
			if err := openURL(bootstrap); err != nil {
				log.Printf("console: open browser: %v", err)
			}
		}()
	}
	return httpServer.ListenAndServe()
}

// poolStatus is the console's view of the mounted pool: counts and policy, never credentials.
func poolStatus(server *proxy.Server) any {
	counts := map[string]int{}
	for name, pool := range server.Pools {
		counts[name] = len(pool.Snapshot())
	}
	return map[string]any{
		"ok":            true,
		"hosted":        true,
		"families":      counts,
		"defaultFamily": server.DefaultFamily,
		"sessionCap":    server.SessionCap,
		"priority":      server.Priority,
	}
}

// openURL hands a URL to the platform's default browser.
func openURL(target string) error {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", target)
	case "darwin":
		cmd = exec.Command("open", target)
	default:
		cmd = exec.Command("xdg-open", target)
	}
	return cmd.Start()
}
