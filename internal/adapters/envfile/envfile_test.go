package envfile

import (
	"context"
	"os"
	"path/filepath"
	"testing"
)

func TestDiscoverGatewayPrefixesDynamicallyAndReloads(t *testing.T) {
	path := filepath.Join(t.TempDir(), "Ocgo.env")
	write := func(body string) {
		t.Helper()
		if err := os.WriteFile(path, []byte(body), 0600); err != nil {
			t.Fatal(err)
		}
	}
	source := New(path)
	write("OR_PRIMARY_API_KEY=or-secret-a\nOR_TEAM_2_API_KEY=or-secret-b\nNV_WORK_API_KEY=nv-secret\nKG_MAIN_API_KEY=kg-secret\nOC_ACCOUNT_API_KEY=oc-secret\nMINIMAX_USER_API_KEY=mm-secret\nOTHER_API_KEY=ignored\nKG_EMPTY_API_KEY=\n")
	keys, err := source.Discover(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	want := map[string]string{"OR_PRIMARY_API_KEY": "openrouter", "OR_TEAM_2_API_KEY": "openrouter", "NV_WORK_API_KEY": "nvidia", "KG_MAIN_API_KEY": "kilo", "OC_ACCOUNT_API_KEY": "ocgo", "MINIMAX_USER_API_KEY": "minimax"}
	if len(keys) != len(want) {
		t.Fatalf("got %d keys, want %d", len(keys), len(want))
	}
	for _, key := range keys {
		if got := want[key.Name]; got == "" || key.Provider != got {
			t.Errorf("%s provider = %q, want %q", key.Name, key.Provider, got)
		}
		if key.Value == "" || key.Value == key.Name {
			t.Errorf("%s did not retain a nonempty value", key.Name)
		}
	}
	write("KG_ROTATED_API_KEY=kg-new\n")
	keys, err = source.Discover(context.Background())
	if err != nil || len(keys) != 1 || keys[0].Provider != "kilo" || keys[0].Name != "KG_ROTATED_API_KEY" {
		t.Fatalf("second discovery = %#v, %v", keys, err)
	}
}

func TestProviderForGatewayPrefixes(t *testing.T) {
	for name, want := range map[string]string{
		"or_api_key": "openrouter", "NV_1_API_KEY": "nvidia", "kg_TEAM_API_KEY": "kilo",
	} {
		if got := providerFor(name, "not-a-real-secret"); got != want {
			t.Errorf("providerFor(%q) = %q, want %q", name, got, want)
		}
	}
}
