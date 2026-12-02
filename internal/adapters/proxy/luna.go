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

// Luna bridges Chat Completions to the ChatGPT/Codex Responses backend using the OAuth
// credential jcode already stores. It is the last resort when every pooled key is parked:
// tools and images are dropped, because the point is finishing the turn.
type Luna struct {
	AuthPath string
	Model    string
	Effort   string
	Client   *http.Client
}

const lunaURL = "https://chatgpt.com/backend-api/codex/responses"

// LoadLuna reads the stored credential and refuses to start with an expired token.
func LoadLuna(authPath, model string) (*Luna, error) {
	luna := &Luna{AuthPath: authPath, Model: model, Effort: "low",
		Client: &http.Client{Timeout: 5 * time.Minute}}
	creds, err := luna.credentials()
	if err != nil {
		return nil, err
	}
	if creds.expired {
		return nil, fmt.Errorf("stored Codex OAuth token expired; re-login in jcode")
	}
	return luna, nil
}

type lunaCredentials struct {
	label     string
	token     string
	accountID string
	expired   bool
}

func (l *Luna) credentials() (lunaCredentials, error) {
	data, err := os.ReadFile(l.AuthPath)
	if err != nil {
		return lunaCredentials{}, err
	}
	var store struct {
		Accounts []struct {
			Label     string  `json:"label"`
			Access    string  `json:"access_token"`
			AccountID string  `json:"account_id"`
			ExpiresAt float64 `json:"expires_at"`
		} `json:"openai_accounts"`
		Active string `json:"active_openai_account"`
	}
	if err := json.Unmarshal(data, &store); err != nil {
		return lunaCredentials{}, err
	}
	if len(store.Accounts) == 0 {
		return lunaCredentials{}, fmt.Errorf("no openai_accounts in %s", l.AuthPath)
	}
	chosen := store.Accounts[0]
	for _, account := range store.Accounts {
		if account.Label == store.Active {
			chosen = account
			break
		}
	}
	if chosen.Access == "" {
		return lunaCredentials{}, fmt.Errorf("stored account has no access_token")
	}
	expiry := chosen.ExpiresAt
	if expiry > 1e12 {
		expiry /= 1000 // stored in milliseconds
	}
	return lunaCredentials{
		label: chosen.Label, token: chosen.Access, accountID: chosen.AccountID,
		expired: expiry > 0 && time.Now().Unix() > int64(expiry),
	}, nil
}

// serveLuna synthesises an OpenAI-shaped answer from the Responses backend. It reports false
// only when nothing was written to the client, so the chain can still try another tier.
func (s *Server) serveLuna(_ *http.Request, w http.ResponseWriter, body []byte, streamWanted bool) bool {
	if s.Luna == nil {
		return false
	}
	var chat map[string]any
	if err := json.Unmarshal(body, &chat); err != nil {
		s.writeJSON(w, http.StatusBadRequest, map[string]any{"error": map[string]string{"message": "body is not JSON"}})
		return true
	}
	if streamWanted {
		resp, err := s.Luna.open(s.Luna.payload(chat))
		if err != nil {
			s.Logger.Printf("luna unavailable: %v", err)
			return false
		}
		defer resp.Body.Close()
		w.Header().Set("Content-Type", "text/event-stream")
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("x-ocgo-pool-fallback", s.Luna.Model)
		w.WriteHeader(http.StatusOK)
		flusher, _ := w.(http.Flusher)
		if err := s.Luna.relay(resp.Body, chat, w, flusher); err != nil {
			s.Logger.Printf("luna failed: %v", err)
		}
		return true
	}
	text, err := s.Luna.complete(chat)
	if err != nil {
		s.Logger.Printf("luna unavailable: %v", err)
		return false
	}
	s.writeJSON(w, http.StatusOK, map[string]any{
		"id": "chatcmpl-luna", "object": "chat.completion", "created": time.Now().Unix(),
		"model": chat["model"],
		"choices": []map[string]any{{
			"index":         0,
			"message":       map[string]any{"role": "assistant", "content": text},
			"finish_reason": "stop",
		}},
	})
	return true
}

