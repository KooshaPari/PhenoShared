package proxy

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"ocgo/internal/domain"
	"ocgo/internal/ports"
)

func TestLoadClaudeRefusesBlankBillingTag(t *testing.T) {
	old := oauthBillingTag
	oauthBillingTag = ""
	t.Cleanup(func() { oauthBillingTag = old })
	_, err := LoadClaude(t.TempDir()+"/missing.json", "claude-haiku-5-5", "0.1.0", 1)
	if err == nil || !strings.Contains(err.Error(), "billing tag") {
		t.Fatalf("err=%v, want billing tag refusal", err)
	}
}

func TestParseClaudeCredentialsFallbackAndExpiry(t *testing.T) {
	data := []byte(`{"claudeAiOauth":{"accessToken":"tok-abc","expiresAt":` + jsonNumber(time.Now().Add(time.Hour)) + `}}`)
	creds, err := parseClaudeCredentials(data)
	if err != nil {
		t.Fatalf("parse: %v", err)
	}
	if creds.token != "tok-abc" || !creds.hasExp {
		t.Fatalf("creds=%+v", creds)
	}
	_, err = parseClaudeCredentials([]byte(`{"claudeAiOauth":{"accessToken":"tok","expiresAt":1}}`))
	if err == nil || !strings.Contains(err.Error(), "expires") {
		t.Fatalf("err=%v, want expiry refusal", err)
	}
}

func TestBuildMessagesBodyPlacesBillingTagFirst(t *testing.T) {
	body, err := buildMessagesBody(map[string]any{
		"messages": []any{
			map[string]any{"role": "system", "content": "real system"},
			map[string]any{"role": "user", "content": "hi"},
		},
	}, "claude-haiku-5-5", false)
	if err != nil {
		t.Fatalf("build: %v", err)
	}
	system, ok := body["system"].([]claudeSystemBlock)
	if !ok || len(system) < 2 {
		t.Fatalf("system=%T %#v", body["system"], body["system"])
	}
	if system[0].Text != oauthBillingTag {
		t.Fatalf("system[0]=%q", system[0].Text)
	}
	if system[1].Text != "real system" {
		t.Fatalf("system[1]=%q", system[1].Text)
	}
}

func TestBuildMessagesBodyFailClosedOnBlankTag(t *testing.T) {
	old := oauthBillingTag
	oauthBillingTag = " \t "
	t.Cleanup(func() { oauthBillingTag = old })
	_, err := buildMessagesBody(map[string]any{"messages": []any{map[string]any{"role": "user", "content": "hi"}}}, "claude-haiku-5-5", false)
	if err == nil {
		t.Fatal("want fail-closed error")
	}
}

func TestServeClaudeNonStreaming(t *testing.T) {
	var seenAuth, seenBeta, seenUA string
	var seenBody map[string]any
	var calls atomic.Int32
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		seenAuth = r.Header.Get("Authorization")
		seenBeta = r.Header.Get("anthropic-beta")
		seenUA = r.Header.Get("User-Agent")
		data, _ := io.ReadAll(r.Body)
		_ = json.Unmarshal(data, &seenBody)
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, `{"content":[{"type":"text","text":"hello from claude"}]}`)
	}))
	t.Cleanup(upstream.Close)

	oldMsgs, oldModels, oldUsage := claudeMessagesURL, claudeModelsURL, claudeUsageURL
	claudeMessagesURL = upstream.URL + "/v1/messages?beta=true"
	claudeModelsURL = upstream.URL + "/v1/models"
	claudeUsageURL = upstream.URL + "/api/oauth/usage"
	t.Cleanup(func() { claudeMessagesURL, claudeModelsURL, claudeUsageURL = oldMsgs, oldModels, oldUsage })

	server := newTestServer(nil, "claude")
	server.Claude = &Claude{Model: "claude-haiku-5-5", Version: "0.1.0", Client: upstream.Client(), limiter: newConcurrencyLimiter(4), creds: claudeCredentials{token: "tok-test"}}
	rec := postChat(t, server, "claude-haiku-5-5")
	if rec.Code != http.StatusOK {
		t.Fatalf("status=%d body=%s", rec.Code, rec.Body.String())
	}
	if calls.Load() != 1 {
		t.Fatalf("calls=%d", calls.Load())
	}
	if seenAuth != "Bearer tok-test" || seenBeta != "oauth-2025-04-20" || seenUA != "ocgo/0.1.0" {
		t.Fatalf("auth=%q beta=%q ua=%q", seenAuth, seenBeta, seenUA)
	}
	system, _ := seenBody["system"].([]any)
	if len(system) < 1 {
		t.Fatalf("system=%#v", seenBody["system"])
	}
	first, _ := system[0].(map[string]any)
	if first["text"] != oauthBillingTag {
		t.Fatalf("first system=%#v", first)
	}
	var resp struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatalf("decode: %v", err)
	}
	if len(resp.Choices) == 0 || resp.Choices[0].Message.Content != "hello from claude" {
		t.Fatalf("resp=%s", rec.Body.String())
	}
}

