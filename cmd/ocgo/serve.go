package main

import (
	"context"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"time"

	"ocgo/internal/adapters/envfile"
	"ocgo/internal/adapters/proxy"
)

func runServe(args []string) error {
	fs := flag.NewFlagSet("serve", flag.ExitOnError)
	env := fs.String("env", defaultEnv(), "env file holding the API keys")
	addr := fs.String("addr", "127.0.0.1:8791", "listen address")
	family := fs.String("default-family", "ocgo", "family used for bare /v1 paths")
	attempts := fs.Int("max-attempts", 3, "distinct keys tried per request")
	clientKey := fs.String("client-key", "", "require this bearer token from clients")
	sessionID := fs.String("session-id", "", "x-opencode-session sent upstream when absent")
	heal := fs.Bool("heal", true, "resume a broken stream on another key")
	healTest := fs.Int("heal-test-after", 0, "testing: break the first stream after N bytes")
	useLuna := fs.Bool("luna", false, "fall back to GPT-6-Luna over Codex OAuth when exhausted")
	lunaAuth := fs.String("luna-auth", defaultLunaAuth(), "Codex OAuth credential file")
	lunaModel := fs.String("luna-model", "gpt-6-luna", "model used for the Luna fallback")
	freeAlias := fs.String("free-alias", "free", "virtual model name that fans out across the -free models")
	freeModels := fs.String("free-models", "",
		"comma-separated models the free alias may resolve to; empty discovers the -free ids upstream")
	stickyTTL := fs.Duration("sticky-ttl", 12*time.Hour, "how long a session keeps its pinned key and model")
	priority := fs.String("priority", "ocgo,minimax,haiku,luna",
		"fallback order: pooled families, then the haiku and luna OAuth logins")
	useHaiku := fs.Bool("haiku", true, "fall back to Claude Haiku (low effort) over the Claude Code login")
	haikuAuth := fs.String("haiku-auth", defaultClaudeAuth(), "Claude Code credential file")
	haikuModel := fs.String("haiku-model", "claude-haiku-5-5", "model used for the Haiku fallback")
	if err := fs.Parse(args); err != nil {
		return err
	}

	server := proxy.New(envfile.New(*env))
	server.Logger = log.New(os.Stdout, "ocgo serve ", log.Ltime)
	server.DefaultFamily = *family
	server.MaxAttempts = *attempts
	server.ClientKey = *clientKey
	server.Heal = *heal
	server.HealTestAfter = *healTest
	server.FreeAlias = *freeAlias
	server.FreeModels = splitList(*freeModels)
	server.Priority = splitList(*priority)
	server.Sticky = proxy.NewSticky(*stickyTTL)
	if *sessionID != "" {
		server.SessionID = *sessionID
	}

	ctx := context.Background()
	counts, err := server.Sync(ctx)
	if err != nil {
		return err
	}
	if *useLuna {
		luna, err := proxy.LoadLuna(*lunaAuth, *lunaModel)
		if err != nil {
			fmt.Fprintf(os.Stderr, "ocgo serve: luna fallback disabled: %v\n", err)
		} else {
			server.Luna = luna
			fmt.Printf("ocgo serve: luna -> %s via Codex OAuth\n", *lunaModel)
		}
	}
	if *useHaiku {
		haiku, err := proxy.LoadClaude(*haikuAuth, *haikuModel)
		if err != nil {
			fmt.Fprintf(os.Stderr, "ocgo serve: haiku fallback disabled: %v\n", err)
		} else {
			server.Haiku = haiku
			fmt.Printf("ocgo serve: haiku -> %s (low effort) via Claude Code OAuth\n", *haikuModel)
		}
	}

	for name, count := range counts {
		fmt.Printf("ocgo serve: %s %d key(s)\n", name, count)
	}
	fmt.Printf("ocgo serve: http://%s  (default family %s)\n", *addr, *family)
	fmt.Printf("ocgo serve: /pool for state, /healthz for liveness, POST /reload\n")
	if len(server.FreeModels) > 0 || *freeAlias != "" {
		fmt.Printf("ocgo serve: alias %s (sticky %s)\n", server.DescribeAlias(), *stickyTTL)
	}
	fmt.Printf("ocgo serve: priority %v\n", server.Priority)

	httpServer := &http.Server{
		Addr:              *addr,
		Handler:           server.Handler(),
		ReadHeaderTimeout: 15 * time.Second,
	}
	return httpServer.ListenAndServe()
}

func defaultClaudeAuth() string {
	home, err := os.UserHomeDir()
	if err != nil {
		return ".claude/.credentials.json"
	}
	return filepath.Join(home, ".claude", ".credentials.json")
}

func defaultLunaAuth() string {
	home, err := os.UserHomeDir()
	if err != nil {
		return ".jcode/openai-auth.json"
	}
	return filepath.Join(home, ".jcode", "openai-auth.json")
}
