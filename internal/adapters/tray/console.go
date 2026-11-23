package tray

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"os/exec"
	"runtime"
	"strings"
	"time"
)

// consoleSession asks the running console for a single-use browser session and opens it.
//
// The tray never handles the token in a URL: it reads the 0600 token file, authenticates the
// mint request with it, and hands the browser a code that works once and expires in minutes.
// A console that is not running is reported, not guessed at.
func consoleSession(base, tokenPath string) error {
	if base == "" {
		return fmt.Errorf("no console URL configured")
	}
	token, err := readToken(tokenPath)
	if err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	request, err := http.NewRequestWithContext(ctx, http.MethodPost,
		strings.TrimRight(base, "/")+"/api/bootstrap", nil)
	if err != nil {
		return err
	}
	request.Header.Set("Authorization", "Bearer "+token)
	response, err := http.DefaultClient.Do(request)
	if err != nil {
		return fmt.Errorf("console is not answering at %s (start it with: ocgo console): %w", base, err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return fmt.Errorf("console refused the session: %s", response.Status)
	}
	var body struct {
		URL string `json:"url"`
	}
	if err := json.NewDecoder(response.Body).Decode(&body); err != nil {
		return fmt.Errorf("console session: %w", err)
	}
	if body.URL == "" {
		return fmt.Errorf("console returned no session URL")
	}
	return openBrowser(body.URL)
}

func readToken(path string) (string, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return "", fmt.Errorf("read console token %s: %w", path, err)
	}
	token := strings.TrimSpace(string(data))
	if token == "" {
		return "", fmt.Errorf("console token file %s is empty", path)
	}
	return token, nil
}

// openBrowser hands the URL to the platform's default browser.
func openBrowser(target string) error {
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
