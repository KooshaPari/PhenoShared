package proxy

import (
	"context"
	"encoding/json"
	"reflect"
	"testing"
	"time"

	"ocgo/internal/ports"
)

func TestSessionIDPrefersHeaderThenFirstUserMessage(t *testing.T) {
	body := []byte(`{"messages":[{"role":"system","content":"s"},{"role":"user","content":"hello there"}]}`)
	header := func(name string) string {
		if name == "x-session-id" {
			return "abc"
		}
		return ""
	}
	if got := SessionID(header, body); got == "" || got[:2] != "h:" {
		t.Errorf("header session = %q, want an h: hash", got)
	}
	none := func(string) string { return "" }
	got := SessionID(none, body)
	if got == "" || got[:2] != "m:" {
		t.Fatalf("message session = %q, want an m: hash", got)
	}
	// The same conversation must hash the same on every turn.
	if again := SessionID(none, body); again != got {
		t.Errorf("message hash is not stable: %q vs %q", got, again)
	}
}

func TestSessionIDNoData(t *testing.T) {
	none := func(string) string { return "" }
	if got := SessionID(none, []byte(`{"messages":[]}`)); got != "" {
		t.Errorf("no user message should yield no session, got %q", got)
	}
	if got := SessionID(none, []byte("not json")); got != "" {
		t.Errorf("bad body should yield no session, got %q", got)
	}
}

func TestStickyPinsModelPerSessionAndRotates(t *testing.T) {
	sticky := NewSticky(time.Hour)
	candidates := []string{"beam-free", "hy4-flash-free", "iceman-contributor-free"}

	first := sticky.Model("s1", "free", candidates)
	if first != candidates[0] {
		t.Fatalf("initial alias candidate = %q, want deterministic first candidate %q", first, candidates[0])
	}
	sticky.PinModel("s1", first)
	if again := sticky.Model("s1", "free", candidates); again != first {
		t.Errorf("successful model pin moved within a session: %q then %q", first, again)
	}
	if next := sticky.Model("s2", "free", candidates); next != candidates[0] {
		t.Errorf("separate session alias candidate = %q, want %q", next, candidates[0])
	}
}

func TestStickySingleCandidateIsPassThrough(t *testing.T) {
	sticky := NewSticky(time.Hour)
	if got := sticky.Model("s", "free", []string{"beam-free"}); got != "beam-free" {
		t.Errorf("single candidate = %q, want beam-free", got)
	}
	if got := sticky.Model("s", "free", nil); got != "free" {
		t.Errorf("no candidates should return the request unchanged, got %q", got)
	}
}

func TestStickyKeyPinAndTTL(t *testing.T) {
	sticky := NewSticky(20 * time.Millisecond)
	usable := func(id string) bool { return id == "k1" }
	if got := sticky.Key("", usable); got != "" {
		t.Errorf("anonymous session should not pin, got %q", got)
	}
	sticky.PinKey("s", "k1")
	if got := sticky.Key("s", usable); got != "k1" {
		t.Errorf("pinned key = %q, want k1", got)
	}
	// A key that went on cooldown must not be returned.
	if got := sticky.Key("s", func(string) bool { return false }); got != "" {
		t.Errorf("unusable key = %q, want empty re-pin", got)
	}
	sticky.PinKey("s2", "k1")
	time.Sleep(30 * time.Millisecond)
	if got := sticky.Key("s2", usable); got != "" {
		t.Errorf("expired pin = %q, want empty", got)
	}
}

