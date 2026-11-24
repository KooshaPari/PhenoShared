package main

import (
	"context"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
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
	clientKey := fs.String("client-key", "", "require this bearer token from clients (prefer -client-key-file)")
	clientKeyFile := fs.String("client-key-file", "", "file holding the client bearer token; read at startup so the secret never appears in the command line")
	sessionID := fs.String("session-id", "", "x-opencode-session sent upstream when absent")
	heal := fs.Bool("heal", true, "resume a broken stream on another key")
	healTest := fs.Int("heal-test-after", 0, "testing: break the first stream after N bytes")
	useLuna := fs.Bool("luna", false, "fall back to GPT-6-Luna over Codex OAuth when exhausted")
	lunaAuth := fs.String("luna-auth", defaultLunaAuth(), "Codex OAuth credential file")
	lunaModel := fs.String("luna-model", "gpt-6-luna", "model used for the Luna fallback")
	useClaude := fs.Bool("claude", false, "enable the Claude subscription Messages bridge")
	claudeAuth := fs.String("claude-auth", defaultClaudeAuth(), "Claude OAuth credential file, with jcode auth.json fallback")
	claudeModel := fs.String("claude-model", proxy.DefaultClaudeModel, "model used for the Claude fallback")
	claudeMaxConcurrency := fs.Int("claude-max-concurrency", 4, "concurrent Claude Messages requests per credential")
	freeAlias := fs.String("free-alias", "free", "virtual model alias; provider aliases include openrouter-free, nv-free, and kg-free")
	freeModels := fs.String("free-models", "",
		"comma-separated models the free alias may resolve to; empty discovers provider-marked free models upstream")
	stickyTTL := fs.Duration("sticky-ttl", 12*time.Hour, "how long a session keeps its pinned key and model")
	priority := fs.String("priority", "ocgo,minimax,openrouter,nvidia,kilo,claude,luna",
		"fallback order: pooled families, then the claude and luna OAuth logins")
	sessionCap := fs.Int("session-cap", 3,
		"concurrently active sessions a provider accepts before new sessions go elsewhere")
	if err := fs.Parse(args); err != nil {
		return err
	}

	// Resolve the client key. A file is preferred so the secret is never visible in the process
	// command line (which any local user can read). An empty key is refused outright rather than
	// starting a server that would authorise nothing.
	key := strings.TrimSpace(*clientKey)
	if *clientKeyFile != "" {
		data, err := os.ReadFile(*clientKeyFile)
		if err != nil {
			return fmt.Errorf("read client key file: %w", err)
		}
		key = strings.TrimSpace(string(data))
	}
	if key == "" {
		return fmt.Errorf("client key required: pass -client-key-file (recommended) or -client-key")
	}

	server := proxy.New(envfile.New(*env))
	server.Logger = log.New(os.Stdout, "ocgo serve ", log.Ltime)
	server.DefaultFamily = *family
	server.MaxAttempts = *attempts
	server.ClientKey = key
	server.Heal = *heal
	server.HealTestAfter = *healTest
	server.FreeAlias = *freeAlias
	server.FreeModels = splitList(*freeModels)
	server.Priority = splitList(*priority)
	server.Sticky = proxy.NewSticky(*stickyTTL)
	server.SessionCap = *sessionCap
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
	if *useClaude {
		claude, err := proxy.LoadClaude(*claudeAuth, *claudeModel, version, *claudeMaxConcurrency)
		if err != nil {
			return fmt.Errorf("claude fallback unavailable: %w", err)
		}
		server.Claude = claude
		fmt.Printf("ocgo serve: claude -> %s via subscription OAuth (max concurrency %d)\n", *claudeModel, *claudeMaxConcurrency)
	}

	for name, count := range counts {
		fmt.Printf("ocgo serve: %s %d key(s)\n", name, count)
	}
	fmt.Printf("ocgo serve: http://%s  (default family %s)\n", *addr, *family)
	fmt.Printf("ocgo serve: /pool for state, /healthz for liveness, POST /reload (all require the client bearer token)\n")
	if len(server.FreeModels) > 0 || *freeAlias != "" {
		fmt.Printf("ocgo serve: alias %s (sticky %s)\n", server.DescribeAlias(), *stickyTTL)
	}
	fmt.Printf("ocgo serve: priority %v  session cap %d\n", server.Priority, server.SessionCap)

	httpServer := &http.Server{
		Addr:              *addr,
		Handler:           server.Handler(),
		ReadHeaderTimeout: 15 * time.Second,
	}
	return httpServer.ListenAndServe()
}

func defaultLunaAuth() string {
	home, err := os.UserHomeDir()
	if err != nil {
		return ".jcode/openai-auth.json"
	}
	return filepath.Join(home, ".jcode", "openai-auth.json")
}

func defaultClaudeAuth() string {
	home, err := os.UserHomeDir()
	if err != nil {
		return ".claude/.credentials.json"
	}
	return filepath.Join(home, ".claude", ".credentials.json")
}
