package proxy

import (
	"math/rand"
	"testing"
	"time"

	"ocgo/internal/ports"
)

// readyServer gives both pooled families one usable key and a seeded placement RNG so chain
// ordering is predictable.
func readyServer(t *testing.T) *Server {
	t.Helper()
	server := New(nil)
	server.Pools["ocgo"].Sync([]ports.KeyRef{{Name: "OC_A_API_KEY", Value: "oc_sk_a"}})
	server.Pools["minimax"].Sync([]ports.KeyRef{{Name: "MINIMAX_A_API_KEY", Value: "mm_a"}})
	server.placeRN = rand.New(rand.NewSource(9))
	return server
}

func tierNames(tiers []tier) []string {
	names := make([]string, 0, len(tiers))
	for _, step := range tiers {
		names = append(names, step.name)
	}
	return names
}

func TestPinnedSessionStaysOnProviderAtCap(t *testing.T) {
	server := readyServer(t)
	// ocgo is at its cap of 3 active sessions.
	for _, session := range []string{"s1", "s2", "s3"} {
		server.Sticky.PinProvider(session, "ocgo")
		server.Sticky.PinKey(session, "deadbeef")
	}
	// A fourth session that is already pinned to ocgo must not be moved.
	server.Sticky.PinProvider("pinned", "ocgo")

	names := tierNames(server.tiers("ocgo", "pinned", ""))
	if len(names) == 0 || names[0] != "ocgo" {
		t.Fatalf("pinned session moved off a capped provider: %v", names)
	}
	if got := server.Sticky.Provider("pinned"); got != "ocgo" {
		t.Errorf("provider pin changed to %q, want ocgo", got)
	}

	// A new session must not land on the capped provider.
	names = tierNames(server.tiers("ocgo", "fresh", ""))
	if len(names) == 0 || names[0] != "minimax" {
		t.Fatalf("new session ignored the cap: %v", names)
	}
}

func TestNewSessionUsesPlacementWhenCapacityExists(t *testing.T) {
	server := readyServer(t)
	// Only ocgo is pinned once, so both providers have room under the cap.
	server.Sticky.PinProvider("s1", "ocgo")

	seen := map[string]int{}
	for i := 0; i < 40; i++ {
		session := "new" + string(rune('a'+i%26))
		names := tierNames(server.tiers("ocgo", session, ""))
		if len(names) == 0 {
			t.Fatal("expected a tier chain")
		}
		seen[names[0]]++
	}
	// Placement spreads, but every chain still contains both families as fallbacks.
	if seen["ocgo"]+seen["minimax"] != 40 {
		t.Errorf("unexpected head tiers: %v", seen)
	}
	if seen["minimax"] == 0 || seen["ocgo"] == 0 {
		t.Errorf("placement did not spread across providers: %v", seen)
	}
}

func TestPlacementFallsBackToPriorityWhenAllCapped(t *testing.T) {
	server := readyServer(t)
	for _, provider := range []string{"ocgo", "minimax"} {
		for i := 0; i < server.SessionCap; i++ {
			server.Sticky.PinProvider(provider+"-"+string(rune('0'+i)), provider)
		}
	}
	// No capacity anywhere: the chain keeps its priority order rather than failing.
	names := tierNames(server.tiers("ocgo", "overflow", ""))
	if len(names) == 0 || names[0] != "ocgo" {
		t.Errorf("all-capped chain = %v, want plain priority order", names)
	}
}

func TestActiveByProviderCountsFreshPinsOnly(t *testing.T) {
	// A real TTL, not 1: the argument is a time.Duration, so NewSticky(1) is a one-nanosecond
	// lifetime and every pin expires before it can be counted.
	sticky := NewSticky(time.Hour)
	sticky.PinProvider("a", "ocgo")
	sticky.PinProvider("b", "ocgo")
	sticky.PinProvider("c", "minimax")
	if got := sticky.ActiveByProvider(); got["ocgo"] != 2 || got["minimax"] != 1 {
		t.Errorf("active counts = %v, want ocgo:2 minimax:1", got)
	}
	// No pin: not counted.
	if got := sticky.ActiveByProvider(); got[""] != 0 {
		t.Errorf("unpinned entries must not count: %v", got)
	}
}
