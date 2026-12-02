package keygate

import (
	"errors"
	"testing"
)

func TestRequireFailsClosedWithoutTerminal(t *testing.T) {
	called := false
	g := Gate{
		IsTerminal: func() bool { return false },
		Validate:   func() error { called = true; return nil },
	}
	if err := g.Require(); !errors.Is(err, ErrNoTTY) {
		t.Fatalf("Require() = %v, want ErrNoTTY", err)
	}
	if called {
		t.Fatal("Validate was called without a terminal; the gate must not proceed")
	}
}

func TestRequireFailsClosedWithoutMechanism(t *testing.T) {
	g := Gate{IsTerminal: func() bool { return true }, Validate: nil}
	if err := g.Require(); !errors.Is(err, ErrNoGate) {
		t.Fatalf("Require() = %v, want ErrNoGate", err)
	}
}

func TestRequirePropagatesValidationFailure(t *testing.T) {
	sentinel := errors.New("wrong password")
	g := Gate{IsTerminal: func() bool { return true }, Validate: func() error { return sentinel }}
	if err := g.Require(); !errors.Is(err, sentinel) {
		t.Fatalf("Require() = %v, want wrapped %v", err, sentinel)
	}
}

func TestRequirePasses(t *testing.T) {
	g := Gate{IsTerminal: func() bool { return true }, Validate: func() error { return nil }}
	if err := g.Require(); err != nil {
		t.Fatalf("Require() = %v, want nil", err)
	}
}
