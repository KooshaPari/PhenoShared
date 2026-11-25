// Package console is the light native GUI for ocgo. It is Windows-only in its GUI form;
// other platforms get a one-line stub. Shared collection/formatting lives here so the
// Windows build and the stub stay in sync.
package console

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"ocgo/internal/adapters/api"
	"ocgo/internal/adapters/envfile"
	"ocgo/internal/adapters/render"
	"ocgo/internal/adapters/sessions"
	"ocgo/internal/app"
	"ocgo/internal/domain"
	"ocgo/internal/ports"
)

// Options configure the console.
type Options struct {
	EnvPath     string
	Addr        string
	Interval    time.Duration
	AlwaysOnTop bool
}

// DefaultEnv returns the default env file path.
func DefaultEnv() string {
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
	if len(sessionDirs) == 0 {
		sessionDirs = defaultSessionDirs()
	}
	return app.New(
		envfile.New(envPath),
		map[string]ports.UsageSource{
			"ocgo":    api.NewOpenCode(),
			"minimax": api.NewMiniMax(),
		},
		sessions.New(sessionDirs...),
	)
}

// Snapshot is one collected frame.
type Snapshot struct {
	Addr      string
	Now       time.Time
	Health    map[string]any
	HealthErr error
	Pool      map[string]any
	PoolErr   error
	Keys      []domain.KeyUsage
	UsageErr  error
	Reports   []app.ProviderReport
	BurnErr   error
}

func normalizeAddr(addr string) string {
	addr = strings.TrimSpace(addr)
	if addr == "" {
		return "http://127.0.0.1:8791"
	}
	if !strings.HasPrefix(addr, "http://") && !strings.HasPrefix(addr, "https://") {
		addr = "http://" + addr
	}
	return strings.TrimRight(addr, "/")
}

// poolToken resolves the client bearer token the pool requires. It prefers OCGO_POOL_KEY in the
// environment, then the shared key file the service reads (C:\Users\koosh\.ocgo\client-key on
// Windows, ~/.ocgo/client-key elsewhere). It returns "" when none is configured.
func poolToken() string {
	if v := strings.TrimSpace(os.Getenv("OCGO_POOL_KEY")); v != "" {
		return v
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return ""
	}
	data, err := os.ReadFile(filepath.Join(home, ".ocgo", "client-key"))
	if err != nil {
		return ""
	}
	return strings.TrimSpace(string(data))
}

func fetchJSON(ctx context.Context, url, token string, out any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return err
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return err
	}
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		return fmt.Errorf("HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(body)))
	}
	return json.Unmarshal(body, out)
}

// Collect gathers one frame of data.
func Collect(ctx context.Context, envPath, addr string, sessionDirs []string) Snapshot {
	addr = normalizeAddr(addr)
	snap := Snapshot{Addr: addr, Now: time.Now().UTC()}
	token := poolToken()
	var health map[string]any
	if err := fetchJSON(ctx, addr+"/healthz", token, &health); err != nil {
		snap.HealthErr = err
	} else {
		snap.Health = health
	}
	var pool map[string]any
	if err := fetchJSON(ctx, addr+"/pool", token, &pool); err != nil {
		snap.PoolErr = err
	} else {
		snap.Pool = pool
	}
	instance := buildApp(envPath, sessionDirs)
	keys, err := instance.Usage(ctx, "all")
	if err != nil {
		snap.UsageErr = err
	} else {
		snap.Keys = keys
	}
	reports, err := instance.Burn(ctx, app.BurnOptions{
		Provider: "all", Horizon: 720 * time.Hour, Step: time.Hour,
	})
	if err != nil {
		snap.BurnErr = err
	} else {
		snap.Reports = reports
	}
	snap.Now = time.Now().UTC()
	return snap
}

