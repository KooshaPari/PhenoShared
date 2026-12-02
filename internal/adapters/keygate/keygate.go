// Package keygate gates the one operation that reveals a secret value.
//
// Mechanism: an interactive terminal plus `sudo --validate`. The TTY check is the cheap half
// (it stops a script, a pipe or a cron job from ever seeing a value, before anything is read);
// the sudo half is the proof-of-presence half the operator asked for. There is no fallback
// path: no TTY, no sudo, or a failed sudo all mean refusal. That is what "fail closed" means
// here - the gate has to be satisfied positively, it is never skipped because a check could
// not be performed.
package keygate

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
)

// ErrNoTTY is returned when stdin is not an interactive terminal.
var ErrNoTTY = errors.New("revealing a value requires an interactive terminal; refusing")

// ErrNoGate is returned when no confirmation mechanism is available.
var ErrNoGate = errors.New("no confirmation mechanism available; refusing")

// Gate is the reveal check. Both fields are injectable so the refusal path is testable
// without a terminal or a password prompt.
type Gate struct {
	IsTerminal func() bool
	Validate   func() error
}

// Default is the production gate: a real TTY check and a real sudo validation.
func Default() Gate {
	return Gate{IsTerminal: StdinIsTerminal, Validate: SudoValidate}
}

// Require returns nil only when the gate is positively satisfied.
func (g Gate) Require() error {
	if g.IsTerminal == nil || !g.IsTerminal() {
		return ErrNoTTY
	}
	if g.Validate == nil {
		return ErrNoGate
	}
	if err := g.Validate(); err != nil {
		return fmt.Errorf("gate failed: %w", err)
	}
	return nil
}

// StdinIsTerminal reports whether stdin is a character device. It deliberately does not use
// golang.org/x/term: this project is stdlib-only, and the mode bit answers the question.
func StdinIsTerminal() bool {
	info, err := os.Stdin.Stat()
	if err != nil {
		return false
	}
	return info.Mode()&os.ModeCharDevice != 0
}

// SudoValidate runs `sudo --validate`, which prompts on the terminal if no credential is
// cached. The prompt text never contains a secret, and nothing is written to a file: sudo's
// own credential cache is the only state touched, and it is bounded by sudo's timeout.
func SudoValidate() error {
	path, err := exec.LookPath("sudo")
	if err != nil {
		return fmt.Errorf("%w: sudo not found on PATH", ErrNoGate)
	}
	cmd := exec.Command(path, "--validate", "-p", "ocgo: password to reveal a secret: ")
	cmd.Stdin = os.Stdin
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	if err := cmd.Run(); err != nil {
		return err
	}
	return nil
}
