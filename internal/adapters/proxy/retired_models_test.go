package proxy

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"

	"ocgo/internal/ports"
)

// The retired-model filter must hold on every path that can produce a free alias candidate.
// The catalogue discovery path is the dangerous one: it used to bypass domain.FreeModelIDs
// entirely, so a deprecated id such as longcat-2.5-free leaked back into the candidate set
// while the domain-level retired test still passed.
//
// This test drives the real catalogue path, so it fails whenever the filter is dropped from
// freeModelsFromCatalogue or from the configured --free-models list.
func TestFreeAliasCandidatesExcludeRetiredModelsFromCatalogue(t *testing.T) {
	fake := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/v1/models" {
			t.Errorf("catalogue path = %q, want /v1/models", r.URL.Path)
		}
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(`{"data":[
			{"id":"longcat-2.5-free"},
			{"id":"hy4-flash-free"},
			{"id":"beam-free"}
		]}`))
	}))
	defer fake.Close()

	original := Families["ocgo"]
	original.Upstream = fake.URL
	Families["ocgo"] = original
	t.Cleanup(func() { Families["ocgo"] = original })

	ref := ports.KeyRef{Name: "OC_A_API_KEY", Value: "oc_sk_retired_test", Provider: "ocgo"}
	server := New(staticKeys{ref})
	server.Pools["ocgo"].Sync([]ports.KeyRef{ref})

	// The catalogue path: the upstream catalogue is queried and the retired id must not
	// survive into the candidate set.
	candidates := server.FreeAliasCandidates(context.Background(), "ocgo", "free")
	for _, id := range candidates {
		if id == "longcat-2.5-free" {
			t.Fatalf("retired model leaked through the catalogue path: %v", candidates)
		}
	}
	want := []string{"hy4-flash-free", "beam-free"}
	if len(candidates) != len(want) {
		t.Fatalf("catalogue candidates = %v, want %v", candidates, want)
	}
	for i, id := range want {
		if candidates[i] != id {
			t.Fatalf("catalogue candidates = %v, want %v", candidates, want)
		}
	}

	// The configured-list path: an operator list must not reintroduce a retired id either.
	configured := New(staticKeys{ref})
	configured.FreeModels = []string{"longcat-2.5-free", "hy4-flash-free"}
	configuredCandidates := configured.FreeAliasCandidates(context.Background(), "ocgo", "free")
	for _, id := range configuredCandidates {
		if id == "longcat-2.5-free" {
			t.Fatalf("retired model leaked through the configured list: %v", configuredCandidates)
		}
	}
	if len(configuredCandidates) != 1 || configuredCandidates[0] != "hy4-flash-free" {
		t.Fatalf("configured candidates = %v, want [hy4-flash-free]", configuredCandidates)
	}
}

// A retired id must not reach the gateway families either: their candidate sets are built
// from the same catalogue, and a deprecated id there fails every turn as well.
func TestGatewayCatalogueCandidatesExcludeRetiredModels(t *testing.T) {
	fake := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte(`{"data":[{"id":"longcat-2.5-free"},{"id":"vendor/model:free"}]}`))
	}))
	defer fake.Close()

	original := Families["openrouter"]
	original.Upstream = fake.URL
	Families["openrouter"] = original
	t.Cleanup(func() { Families["openrouter"] = original })

	ref := ports.KeyRef{Name: "OR_A_API_KEY", Value: "openrouter-retired-test", Provider: "openrouter"}
	server := New(staticKeys{ref})
	server.Pools["openrouter"].Sync([]ports.KeyRef{ref})

	candidates := server.FreeAliasCandidates(context.Background(), "openrouter", "openrouter-free")
	for _, id := range candidates {
		if id == "longcat-2.5-free" {
			t.Fatalf("retired model leaked through the gateway catalogue path: %v", candidates)
		}
	}
}
