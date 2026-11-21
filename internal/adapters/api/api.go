// Package api holds the provider adapters: one HTTP call each, normalised into domain types.
package api

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"

	"ocgo/internal/domain"
	"ocgo/internal/ports"
)

const (
	openCodeURL    = "https://opencode.ai/zen/go/v1/usage"
	miniMaxPlanURL = "https://api.minimax.io/v1/coding_plan/remains"
	userAgent      = "ocgo/1.0"
)

// OpenCode reads the console usage endpoint the opencode.ai dashboard itself uses.
type OpenCode struct {
	HTTP *http.Client
}

func NewOpenCode() *OpenCode {
	return &OpenCode{HTTP: &http.Client{Timeout: 20 * time.Second}}
}

type openCodeWindow struct {
	Status   string   `json:"status"`
	Percent  *float64 `json:"percent"`
	ResetsAt string   `json:"resetsAt"`
}

type openCodePayload struct {
	Usage struct {
		Rolling openCodeWindow `json:"rolling"`
		Weekly  openCodeWindow `json:"weekly"`
		Monthly openCodeWindow `json:"monthly"`
	} `json:"usage"`
}

// Usage fetches one key's rolling (5h), weekly and monthly utilisation.
func (o *OpenCode) Usage(ctx context.Context, key ports.KeyRef) (domain.KeyUsage, error) {
	var payload openCodePayload
	if err := getJSON(ctx, o.HTTP, openCodeURL, key.Value, &payload); err != nil {
		return domain.KeyUsage{Name: key.Name, Provider: key.Provider, Err: err}, err
	}
	windows := map[domain.WindowKind]domain.Window{}
	pairs := []struct {
		kind domain.WindowKind
		src  openCodeWindow
	}{
		{domain.FiveHour, payload.Usage.Rolling},
		{domain.Weekly, payload.Usage.Weekly},
		{domain.Monthly, payload.Usage.Monthly},
	}
	for _, pair := range pairs {
		if pair.src.Percent == nil {
			continue
		}
		windows[pair.kind] = domain.Window{
			Kind:     pair.kind,
			Used:     *pair.src.Percent,
			ResetsAt: parseTime(pair.src.ResetsAt),
			Status:   pair.src.Status,
		}
	}
	return domain.KeyUsage{Name: key.Name, Provider: key.Provider, Windows: windows}, nil
}

// MiniMax reads the coding-plan endpoint; it reports *remaining* percent per model.
type MiniMax struct {
	HTTP *http.Client
}

func NewMiniMax() *MiniMax {
	return &MiniMax{HTTP: &http.Client{Timeout: 20 * time.Second}}
}

type miniMaxEntry struct {
	Model              string   `json:"model_name"`
	IntervalRemaining  *float64 `json:"current_interval_remaining_percent"`
	IntervalEnd        int64    `json:"end_time"`
	IntervalStatus     int      `json:"current_interval_status"`
	WeeklyRemaining    *float64 `json:"current_weekly_remaining_percent"`
	WeeklyEnd          int64    `json:"weekly_end_time"`
	WeeklyStatus       int      `json:"current_weekly_status"`
}

type miniMaxPayload struct {
	ModelRemains []miniMaxEntry `json:"model_remains"`
}

// Usage converts MiniMax's remaining-percent view into used percent, worst model wins.
func (m *MiniMax) Usage(ctx context.Context, key ports.KeyRef) (domain.KeyUsage, error) {
	var payload miniMaxPayload
	if err := getJSON(ctx, m.HTTP, miniMaxPlanURL, key.Value, &payload); err != nil {
		return domain.KeyUsage{Name: key.Name, Provider: key.Provider, Err: err}, err
	}
	for _, entry := range payload.ModelRemains {
		if entry.Model != "" {
			_ = entry.Model // model names surface via Models below
		}
	}
	windows := map[domain.WindowKind]domain.Window{}
	models := map[string]bool{}
	intervalUsed, weeklyUsed := -1.0, -1.0
	for _, entry := range payload.ModelRemains {
		if entry.Model != "" {
			models[entry.Model] = true
		}
		if entry.IntervalRemaining != nil {
			if used := 100 - *entry.IntervalRemaining; used > intervalUsed {
				intervalUsed = used
			}
		}
		if entry.WeeklyRemaining != nil {
			if used := 100 - *entry.WeeklyRemaining; used > weeklyUsed {
				weeklyUsed = used
			}
		}
	}
	first := miniMaxEntry{}
	if len(payload.ModelRemains) > 0 {
		first = payload.ModelRemains[0]
	}
	if intervalUsed >= 0 {
		windows[domain.FiveHour] = domain.Window{Kind: domain.FiveHour, Used: intervalUsed,
			ResetsAt: fromMillis(first.IntervalEnd), Status: statusText(first.IntervalStatus)}
	}
	if weeklyUsed >= 0 {
		windows[domain.Weekly] = domain.Window{Kind: domain.Weekly, Used: weeklyUsed,
			ResetsAt: fromMillis(first.WeeklyEnd), Status: statusText(first.WeeklyStatus)}
	}
	var modelNames []string
	for name := range models {
		modelNames = append(modelNames, name)
	}
	return domain.KeyUsage{Name: key.Name, Provider: key.Provider, Windows: windows,
		Models: modelNames}, nil
}

func statusText(code int) string {
	switch code {
	case 1:
		return "ok"
	case 2:
		return "exhausted"
	default:
		return fmt.Sprintf("%d", code)
	}
}

func fromMillis(value int64) time.Time {
	if value == 0 {
		return time.Time{}
	}
	return time.UnixMilli(value).UTC()
}

func parseTime(value string) time.Time {
	if value == "" {
		return time.Time{}
	}
	if t, err := time.Parse(time.RFC3339Nano, value); err == nil {
		return t.UTC()
	}
	return time.Time{}
}

func getJSON(ctx context.Context, client *http.Client, url, key string, out any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+key)
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", userAgent)

	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("network: %w", err)
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return fmt.Errorf("read: %w", err)
	}
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		switch resp.StatusCode {
		case 401, 403:
			return fmt.Errorf("HTTP %d: key rejected or expired", resp.StatusCode)
		case 429:
			return fmt.Errorf("HTTP 429: rate limited")
		default:
			return fmt.Errorf("HTTP %d: %s", resp.StatusCode, truncate(body, 160))
		}
	}
	if err := json.Unmarshal(body, out); err != nil {
		return fmt.Errorf("decode: %w", err)
	}
	return nil
}

func truncate(body []byte, limit int) string {
	if len(body) <= limit {
		return string(body)
	}
	return string(body[:limit]) + "…"
}