func (l *Luna) payload(chat map[string]any) map[string]any {
	var instructions []string
	var input []map[string]any
	if messages, ok := chat["messages"].([]any); ok {
		for _, raw := range messages {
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
				instructions = append(instructions, text)
				continue
			}
			kind := "input_text"
			if role == "assistant" {
				kind = "output_text"
			}
			input = append(input, map[string]any{
				"type": "message", "role": role,
				"content": []map[string]any{{"type": kind, "text": text}},
			})
		}
	}
	if len(input) == 0 {
		input = []map[string]any{{"type": "message", "role": "user",
			"content": []map[string]any{{"type": "input_text", "text": "continue"}}}}
	}
	payload := map[string]any{
		"model": l.Model, "input": input, "stream": true, "store": false,
		"reasoning": map[string]any{"effort": l.Effort}, "include": []string{},
	}
	if len(instructions) > 0 {
		payload["instructions"] = strings.Join(instructions, "\n\n")
	}
	return payload
}

func messageText(content any) string {
	switch value := content.(type) {
	case string:
		return value
	case []any:
		var parts []string
		for _, raw := range value {
			if part, ok := raw.(map[string]any); ok {
				if text, ok := part["text"].(string); ok && text != "" {
					parts = append(parts, text)
				}
			}
		}
		return strings.Join(parts, " ")
	default:
		return ""
	}
}

func (l *Luna) open(payload map[string]any) (*http.Response, error) {
	creds, err := l.credentials()
	if err != nil {
		return nil, err
	}
	if creds.expired {
		return nil, fmt.Errorf("Codex OAuth token expired")
	}
	body, err := json.Marshal(payload)
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequest(http.MethodPost, lunaURL, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+creds.token)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "text/event-stream")
	req.Header.Set("OpenAI-Beta", "responses=experimental")
	req.Header.Set("originator", "ocgo")
	if creds.accountID != "" {
		req.Header.Set("chatgpt-account-id", creds.accountID)
	}
	resp, err := l.Client.Do(req)
	if err != nil {
		return nil, err
	}
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		detail, _ := io.ReadAll(io.LimitReader(resp.Body, 400))
		resp.Body.Close()
		return nil, fmt.Errorf("HTTP %d from responses backend: %s", resp.StatusCode, string(detail))
	}
	return resp, nil
}

// stream forwards the Responses SSE as Chat Completions chunks.
func (l *Luna) stream(chat map[string]any, out io.Writer, flusher http.Flusher) error {
	resp, err := l.open(l.payload(chat))
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	return l.relay(resp.Body, chat, out, flusher)
}

// relay converts an already-open Responses event stream into Chat Completions chunks.
func (l *Luna) relay(body io.Reader, chat map[string]any, out io.Writer, flusher http.Flusher) error {
	model, _ := chat["model"].(string)
	if model == "" {
		model = l.Model
	}
	emit := func(delta map[string]any, finish string) {
		chunk := map[string]any{
			"id": "chatcmpl-luna", "object": "chat.completion.chunk",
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
				Delta string `json:"delta"`
			}
			if json.Unmarshal(bytes.TrimSpace(trimmed[5:]), &event) == nil {
				switch event.Type {
				case "response.output_text.delta":
					if event.Delta != "" {
						emit(map[string]any{"content": event.Delta}, "")
					}
				case "response.completed", "response.incomplete":
					emit(map[string]any{}, "stop")
					io.WriteString(out, "data: [DONE]\n\n")
					if flusher != nil {
						flusher.Flush()
					}
					return nil
				case "response.failed", "error":
					return fmt.Errorf("responses backend failed: %s", string(trimmed[:min(len(trimmed), 240)]))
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

// complete drains the stream into one text answer.
func (l *Luna) complete(chat map[string]any) (string, error) {
	resp, err := l.open(l.payload(chat))
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	var text strings.Builder
	reader := bufio.NewReaderSize(resp.Body, 64*1024)
	for {
		line, readErr := reader.ReadBytes('\n')
		trimmed := bytes.TrimSpace(line)
		if bytes.HasPrefix(trimmed, []byte("data:")) {
			var event struct {
				Type  string `json:"type"`
				Delta string `json:"delta"`
			}
			if json.Unmarshal(bytes.TrimSpace(trimmed[5:]), &event) == nil &&
				event.Type == "response.output_text.delta" {
				text.WriteString(event.Delta)
			}
		}
		if readErr != nil {
			if readErr == io.EOF {
				return text.String(), nil
			}
			return text.String(), readErr
		}
	}
}
