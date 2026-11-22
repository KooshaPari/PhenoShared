package proxy

import (
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"time"
)

// Claude bridges Chat Completions to the Anthropic Messages API using the Claude Code login
// stored in ~/.claude/.credentials.json. It is the cheap intermediate fallback: a real
// subscription session, low effort, and much cheaper than the Codex/Luna bridge.
type Claude struct {
	AuthPath string
	Model    string
	Effort   string
	Client   *http.Client
}

const claudeURL = "https://api.anthropic.com/v1/messages"

// LoadClaude reads the stored Claude Code credential and refuses to start when it is absent
// or already expired.
func LoadClaude(authPath, model string) (*Claude, error) {
	cred := &Claude{
		AuthPath: authPath,
		Model:    model,
		Effort:   "low",
		Client:   &http.Client{Timeout: 5 * time.Minute},
	}
	state, err := cred.credentials()
	if err != nil {
		return nil, err
	}
	if state.expired {
		return nil, fmt.Errorf("stored Claude Code token expired; re-login in Claude Code")
	}
	return cred, nil
}

type claudeCredentials struct {
	token     string
	expired   bool
	hasExpiry bool
}

func (c *Claude) credentials() (claudeCredentials, error) {
	data, err := os.ReadFile(c.AuthPath)
	if err != nil {
		return claudeCredentials{}, err
	}
	var store struct {
		OAuth *struct {
			AccessToken string  `json:"accessToken"`
			ExpiresAt   float64 `json:"expiresAt"`
		} `json:"claudeAiOauth"`
	}
	if err := json.Unmarshal(data, &store); err != nil {
		return claudeCredentials{}, err
	}
	if store.OAuth == nil || store.OAuth.AccessToken == "" {
		return claudeCredentials{}, fmt.Errorf("no claudeAiOauth.accessToken in %s", c.AuthPath)
	}
	expiry := store.OAuth.ExpiresAt
	if expiry > 1e12 {
		expiry /= 1000 // stored in milliseconds
	}
	state := claudeCredentials{token: store.OAuth.AccessToken}
	if expiry > 0 {
		state.hasExpiry = true
		state.expired = time.Now().Unix() > int64(expiry)
	}
	return state, nil
}

// payload converts a Chat Completions body into an Anthropic Messages body. System and
// developer messages become the top-level system prompt; tool calls are dropped so the turn
// still completes.
func (c *Claude) payload(chat map[string]any, stream bool) map[string]any {
	var system []string
	var messages []map[string]any
	if list, ok := chat["messages"].([]any); ok {
		for _, raw := range list {
			message, ok := raw.(map[string]any)
			if !ok {
				continue
			}
			role, _ := message["role"].(string)
			text := messageText(message["content"])
			if text == "" {
				continue
			}
			if role == "system" || role == "developer" {
				system = append(system, text)
				continue
			}
			if role != "assistant" {
				role = "user"
			}
			messages = append(messages, map[string]any{"role": role, "content": text})
		}
	}
	if len(messages) == 0 {
		messages = []map[string]any{{"role": "user", "content": "continue"}}
	}
	// The API requires alternating roles starting with user; merge duplicate neighbours.
	messages = mergeRoles(messages)
	body := map[string]any{
		"model":      c.Model,
		"max_tokens": maxTokens(chat),
		"messages":   messages,
		"stream":     stream,
	}
	if len(system) > 0 {
		body["system"] = strings.Join(system, "\n\n")
	}
	return body
}

// mergeRoles collapses consecutive same-role messages, which the Anthropic API rejects.
func mergeRoles(messages []map[string]any) []map[string]any {
	out := make([]map[string]any, 0, len(messages))
	for _, message := range messages {
		if len(out) > 0 && out[len(out)-1]["role"] == message["role"] {
			out[len(out)-1]["content"] = out[len(out)-1]["content"].(string) + "\n\n" + message["content"].(string)
			continue
		}
		out = append(out, message)
	}
	if out[0]["role"] != "user" {
		out = append([]map[string]any{{"role": "user", "content": "continue"}}, out...)
	}
	return out
}