func TestStickyKeyLookupPreservesModelAndProviderPins(t *testing.T) {
	sticky := NewSticky(time.Hour)
	candidates := []string{"model-one:free", "model-two:free"}
	model := sticky.Model("session", "free", candidates)
	sticky.PinProvider("session", "openrouter")
	if got := sticky.Key("session", func(string) bool { return false }); got != "" {
		t.Fatalf("unassigned key lookup = %q, want empty", got)
	}
	if got := sticky.Model("session", "free", candidates); got != model {
		t.Fatalf("model pin lost during first key lookup: got %q, want %q", got, model)
	}
	if got := sticky.Provider("session"); got != "openrouter" {
		t.Fatalf("provider pin lost during first key lookup: got %q", got)
	}
	sticky.PinKey("session", "unavailable-key")
	if got := sticky.Key("session", func(string) bool { return false }); got != "" {
		t.Fatalf("unavailable key lookup = %q, want empty", got)
	}
	if got := sticky.Model("session", "free", candidates); got != model {
		t.Fatalf("model pin lost while repinning key: got %q, want %q", got, model)
	}
	if got := sticky.Provider("session"); got != "openrouter" {
		t.Fatalf("provider pin lost while repinning key: got %q", got)
	}
}

func TestFreeAliasCandidatesOnlyForAlias(t *testing.T) {
	server := New(nil)
	server.FreeModels = []string{"iceman-contributor-free", "iceman-contributor-free", "beam-free", "hy4-flash"}
	if got := server.FreeAliasCandidates(context.Background(), "ocgo", "gpt-6-astra"); got != nil {
		t.Errorf("a concrete model must pass through, got %v", got)
	}
	got := server.FreeAliasCandidates(context.Background(), "ocgo", "free")
	want := []string{"iceman-contributor-free"} // ocgo alias resolves -free candidates; beam-free/hy4-flash are not -free approved candidates
	if !reflect.DeepEqual(got, want) {
		t.Errorf("free alias = %v, want %v", got, want)
	}
	if got := server.FreeAliasCandidates(context.Background(), "ocgo", "free-any"); len(got) != 1 || got[0] != "iceman-contributor-free" {
		t.Errorf("free-any alias = %v, want [iceman-contributor-free]", got)
	}
}

func TestFreeAliasNoData(t *testing.T) {
	server := New(nil)
	// No configured list and no keys: discovery cannot run, so the alias stays unresolved.
	if got := server.FreeAliasCandidates(context.Background(), "ocgo", "free"); len(got) != 0 {
		t.Errorf("alias with no data = %v, want none", got)
	}
}

func TestChainOrderAndEmptyPoolDropout(t *testing.T) {
	server := New(nil)
	server.Pools["ocgo"].Sync([]ports.KeyRef{{Name: "OC_A_API_KEY", Value: "oc_sk_a"}})
	server.Pools["minimax"].Sync(nil)
	server.Luna = &Luna{Model: "gpt-6-luna"}

	var names []string
	for _, step := range server.chain("ocgo") {
		names = append(names, step.name)
	}
	// minimax has no keys, so it drops out; luna is the only remaining tier.
	want := []string{"ocgo", "luna"}
	if !reflect.DeepEqual(names, want) {
		t.Errorf("chain = %v, want %v", names, want)
	}
}

func TestChainNoData(t *testing.T) {
	server := New(nil)
	server.Priority = nil
	if got := server.chain("ocgo"); len(got) != 0 {
		t.Errorf("empty pools and no bridges should yield no tiers, got %d", len(got))
	}
}

func TestRewriteModelAndModelOf(t *testing.T) {
	body := []byte(`{"model":"free","messages":[]}`)
	out, ok := RewriteModel(body, "beam-free")
	if !ok {
		t.Fatal("rewrite failed")
	}
	if got := ModelOf(out); got != "beam-free" {
		t.Errorf("model = %q, want beam-free", got)
	}
	if got := ModelOf([]byte("nope")); got != "" {
		t.Errorf("bad body model = %q, want empty", got)
	}
	for _, fragment := range []string{`"messages":[]`} {
		var payload map[string]json.RawMessage
		if err := json.Unmarshal(out, &payload); err != nil {
			t.Fatal(err)
		}
		if _, ok := payload["messages"]; !ok {
			t.Errorf("rewrite dropped %s", fragment)
		}
	}
}