// Format turns a snapshot into display lines.
func Format(s Snapshot) []string {
	var lines []string
	lines = append(lines, fmt.Sprintf("ocgo console   %s", s.Now.Format("15:04:05")))
	lines = append(lines, fmt.Sprintf("pool           %s", s.Addr))
	if s.HealthErr != nil {
		lines = append(lines, fmt.Sprintf("healthz        %v", s.HealthErr))
	} else {
		lines = append(lines, fmt.Sprintf("healthz        ok  reloads=%v  heal=%v  luna=%v",
			s.Health["reloads"], s.Health["heal"], s.Health["luna"]))
		if f, ok := s.Health["families"].(map[string]any); ok {
			parts := []string{}
			for k, v := range f {
				parts = append(parts, fmt.Sprintf("%s=%v", k, v))
			}
			sort.Strings(parts)
			lines = append(lines, "  families(keys): "+strings.Join(parts, "  "))
		}
	}
	if s.PoolErr != nil {
		lines = append(lines, fmt.Sprintf("pool           %v", s.PoolErr))
	} else {
		pools, _ := s.Pool["pools"].(map[string]any)
		familyNames := make([]string, 0, len(pools))
		for name := range pools {
			familyNames = append(familyNames, name)
		}
		sort.Strings(familyNames)
		parts := []string{}
		for _, name := range familyNames {
			arr, _ := pools[name].([]any)
			ready, cooling := 0, 0
			for _, e := range arr {
				m, _ := e.(map[string]any)
				if st, _ := m["state"].(string); st == "cooling" {
					cooling++
				} else {
					ready++
				}
			}
			parts = append(parts, fmt.Sprintf("%s: %d ready · %d cooling", name, ready, cooling))
		}
		lines = append(lines, "families       "+strings.Join(parts, "  |  "))
		capVal := s.Health["sessionCap"]
		if v, ok := s.Pool["sessionCap"]; ok {
			capVal = v
		}
		lines = append(lines, fmt.Sprintf("session cap    %v   sticky sessions: n/a (not exposed by pool)", capVal))
		lines = append(lines, "")
		lines = append(lines, "pool keys:")
		usageByName := map[string]domain.KeyUsage{}
		for _, k := range s.Keys {
			usageByName[k.Name] = k
		}
		for _, name := range familyNames {
			arr, _ := pools[name].([]any)
			for _, e := range arr {
				m, _ := e.(map[string]any)
				keyName, _ := m["name"].(string)
				ident, _ := m["id"].(string)
				state, _ := m["state"].(string)
				cd, _ := m["cooldownSeconds"].(float64)
				bar := ""
				if u, ok := usageByName[keyName]; ok {
					if u.Err != nil {
						bar = "err: " + u.Err.Error()
					} else {
						for _, kind := range domain.KindOrder {
							if w, ok2 := u.Window(kind); ok2 {
								if kind == domain.FiveHour {
									bar = render.Bar(w.Used) + fmt.Sprintf("  %5.1f%%", w.Used)
								} else if bar == "" {
									bar = render.Bar(w.Used) + fmt.Sprintf("  %5.1f%% (%s)", w.Used, kind)
								}
							}
						}
						if bar == "" {
							bar = "no windows"
						}
					}
				} else {
					bar = "no usage data"
				}
				extra := ""
				if state == "cooling" {
					extra = fmt.Sprintf("  cooldown %.0fs", cd)
				}
				lines = append(lines, fmt.Sprintf("  %-20s  %-14s  [%-7s]  %-7s  %s%s", keyName, ident, name, state, bar, extra))
			}
		}
	}
	lines = append(lines, "")
	lines = append(lines, "── usage (in-process) ──")
	if s.UsageErr != nil {
		lines = append(lines, fmt.Sprintf("usage error: %v", s.UsageErr))
	} else {
		var buf bytes.Buffer
		render.Usage(&buf, s.Keys, s.Now, true)
		for _, l := range strings.Split(strings.TrimRight(buf.String(), "\n"), "\n") {
			lines = append(lines, l)
		}
	}
	lines = append(lines, "")
	lines = append(lines, "── burn / blackout (in-process) ──")
	if s.BurnErr != nil {
		lines = append(lines, fmt.Sprintf("burn error: %v", s.BurnErr))
	} else {
		var buf bytes.Buffer
		render.Burn(&buf, s.Reports, s.Now, 720, 40)
		for _, l := range strings.Split(strings.TrimRight(buf.String(), "\n"), "\n") {
			lines = append(lines, l)
		}
	}
	return lines
}
