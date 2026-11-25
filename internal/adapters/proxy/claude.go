package proxy

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"ocgo/internal/domain"
	"ocgo/internal/ports"
)

const (
	// DefaultClaudeModel is the honest default label for the subscription bridge.
	DefaultClaudeModel = "claude-haiku-5-5"
	claudeVersion      = "0.1.0" // keep in sync with cmd/ocgo/version
)

var (
	claudeMessagesURL = "https://api.anthropic.com/v1/messages?beta=true"
	claudeUsageURL    = "https://api.anthropic.com/api/oauth/usage"
	claudeModelsURL   = "https://api.anthropic.com/v1/models"
)

// oauthBillingTag is a variable only so tests can prove the fail-closed path. Production
// code treats it as a constant and LoadClaude refuses to start when it is blank.
var oauthBillingTag = "x-anthropic-billing-header: cc_version=2.1.280; cc_entrypoint=sdk-cli; cch=33f85;"

// Claude bridges Chat Completions to the Anthropic Messages API using the Claude subscription
// OAuth credential jcode stores. Honest headers plus the first-system-block billing tag are
// the only identity signals this path sends.
type Claude struct {
	AuthPath string
	Model    string
	Client   *http.Client
	Version  string
	limiter  *concurrencyLimiter
	creds    claudeCredentials
}

// LoadClaude reads the stored OAuth credential at startup and refuses to start when it is
// absent, empty, or within two minutes of expiry.
func LoadClaude(authPath, model, version string, maxConcurrency int) (*Claude, error) {
	if strings.TrimSpace(oauthBillingTag) == "" {
		return nil, fmt.Errorf("claude tier disabled: oauth billing tag is empty")
	}
	if maxConcurrency < 1 {
		maxConcurrency = 1
	}
	if version == "" {
		version = claudeVersion
	}
	c := &Claude{
		AuthPath: authPath, Model: model, Version: version,
		Client:  &http.Client{Timeout: 5 * time.Minute},
		limiter: newConcurrencyLimiter(maxConcurrency),
	}
	paths := claudeAuthPaths(authPath)
	creds, err := readClaudeCredentials(paths...)
	if err != nil {
		return nil, err
	}
	c.creds = creds
	return c, nil
}

type claudeCredentials struct {
	token   string
	expires time.Time
	hasExp  bool
}

// readClaudeCredentials prefers jcode's main store and falls back to Claude Code credentials.
// The token is never logged or included in an error.
func readClaudeCredentials(paths ...string) (claudeCredentials, error) {
	var tried []string
	var firstErr error
	for _, path := range paths {
		if path == "" {
			continue
		}
		data, err := os.ReadFile(path)
		if err != nil {
			tried = append(tried, path)
			continue
		}
		creds, err := parseClaudeCredentials(data)
		if err != nil {
			if firstErr == nil {
				firstErr = fmt.Errorf("%s: %w", path, err)
			}
			continue
		}
		return creds, nil
	}
	if firstErr != nil {
		return claudeCredentials{}, firstErr
	}
	return claudeCredentials{}, fmt.Errorf("no Claude OAuth credential found in %s", strings.Join(tried, ", "))
}

// defaultClaudeAuthPaths matches jcode's Anthropic account store first, then Claude Code's
// credentials file. Explicit flags remain under operator control.
func defaultClaudeAuthPaths() []string {
	home, err := os.UserHomeDir()
	if err != nil {
		return nil
	}
	return []string{
		filepath.Join(home, ".jcode", "auth.json"),
		filepath.Join(home, ".claude", ".credentials.json"),
	}
}

func claudeAuthPaths(explicit string) []string {
	var paths []string
	if strings.TrimSpace(explicit) != "" {
		paths = append(paths, explicit)
	}
	for _, path := range defaultClaudeAuthPaths() {
		if len(paths) == 0 || path != paths[len(paths)-1] {
			paths = append(paths, path)
		}
	}
	return paths
}

