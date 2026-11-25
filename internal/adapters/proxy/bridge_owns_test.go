package proxy

import "testing"

// A non-Claude model must never be offered to the Claude bridge. Before this rule, a MiniMax
// id reached the Claude messages API, got a 404, and fell through to Luna, which answered as
// the wrong provider.
func TestBridgeOwnsRejectsNonClaudeForClaude(t *testing.T) {
	s := &Server{}
	if s.bridgeOwns("claude", "MiniMax-M3.1-Flash") {
		t.Fatal("claude bridge must not own a MiniMax id")
	}
	if s.bridgeOwns("claude", "deepseek-v4.1-flash") {
		t.Fatal("claude bridge must not own an ocgo id")
	}
	if !s.bridgeOwns("claude", "claude-haiku-5-5") {
		t.Fatal("claude bridge must own a claude id")
	}
}

func TestBridgeOwnsLunaIsGenericFallback(t *testing.T) {
	s := &Server{}
	if !s.bridgeOwns("luna", "MiniMax-M3.1-Flash") {
		t.Fatal("luna is the last resort and must stay unrestricted")
	}
	if !s.bridgeOwns("luna", "") {
		t.Fatal("empty model must be allowed through")
	}
}