func TestClaudeModelsUsesRealCatalogue(t *testing.T) {
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("anthropic-beta") != "oauth-2025-04-20" {
			t.Fatalf("beta=%q", r.Header.Get("anthropic-beta"))
		}
		io.WriteString(w, `{"data":[{"id":"claude-opus-4-8"},{"id":"claude-haiku-5-5"}]}`)
	}))
	t.Cleanup(upstream.Close)
	oldModels := claudeModelsURL
	claudeModelsURL = upstream.URL + "/v1/models"
	t.Cleanup(func() { claudeModelsURL = oldModels })
	c := &Claude{Client: upstream.Client(), creds: claudeCredentials{token: "tok"}, Version: "0.1.0"}
	ids, err := c.Models(context.Background())
	if err != nil {
		t.Fatalf("models: %v", err)
	}
	if len(ids) != 2 || ids[0] != "claude-opus-4-8" {
		t.Fatalf("ids=%v", ids)
	}
}

func TestClaudeUsageUsesOAuthEndpoint(t *testing.T) {
	upstream := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/oauth/usage" {
			t.Fatalf("path=%s", r.URL.Path)
		}
		if r.Header.Get("Authorization") != "Bearer tok-usage" {
			t.Fatalf("auth=%q", r.Header.Get("Authorization"))
		}
		io.WriteString(w, `{"five_hour":{"utilization":12.5,"resets_at":"2026-11-22T15:00:00Z"},"seven_day":{"utilization":34.0,"resets_at":"2026-11-25T00:00:00Z"}}`)
	}))
	t.Cleanup(upstream.Close)
	oldUsage := claudeUsageURL
	claudeUsageURL = upstream.URL + "/api/oauth/usage"
	t.Cleanup(func() { claudeUsageURL = oldUsage })
	path := t.TempDir() + "/auth.json"
	_ = writeFile(path, `{"anthropic_accounts":[{"label":"default","access":"tok-usage","expires":`+jsonNumber(time.Now().Add(time.Hour))+`}],"active_anthropic_account":"default"}`)
	usage := NewClaudeUsage(path)
	got, err := usage.Usage(context.Background(), ports.KeyRef{Name: "claude", Provider: "claude"})
	if err != nil {
		t.Fatalf("usage: %v", err)
	}
	if got.Windows[domain.FiveHour].Used != 12.5 || got.Windows[domain.Weekly].Used != 34.0 {
		t.Fatalf("windows=%+v", got.Windows)
	}
}

func jsonNumber(t time.Time) string {
	return strings.TrimSpace(strings.ReplaceAll(strings.ReplaceAll(timeJSON(t), "\n", ""), " ", ""))
}

func timeJSON(t time.Time) string {
	b, _ := json.Marshal(t.UnixMilli())
	return string(b)
}

func writeFile(path, content string) error {
	return os.WriteFile(path, []byte(content), 0o600)
}
