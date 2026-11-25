package proxy

import "testing"

func TestStripProviderPrefix(t *testing.T) {
	// Route-pinned names lose their provider prefix; bare ids are untouched.
	cases := map[string]string{
		"ocgo-pool:deepseek-v4.1-flash":     "deepseek-v4.1-flash",
		"ocgo:hy4-flash-free":               "hy4-flash-free",
		"minimax:MiniMax-M3.1-Flash":        "MiniMax-M3.1-Flash",
		"minimax-direct:MiniMax-M3.1-Flash": "MiniMax-M3.1-Flash",
		"kcode:deepseek-v4.1-flash":         "deepseek-v4.1-flash",
		"deepseek-v4.1-flash":               "deepseek-v4.1-flash",
		"llama3:8b":                         "llama3:8b",  // unknown prefix, real colon id
		"ocgo-pool:":                        "ocgo-pool:", // no model after the prefix
		":model":                            ":model",     // no provider before the prefix
	}
	for input, want := range cases {
		if got := StripProviderPrefix(input); got != want {
			t.Errorf("StripProviderPrefix(%q) = %q, want %q", input, got, want)
		}
	}
}
