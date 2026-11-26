package domain

import (
	"math/rand"
	"testing"
)

func TestPlaceUnderCapPicksEligible(t *testing.T) {
	providers := []Provider{
		{Name: "ocgo", Active: 0, Usable: true},
		{Name: "minimax", Active: 2, Usable: true},
	}
	got, ok := Place(providers, 3, rand.New(rand.NewSource(1)))
	if !ok {
		t.Fatal("expected a placement when both providers are under the cap")
	}
	if got != "ocgo" && got != "minimax" {
		t.Errorf("placed on %q, want one of ocgo/minimax", got)
	}
}

func TestPlaceAtCapSkipsFullProvider(t *testing.T) {
	providers := []Provider{
		{Name: "ocgo", Active: 3, Usable: true}, // exactly at cap: no new session
		{Name: "minimax", Active: 2, Usable: true},
	}
	for i := 0; i < 20; i++ {
		got, ok := Place(providers, 3, rand.New(rand.NewSource(int64(i))))
		if !ok || got != "minimax" {
			t.Fatalf("with ocgo at cap place = %q,%v; want minimax,true", got, ok)
		}
	}
}

func TestPlaceAllAtCapReturnsNone(t *testing.T) {
	providers := []Provider{
		{Name: "ocgo", Active: 3, Usable: true},
		{Name: "minimax", Active: 5, Usable: true},
	}
	if got, ok := Place(providers, 3, rand.New(rand.NewSource(1))); ok || got != "" {
		t.Errorf("all at cap should yield no placement, got %q,%v", got, ok)
	}
}

func TestPlaceSkipsUnusableAndEmpty(t *testing.T) {
	providers := []Provider{
		{Name: "", Active: 0, Usable: true},
		{Name: "ocgo", Active: 0, Usable: false},
		{Name: "minimax", Active: 1, Usable: true},
	}
	if got, ok := Place(providers, 3, rand.New(rand.NewSource(3))); !ok || got != "minimax" {
		t.Errorf("place = %q,%v; want minimax,true", got, ok)
	}
	if _, ok := Place(nil, 3, nil); ok {
		t.Error("no providers should not place")
	}
}

func TestPlaceDefaultCap(t *testing.T) {
	providers := []Provider{{Name: "ocgo", Active: 3, Usable: true}}
	if _, ok := Place(providers, 0, rand.New(rand.NewSource(1))); ok {
		t.Error("cap <= 0 should fall back to DefaultSessionCap (3) and reject a full provider")
	}
}

func TestPlaceDeterministicUnderInjectedRand(t *testing.T) {
	providers := []Provider{
		{Name: "a", Usable: true},
		{Name: "b", Usable: true},
		{Name: "c", Usable: true},
	}
	first := rand.New(rand.NewSource(42))
	second := rand.New(rand.NewSource(42))
	for i := 0; i < 50; i++ {
		a, okA := Place(providers, 3, first)
		b, okB := Place(providers, 3, second)
		if a != b || okA != okB {
			t.Fatalf("step %d diverged: %q,%v vs %q,%v", i, a, okA, b, okB)
		}
	}
}

func TestPlaceSpreadsAcrossProviders(t *testing.T) {
	providers := []Provider{
		{Name: "a", Usable: true},
		{Name: "b", Usable: true},
	}
	rng := rand.New(rand.NewSource(7))
	counts := map[string]int{}
	for i := 0; i < 400; i++ {
		name, ok := Place(providers, 3, rng)
		if !ok {
			t.Fatal("expected a placement")
		}
		counts[name]++
	}
	// Uniform over two candidates: both must be reached and neither may dominate wildly.
	if counts["a"] < 120 || counts["b"] < 120 {
		t.Errorf("placement is not spread: %v", counts)
	}
}
