package proxy

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"ocgo/internal/ports"
)

const fakeSecretA = "oc_sk_FAKEaaaaaaaaaaaaaaaaaaaaaaaaaaaa1111"
const fakeSecretB = "oc_sk_FAKEbbbbbbbbbbbbbbbbbbbbbbbbbbbb2222"

// allowedPoolFields is the exact set of fields /pool may expose. Any key-bearing field is a
// regression.
var allowedPoolFields = map[string]bool{
	"name": true, "provider": true, "id": true, "key": true, "state": true, "cooldownSeconds": true,
	"strikes": true, "ok": true, "fail": true, "healed": true, "lastStatus": true,
	"rateLimited": true, "parked": true,
}

func fakePoolKeys() staticKeys {
	return staticKeys{
		{Name: "OC_A_API_KEY", Value: fakeSecretA, Provider: "ocgo"},
		{Name: "OC_B_API_KEY", Value: fakeSecretB, Provider: "ocgo"},
	}
}

func TestPoolSnapshotHasNoKeyMaterial(t *testing.T) {
	p := newPool("ocgo")
	p.Sync([]ports.KeyRef{
		{Name: "OC_A_API_KEY", Value: fakeSecretA},
		{Name: "OC_B_API_KEY", Value: fakeSecretB},
	})
	snapshot := p.SnapshotRedacted()
	if len(snapshot) != 2 {
		t.Fatalf("snapshot has %d keys, want 2", len(snapshot))
	}

	encoded, err := json.Marshal(snapshot)
	if err != nil {
		t.Fatal(err)
	}
	body := string(encoded)

	if !strings.Contains(body, `"key":"\u003credacted\u003e"`) && !strings.Contains(body, `"key":"`+RedactedKey+`"`) {
		t.Errorf("HTTP pool snapshot must carry the redacted placeholder only: %s", body)
	}
	for _, secret := range []string{fakeSecretA, fakeSecretB} {
		if strings.Contains(body, secret) {
			t.Errorf("pool snapshot contains the full secret")
		}
		if strings.Contains(body, secret[:10]) {
			t.Errorf("pool snapshot contains a secret prefix")
		}
		if strings.Contains(body, secret[len(secret)-4:]) {
			t.Errorf("pool snapshot contains a secret tail")
		}
	}

	// Field set must be exactly the allowed, credential-free set.
	var rows []map[string]any
	if err := json.Unmarshal(encoded, &rows); err != nil {
		t.Fatal(err)
	}
	for _, row := range rows {
		for field := range row {
			if !allowedPoolFields[field] {
				t.Errorf("pool snapshot exposes unexpected field %q", field)
			}
		}
		if _, ok := row["id"]; !ok {
			t.Errorf("pool snapshot missing id fingerprint")
		}
	}
}

func TestMaskRevealsAtMostFourCharacters(t *testing.T) {
	cases := []string{
		"", "a", "abcd", "abcde", "oc_sk_short", fakeSecretA,
		"sk-proj-0123456789abcdef0123456789abcdef",
	}
	for _, value := range cases {
		got := Mask(value)
		revealed := strings.ReplaceAll(got, "…", "")
		if n := len([]rune(revealed)); n > 4 {
			t.Errorf("Mask(%q) = %q reveals %d characters, want at most 4", value, got, n)
		}
		if revealed != "" && !strings.HasSuffix(value, revealed) {
			t.Errorf("Mask(%q) = %q revealed a non-suffix fragment", value, got)
		}
	}
}

func TestUnauthenticatedEndpointsReturn401(t *testing.T) {
	srv := newTestServer(fakePoolKeys(), "ocgo")
	ts := httptest.NewServer(srv.Handler())
	defer ts.Close()

	// Trunk policy (admin_test.go): health is open for liveness and admin routes admit loopback
	// callers, so only forwarded traffic must present the client key without exception.
	paths := []string{
		"/v1/chat/completions",
	}
	for _, path := range paths {
		req, err := http.NewRequest(http.MethodGet, ts.URL+path, nil)
		if err != nil {
			t.Fatal(err)
		}
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatalf("%s: %v", path, err)
		}
		io.Copy(io.Discard, resp.Body)
		resp.Body.Close()
		if resp.StatusCode != http.StatusUnauthorized {
			t.Errorf("unauthenticated %s = %d, want 401", path, resp.StatusCode)
		}
	}
}

// TestEmptyClientKeyLeavesProxyOpen pins the trunk behaviour: with no key configured the proxy
// serves whoever reaches it. serve refuses to start without a key, so production always has one.
func TestEmptyClientKeyLeavesProxyOpen(t *testing.T) {
	srv := newTestServer(fakePoolKeys(), "ocgo")
	srv.ClientKey = ""
	ts := httptest.NewServer(srv.Handler())
	defer ts.Close()

	resp, err := http.Get(ts.URL + "/healthz")
	if err != nil {
		t.Fatal(err)
	}
	io.Copy(io.Discard, resp.Body)
	resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Errorf("empty client key /healthz = %d, want 200 (trunk open-without-key)", resp.StatusCode)
	}
}

func TestAuthenticatedPoolReturnsNoKeyField(t *testing.T) {
	srv := newTestServer(fakePoolKeys(), "ocgo")
	ts := httptest.NewServer(srv.Handler())
	defer ts.Close()

	req, err := http.NewRequest(http.MethodGet, ts.URL+"/pool", nil)
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Authorization", "Bearer "+testClientKey)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	body, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("authenticated /pool = %d, want 200", resp.StatusCode)
	}
	if strings.Contains(string(body), `"key"`) {
		t.Errorf("/pool body exposes a key field: %s", body)
	}
	for _, secret := range []string{fakeSecretA, fakeSecretB} {
		if strings.Contains(string(body), secret[:10]) {
			t.Errorf("/pool body leaks a key prefix")
		}
	}
}

func TestAuthenticatedHealthzReportsPoolsAndCounts(t *testing.T) {
	srv := newTestServer(fakePoolKeys(), "ocgo")
	ts := httptest.NewServer(srv.Handler())
	defer ts.Close()

	req, err := http.NewRequest(http.MethodGet, ts.URL+"/healthz", nil)
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Authorization", "Bearer "+testClientKey)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	body, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("authenticated /healthz = %d, want 200", resp.StatusCode)
	}
	if !strings.Contains(string(body), `"families"`) {
		t.Errorf("/healthz missing families counts: %s", body)
	}
}
