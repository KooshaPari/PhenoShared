package domain

import "testing"

// A retired free id must never reach the alias candidate set, otherwise a session pinned to
// it fails every turn with ModelDeprecated.
func TestFreeModelIDsExcludesRetiredModels(t *testing.T) {
	got := FreeModelIDs([]string{"longcat-2.5-free", "hy4-flash-free", "beam-free"})
	for _, id := range got {
		if id == "longcat-2.5-free" {
			t.Fatalf("retired model leaked into candidates: %v", got)
		}
	}
	if len(got) != 2 {
		t.Fatalf("want two live free models, got %v", got)
	}
}

func TestIsRetiredModelIsExact(t *testing.T) {
	if !IsRetiredModel("longcat-2.5-free") {
		t.Fatal("longcat-2.5-free must be retired")
	}
	if IsRetiredModel("longcat-2.5") {
		t.Fatal("the replacement must not be retired")
	}
}