func parseClaudeCredentials(data []byte) (claudeCredentials, error) {
	var store struct {
		Accounts []struct {
			Label   string `json:"label"`
			Access  string `json:"access"`
			Expires int64  `json:"expires"`
		} `json:"anthropic_accounts"`
		Active string `json:"active_anthropic_account"`
		Legacy *struct {
			Access  string `json:"access"`
			Expires int64  `json:"expires"`
		} `json:"anthropic"`
		Claude *struct {
			AccessToken string  `json:"accessToken"`
			ExpiresAt   float64 `json:"expiresAt"`
		} `json:"claudeAiOauth"`
	}
	if err := json.Unmarshal(data, &store); err != nil {
		return claudeCredentials{}, fmt.Errorf("decode: %w", err)
	}
	if len(store.Accounts) > 0 {
		chosen := store.Accounts[0]
		for _, account := range store.Accounts {
			if account.Label == store.Active {
				chosen = account
				break
			}
		}
		return newClaudeCredentials(chosen.Access, chosen.Expires)
	}
	if store.Legacy != nil {
		return newClaudeCredentials(store.Legacy.Access, store.Legacy.Expires)
	}
	if store.Claude != nil {
		return newClaudeCredentials(store.Claude.AccessToken, int64(store.Claude.ExpiresAt))
	}
	return claudeCredentials{}, fmt.Errorf("no anthropic OAuth account found")
}

func newClaudeCredentials(token string, expires int64) (claudeCredentials, error) {
	token = strings.TrimSpace(token)
	if token == "" {
		return claudeCredentials{}, fmt.Errorf("stored Claude OAuth account has no access token")
	}
	creds := claudeCredentials{token: token}
	if expires > 0 {
		if expires > 1e12 {
			expires /= 1000
		}
		creds.hasExp = true
		creds.expires = time.Unix(expires, 0)
		if time.Until(creds.expires) <= 2*time.Minute {
			return claudeCredentials{}, fmt.Errorf("stored Claude OAuth token expires within 2 minutes; re-login in jcode")
		}
	}
	return creds, nil
}

type claudeSystemBlock struct {
	Type string `json:"type"`
	Text string `json:"text"`
}

// buildMessagesBody places the billing tag in system[0] and the real system prompt in
// system[1]. Fail-closed: an empty tag is a hard error, never unattributed traffic.
func buildMessagesBody(chat map[string]any, model string, stream bool) (map[string]any, error) {
	if strings.TrimSpace(oauthBillingTag) == "" {
		return nil, fmt.Errorf("oauth billing tag is empty; refusing unattributed Claude request")
	}
	systemText, messages := splitClaudeMessages(chat)
	system := []claudeSystemBlock{{Type: "text", Text: oauthBillingTag}}
	if systemText != "" {
		system = append(system, claudeSystemBlock{Type: "text", Text: systemText})
	}
	body := map[string]any{
		"model": model, "max_tokens": claudeMaxTokens(chat),
		"system": system, "messages": messages, "stream": stream,
	}
	if tools, ok := chat["tools"].([]any); ok && len(tools) > 0 {
		body["tools"] = claudeTools(tools)
	}
	return body, nil
}

func splitClaudeMessages(chat map[string]any) (string, []map[string]any) {
	var system []string
	var messages []map[string]any
	list, _ := chat["messages"].([]any)
	for _, raw := range list {
		message, ok := raw.(map[string]any)
		if !ok {
			continue
		}
		role, _ := message["role"].(string)
		text := claudeMessageText(message["content"])
		toolUses := claudeToolUses(message)
		if role == "system" || role == "developer" {
			if text != "" {
				system = append(system, text)
			}
			continue
		}
		if role != "assistant" {
			role = "user"
		}
		content := claudeContent(text, toolUses)
		if results := claudeToolResults(message); len(results) > 0 {
			if blocks, ok := content.([]any); ok {
				content = append(blocks, results...)
			} else if content != nil {
				content = append([]any{map[string]any{"type": "text", "text": content.(string)}}, results...)
			} else {
				content = results
			}
			role = "user"
		}
		if content == nil {
			continue
		}
		messages = append(messages, map[string]any{"role": role, "content": content})
	}
	if len(messages) == 0 {
		messages = []map[string]any{{"role": "user", "content": "continue"}}
	}
	return strings.Join(system, "\n\n"), mergeClaudeRoles(messages)
}

