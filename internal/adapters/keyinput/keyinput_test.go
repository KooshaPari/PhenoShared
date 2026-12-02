package keyinput

import (
	"errors"
	"strings"
	"testing"

	"ocgo/internal/adapters/envfile"
)

func TestResolvePrecedence(t *testing.T) {
	name, value, err := Resolve(Input{
		Name:     "OC_A_API_KEY",
		Value:    "flag-value",
		EnvValue: "env-value",
		Stdin:    strings.NewReader("stdin-value"),
	})
	if err != nil || name != "OC_A_API_KEY" || value != "flag-value" {
		t.Fatalf("Resolve = %q, %q, %v; want flag wins", name, value, err)
	}

	name, value, err = Resolve(Input{Name: "OC_A_API_KEY", EnvValue: "env-value", Stdin: strings.NewReader("stdin")})
	if err != nil || value != "env-value" {
		t.Fatalf("Resolve = %q, %q, %v; want env wins over stdin", name, value, err)
	}
}

func TestResolvePasteMismatch(t *testing.T) {
	_, _, err := Resolve(Input{
		Name:       "OC_EXPECTED_API_KEY",
		Stdin:      strings.NewReader("OC_OTHER_API_KEY=abc\n"),
		StdinIsTTY: false,
		Paste:      true,
	})
	if err == nil {
		t.Fatal("expected mismatch error")
	}
}

func TestResolvePasteRequiresPair(t *testing.T) {
	_, _, err := Resolve(Input{Stdin: strings.NewReader("bare-value\n"), Paste: true})
	if !errors.Is(err, envfile.ErrMissingName) {
		t.Fatalf("err = %v, want ErrMissingName", err)
	}
}

func TestResolveNoValue(t *testing.T) {
	if _, _, err := Resolve(Input{Name: "OC_A_API_KEY", Stdin: strings.NewReader(""), StdinIsTTY: false}); !errors.Is(err, ErrNoValue) {
		t.Fatalf("err = %v, want ErrNoValue", err)
	}
}