func maxTokens(chat map[string]any) int {
	if value, ok := chat["max_tokens"].(float64); ok && value >= 1 {
		if value > 32768 {
			return 32768
		}
		return int(value)
	}
	return 8192
}

func (c *Claude) open(payload map[string]any) (*http.Response, error) {
	cred, err := c.credentials()
	if err != nil {
		return nil, err
	}
	if cred.expired {
		return nil, fmt.Errorf("Claude Code token expired")
	}
	body, err := json.Marshal(payload)
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequest(http.MethodPost, claudeURL, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+cred.token)
	req.Header.Set("anthropic-version", "2023-06-01")
	req.Header.Set("anthropic-beta", "oauth-2025-04-20")
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "text/event-stream")
	resp, err := c.Client.Do(req)
	if err != nil {
		return nil, err
	}
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		detail, _ := io.ReadAll(io.LimitReader(resp.Body, 400))
		resp.Body.Close()
		return nil, fmt.Errorf("HTTP %d from messages API: %s", resp.StatusCode, string(detail))
	}
	return resp, nil
}

// stream relays Anthropic SSE as Chat Completions chunks.
func (c *Claude) stream(chat map[string]any, out io.Writer, flusher http.Flusher) error {
	resp, err := c.open(c.payload(chat, true))
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	return c.relay(resp.Body, out, flusher)
}

// relay converts an already-open Messages event stream into Chat Completions chunks.
func (c *Claude) relay(body io.Reader, out io.Writer, flusher http.Flusher) error {
	model := c.Model
	emit := func(delta map[string]any, finish string) {
		chunk := map[string]any{
			"id": "chatcmpl-haiku", "object": "chat.completion.chunk",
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
			if readErr == io.EOF {
				return nil
			}
			return readErr
		}
	}
}

// complete drains a non-streaming Messages response into one text answer.
func (c *Claude) complete(chat map[string]any) (string, error) {
	resp, err := c.open(c.payload(chat, false))
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	var reply struct {
		Content []struct {
			Type string `json:"type"`
			Text string `json:"text"`
		} `json:"content"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&reply); err != nil {
		return "", err
	}
	var text strings.Builder
	for _, block := range reply.Content {
		if block.Type == "text" {
			text.WriteString(block.Text)
		}
	}
	return text.String(), nil
}

// serveHaiku answers a request from the Claude Code login. It reports false only when it made
// no commitment to the client, so the chain can move on to the next last resort.
func (s *Server) serveHaiku(w http.ResponseWriter, body []byte, streamWanted bool) bool {
	if s.Haiku == nil {
		return false
	}
	var chat map[string]any
	if err := json.Unmarshal(body, &chat); err != nil {
		s.writeJSON(w, http.StatusBadRequest, map[string]any{"error": map[string]string{"message": "body is not JSON"}})
		return true
	}
	if streamWanted {
		resp, err := s.Haiku.open(s.Haiku.payload(chat, true))
		if err != nil {
			s.Logger.Printf("haiku unavailable: %v", err)
			return false
		}
		defer resp.Body.Close()
		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("x-ocgo-pool-fallback", s.Haiku.Model)
		w.WriteHeader(http.StatusOK)
		flusher, _ := w.(http.Flusher)
		if err := s.Haiku.relay(resp.Body, w, flusher); err != nil {
			s.Logger.Printf("haiku stream failed: %v", err)
		}
		return true
	}
	text, err := s.Haiku.complete(chat)
	if err != nil {
		s.Logger.Printf("haiku unavailable: %v", err)
		return false
	}
	s.writeJSON(w, http.StatusOK, map[string]any{
		"id": "chatcmpl-haiku", "object": "chat.completion", "created": time.Now().Unix(),
		"model": s.Haiku.Model,
		"choices": []map[string]any{{
			"index":         0,
			"message":       map[string]any{"role": "assistant", "content": text},
			"finish_reason": "stop",
		}},
	})
	return true
}