func claudeMessageText(content any) string {
	switch value := content.(type) {
	case string:
		return value
	case []any:
		var parts []string
		for _, raw := range value {
			part, ok := raw.(map[string]any)
			if !ok {
				continue
			}
			kind, _ := part["type"].(string)
			if kind == "text" || kind == "input_text" || kind == "output_text" {
				if text, ok := part["text"].(string); ok && text != "" {
					parts = append(parts, text)
				}
			}
		}
		return strings.Join(parts, "\n")
	default:
		return ""
	}
}

type claudeToolUse struct {
	ID    string
	Name  string
	Input any
}

func claudeToolUses(message map[string]any) []claudeToolUse {
	var uses []claudeToolUse
	list, _ := message["tool_calls"].([]any)
	for _, raw := range list {
		call, ok := raw.(map[string]any)
		if !ok {
			continue
		}
		function, _ := call["function"].(map[string]any)
		name, _ := function["name"].(string)
		var arguments any = map[string]any{}
		if rawArgs, ok := function["arguments"]; ok {
			if text, ok := rawArgs.(string); ok && strings.TrimSpace(text) != "" {
				var decoded any
				if json.Unmarshal([]byte(text), &decoded) == nil {
					arguments = decoded
				} else {
					arguments = text
				}
			} else {
				arguments = rawArgs
			}
		}
		id, _ := call["id"].(string)
		uses = append(uses, claudeToolUse{ID: id, Name: name, Input: arguments})
	}
	return uses
}

func claudeContent(text string, uses []claudeToolUse) any {
	if len(uses) == 0 {
		if text == "" {
			return nil
		}
		return text
	}
	blocks := make([]map[string]any, 0, len(uses)+1)
	if text != "" {
		blocks = append(blocks, map[string]any{"type": "text", "text": text})
	}
	for _, use := range uses {
		blocks = append(blocks, map[string]any{
			"type": "tool_use", "id": use.ID, "name": use.Name, "input": use.Input,
		})
	}
	return blocks
}

func claudeToolResults(message map[string]any) []any {
	var out []any
	if message["role"] != "tool" {
		return out
	}
	content := claudeMessageText(message["content"])
	id, _ := message["tool_call_id"].(string)
	out = append(out, map[string]any{
		"type": "tool_result", "tool_use_id": id, "content": content,
	})
	return out
}

// mergeClaudeRoles keeps the Messages API alternating-role contract. A chat tool result is
// emitted as a user turn, matching Anthropic's tool result role.
func mergeClaudeRoles(messages []map[string]any) []map[string]any {
	out := make([]map[string]any, 0, len(messages)+1)
	for _, message := range messages {
		role, _ := message["role"].(string)
		if len(out) > 0 && out[len(out)-1]["role"] == role {
			out[len(out)-1]["content"] = appendClaudeContent(out[len(out)-1]["content"], message["content"])
			continue
		}
		out = append(out, message)
	}
	if len(out) > 0 && out[0]["role"] != "user" {
		out = append([]map[string]any{{"role": "user", "content": "continue"}}, out...)
	}
	return out
}

func appendClaudeContent(existing, added any) any {
	part := claudeContentFromAny(added)
	if text, ok := existing.(string); ok {
		if addedText, ok := added.(string); ok {
			return text + "\n\n" + addedText
		}
		return append([]any{map[string]any{"type": "text", "text": text}}, part...)
	}
	if list, ok := existing.([]any); ok {
		return append(list, part...)
	}
	return added
}

func claudeContentFromAny(content any) []any {
	switch value := content.(type) {
	case string:
		return []any{map[string]any{"type": "text", "text": value}}
	case []any:
		return value
	default:
		return []any{content}
	}
}

