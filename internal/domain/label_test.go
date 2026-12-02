package domain

import "testing"

func TestDeriveLabel(t *testing.T) {
	tests := []struct {
		name string
		key  string
		want Label
	}{
		{"oc icloud", "OC_ICLOUD_API_KEY", Label{"OpenCode Go", "Icloud", "an API key"}},
		{"oc gmaildef", "OC_GMAILDEF_API_KEY", Label{"OpenCode Go", "Gmaildef", "an API key"}},
		{"oc gmail2", "OC_GMAIL2_API_KEY", Label{"OpenCode Go", "Gmail2", "an API key"}},
		{"oc ko", "OC_KO_API_KEY", Label{"OpenCode Go", "Ko", "an API key"}},
		{"opencode pool", "OPENCODE_GO_POOL_KEY", Label{"OpenCode Go", "Pool", "a pool key"}},
		{"opencode bare", "OPENCODE_GO_API_KEY", Label{"OpenCode Go", "(none)", "an API key"}},
		{"minimax bare", "MINIMAX_API_KEY", Label{"MiniMax", "(none)", "an API key"}},
		{"minimax middle", "MINIMAX_RAM_API_KEY", Label{"MiniMax", "Ram", "an API key"}},
		{"unknown prefix", "ANTHROPIC_FOO_API_KEY", Label{"Anthropic", "Foo", "an API key"}},
		{"unknown no underscore", "WEIRDTOKEN", Label{"Weirdtoken", "(none)", "a key"}},
		{"lowercase accepted", "oc_icloud_api_key", Label{"OpenCode Go", "Icloud", "an API key"}},
		{"empty", "", Label{"Unknown", "(none)", "a key"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := DeriveLabel(tt.key); got != tt.want {
				t.Errorf("DeriveLabel(%q) = %+v, want %+v", tt.key, got, tt.want)
			}
		})
	}
}