func claudeTools(tools []any) []map[string]any {
	out := make([]map[string]any, 0, len(tools))
	for _, raw := range tools {
		entry, ok := raw.(map[string]any)
		if !ok {
			continue
		}
		function, ok := entry["function"].(map[string]any)
		if !ok {
			continue
		}
		name, _ := function["name"].(string)
		description, _ := function["description"].(string)
		tool := map[string]any{"name": name, "description": description}
		if schema, ok := function["parameters"]; ok && schema != nil {
			tool["input_schema"] = schema
		}
		out = append(out, tool)
	}
	return out
}

func claudeMaxTokens(chat map[string]any) int {
	if value, ok := chat["max_tokens"].(float64); ok && value >= 1 {
		if value > 32768 {
			return 32768
		}
		return int(value)
	}
	return 8192
}

// concurrencyLimiter is a bounded semaphore shared by every request using one credential.
type concurrencyLimiter struct {
	sem chan struct{}
}

func newConcurrencyLimiter(limit int) *concurrencyLimiter {
	if limit < 1 {
		limit = 1
	}
	return &concurrencyLimiter{sem: make(chan struct{}, limit)}
}

func (l *concurrencyLimiter) acquire(ctx context.Context) error {
	select {
	case l.sem <- struct{}{}:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

func (l *concurrencyLimiter) release() { <-l.sem }

func (c *Claude) open(ctx context.Context, payload map[string]any) (*http.Response, error) {
	if strings.TrimSpace(oauthBillingTag) == "" {
		return nil, fmt.Errorf("oauth billing tag is empty; refusing unattributed Claude request")
	}
	if err := c.limiter.acquire(ctx); err != nil {
		return nil, err
	}
	body, err := json.Marshal(payload)
	if err != nil {
		c.limiter.release()
		return nil, err
	}
	for attempt := 0; attempt < 4; attempt++ {
		req, err := http.NewRequestWithContext(ctx, http.MethodPost, claudeMessagesURL, bytes.NewReader(body))
		if err != nil {
			c.limiter.release()
			return nil, err
		}
		req.Header.Set("Authorization", "Bearer "+c.creds.token)
		req.Header.Set("anthropic-version", "2023-06-01")
		req.Header.Set("anthropic-beta", "oauth-2025-04-20")
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Accept", "application/json")
		req.Header.Set("User-Agent", "ocgo/"+c.Version)
		resp, err := c.Client.Do(req)
		if err != nil {
			c.limiter.release()
			return nil, err
		}
		if resp.StatusCode != http.StatusTooManyRequests {
			if resp.StatusCode < 200 || resp.StatusCode > 299 {
				detail, _ := io.ReadAll(io.LimitReader(resp.Body, 400))
				resp.Body.Close()
				c.limiter.release()
				return nil, fmt.Errorf("HTTP %d from messages API: %s", resp.StatusCode, string(detail))
			}
			return resp, nil
		}
		retryAfter := parseRetryAfter(resp.Header.Get("Retry-After"), time.Now())
		resp.Body.Close()
		if attempt == 3 {
			break
		}
		wait := time.Duration(1<<uint(attempt)) * time.Second
		if retryAfter > wait {
			wait = retryAfter
		}
		timer := time.NewTimer(wait)
		select {
		case <-ctx.Done():
			timer.Stop()
			c.limiter.release()
			return nil, ctx.Err()
		case <-timer.C:
		}
	}
	c.limiter.release()
	return nil, fmt.Errorf("messages API returned HTTP 429 after backoff")
}

// serveClaude answers a request from the Claude subscription. It reports false only when
// nothing was written to the client, so the next tier can still try.
func (s *Server) serveClaude(w http.ResponseWriter, r *http.Request, body []byte, streamWanted bool) bool {
	if s.Claude == nil {
		return false
	}
	var chat map[string]any
	if err := json.Unmarshal(body, &chat); err != nil {
		return false
	}
	model := s.Claude.Model
	if requested, ok := chat["model"].(string); ok && requested != "" {
		model = requested
	}
	payload, err := buildMessagesBody(chat, model, streamWanted)
	if err != nil {
		s.Logger.Printf("claude refused request: %v", err)
		return false
	}
	resp, err := s.Claude.open(r.Context(), payload)
	if err != nil {
		s.Logger.Printf("claude unavailable: %v", err)
		return false
	}
	defer resp.Body.Close()
	if streamWanted {
		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("x-ocgo-pool-fallback", model)
		w.WriteHeader(http.StatusOK)
		flusher, _ := w.(http.Flusher)
		if err := relayClaudeStream(resp.Body, chat, model, w, flusher); err != nil {
			s.Logger.Printf("claude stream failed: %v", err)
		}
		return true
	}
	var reply struct {
		Content []struct {
			Type  string          `json:"type"`
			Text  string          `json:"text"`
			ID    string          `json:"id"`
			Name  string          `json:"name"`
			Input json.RawMessage `json:"input"`
		} `json:"content"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&reply); err != nil {
		return false
	}
	message := map[string]any{"role": "assistant"}
	var text strings.Builder
	var toolCalls []map[string]any
	for _, block := range reply.Content {
		switch block.Type {
		case "text":
			text.WriteString(block.Text)
		case "tool_use":
			toolCalls = append(toolCalls, map[string]any{
				"id": block.ID, "type": "function",
				"function": map[string]any{
					"name": block.Name, "arguments": string(block.Input),
				},
			})
		}
	}
	message["content"] = text.String()
	if len(toolCalls) > 0 {
		message["tool_calls"] = toolCalls
	}
	finish := "stop"
	if len(toolCalls) > 0 {
		finish = "tool_calls"
	}
	s.writeJSON(w, http.StatusOK, map[string]any{
		"id": "chatcmpl-claude", "object": "chat.completion", "created": time.Now().Unix(),
		"model": model,
		"choices": []map[string]any{{
			"index": 0, "message": message, "finish_reason": finish,
		}},
	})
	return true
}

func relayClaudeStream(body io.Reader, chat map[string]any, model string, out io.Writer, flusher http.Flusher) error {
	emit := func(delta map[string]any, finish string) {
		chunk := map[string]any{
			"id": "chatcmpl-claude", "object": "chat.completion.chunk",
			"created": time.Now().Unix(), "model": model,
			"choices": []map[string]any{{"index": 0, "delta": delta, "finish_reason": finish}},
		}
		encoded, _ := json.Marshal(chunk)
		fmt.Fprintf(out, "data: %s\n\n", encoded)
		if flusher != nil {
			flusher.Flush()
		}
	}
	emit(map[string]any{"role": "assistant", "content": ""}, "")
	reader := bufio.NewReaderSize(body, 64*1024)
	toolIndex := 0
	for {
		line, readErr := reader.ReadBytes('\n')
		trimmed := bytes.TrimSpace(line)
		if bytes.HasPrefix(trimmed, []byte("data:")) {
			var event struct {
				Type  string `json:"type"`
				Delta struct {
					Type string `json:"type"`
					Text string `json:"text"`
				} `json:"delta"`
				ContentBlock struct {
					Type  string          `json:"type"`
					ID    string          `json:"id"`
					Name  string          `json:"name"`
					Input json.RawMessage `json:"input"`
				} `json:"content_block"`
				Index int `json:"index"`
				Error struct {
					Type    string `json:"type"`
					Message string `json:"message"`
				} `json:"error"`
			}
			if json.Unmarshal(bytes.TrimSpace(trimmed[5:]), &event) == nil {
				switch event.Type {
				case "content_block_delta":
					if event.Delta.Type == "text_delta" && event.Delta.Text != "" {
						emit(map[string]any{"content": event.Delta.Text}, "")
					}
				case "content_block_start":
					if event.ContentBlock.Type == "tool_use" {
						emit(map[string]any{"tool_calls": []map[string]any{{
							"index": toolIndex, "id": event.ContentBlock.ID, "type": "function",
							"function": map[string]any{"name": event.ContentBlock.Name, "arguments": ""},
						}}}, "")
						toolIndex++
					}
				case "message_stop":
					emit(map[string]any{}, "stop")
					io.WriteString(out, "data: [DONE]\n\n")
					if flusher != nil {
						flusher.Flush()
					}
					return nil
				case "error":
					return fmt.Errorf("messages API failed: %s %s", event.Error.Type, event.Error.Message)
				}
			}
		}
		if readErr != nil {
			emit(map[string]any{}, "stop")
			io.WriteString(out, "data: [DONE]\n\n")
			if flusher != nil {
				flusher.Flush()
			}
			if readErr == io.EOF {
				return nil
			}
			return readErr
		}
	}
}

// ClaudeUsage is a port-compatible usage source for `ocgo usage --provider claude`.
// It uses the stored OAuth token and the same beta header as the Messages bridge.
type ClaudeUsage struct {
	AuthPath string
	Client   *http.Client
}

func NewClaudeUsage(authPath string) *ClaudeUsage {
	return &ClaudeUsage{AuthPath: authPath, Client: &http.Client{Timeout: 20 * time.Second}}
}

func (c *ClaudeUsage) Usage(ctx context.Context, key ports.KeyRef) (domain.KeyUsage, error) {
	creds, err := readClaudeCredentials(claudeAuthPaths(c.AuthPath)...)
	if err != nil {
		return domain.KeyUsage{Name: key.Name, Provider: key.Provider, Err: err}, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, claudeUsageURL, nil)
	if err != nil {
		return domain.KeyUsage{Name: key.Name, Provider: key.Provider, Err: err}, err
	}
	req.Header.Set("Authorization", "Bearer "+creds.token)
	req.Header.Set("anthropic-beta", "oauth-2025-04-20")
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "ocgo/"+claudeVersion)
	resp, err := c.Client.Do(req)
	if err != nil {
		return domain.KeyUsage{Name: key.Name, Provider: key.Provider, Err: err}, err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		err = fmt.Errorf("HTTP %d from oauth usage", resp.StatusCode)
		return domain.KeyUsage{Name: key.Name, Provider: key.Provider, Err: err}, err
	}
	var payload struct {
		FiveHour struct {
			Utilization float64 `json:"utilization"`
			ResetsAt    string  `json:"resets_at"`
		} `json:"five_hour"`
		SevenDay struct {
			Utilization float64 `json:"utilization"`
			ResetsAt    string  `json:"resets_at"`
		} `json:"seven_day"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return domain.KeyUsage{Name: key.Name, Provider: key.Provider, Err: err}, err
	}
	windows := map[domain.WindowKind]domain.Window{
		domain.FiveHour: {Kind: domain.FiveHour, Used: payload.FiveHour.Utilization,
			ResetsAt: parseTime(payload.FiveHour.ResetsAt), Status: "ok"},
		domain.Weekly: {Kind: domain.Weekly, Used: payload.SevenDay.Utilization,
			ResetsAt: parseTime(payload.SevenDay.ResetsAt), Status: "ok"},
	}
	return domain.KeyUsage{Name: key.Name, Provider: key.Provider, Windows: windows}, nil
}

func parseTime(value string) time.Time {
	if value == "" {
		return time.Time{}
	}
	if t, err := time.Parse(time.RFC3339Nano, value); err == nil {
		return t.UTC()
	}
	if t, err := time.Parse(time.RFC3339, value); err == nil {
		return t.UTC()
	}
	return time.Time{}
}

// ClaudeModels lists the real ids from Anthropic's Messages-compatible model catalogue.
func (c *Claude) Models(ctx context.Context) ([]string, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, claudeModelsURL, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+c.creds.token)
	req.Header.Set("anthropic-beta", "oauth-2025-04-20")
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "ocgo/"+c.Version)
	resp, err := c.Client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		return nil, fmt.Errorf("HTTP %d from models API", resp.StatusCode)
	}
	var payload struct {
		Data []struct {
			ID string `json:"id"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return nil, err
	}
	ids := make([]string, 0, len(payload.Data))
	for _, model := range payload.Data {
		ids = append(ids, model.ID)
	}
	return ids, nil
}
