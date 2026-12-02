// Package keyinput resolves how a key value is supplied: interactively, headlessly, or as a
// pasted KEY=value line. All modes hand back one normalised (name, value) pair, so the write
// path (and therefore the file format) is identical whichever way the value arrived.
package keyinput

import (
	"bufio"
	"errors"
	"fmt"
	"io"
	"strings"

	"ocgo/internal/adapters/envfile"
)

// ErrNoValue is returned when no input source produced anything.
var ErrNoValue = errors.New("no value supplied")

// Input describes every source a caller may use. Unused fields stay zero.
type Input struct {
	Name       string                            // expected key name; may be empty when a pasted line carries it
	Value      string                            // --value
	EnvValue   string                            // OCGO_KEY_VALUE
	Stdin      io.Reader                         // piped or pasted input
	StdinIsTTY bool                              // false means stdin is a pipe/file
	Paste      bool                              // force stdin to be read as KEY=value
	Prompt     func(name string) (string, error) // interactive, no-echo prompt
}

// Resolve returns the normalised name and value. Precedence: --value, then OCGO_KEY_VALUE,
// then stdin (piped or --paste), then the interactive prompt. A pasted `KEY=value` line is
// parsed; a bare value is used as-is.
func Resolve(in Input) (string, string, error) {
	var raw string
	switch {
	case in.Value != "":
		raw = in.Value
	case in.EnvValue != "":
		raw = in.EnvValue
	case in.Paste || !in.StdinIsTTY:
		if in.Stdin == nil {
			return "", "", ErrNoValue
		}
		text, err := readOneLine(in.Stdin, in.Paste || in.StdinIsTTY)
		if err != nil {
			return "", "", err
		}
		raw = text
	default:
		if in.Prompt == nil {
			return "", "", fmt.Errorf("%w: no terminal prompt available", ErrNoValue)
		}
		value, err := in.Prompt(in.Name)
		if err != nil {
			return "", "", err
		}
		raw = value
	}
	if strings.TrimSpace(raw) == "" {
		return "", "", ErrNoValue
	}

	if pastedName, pastedValue, ok := tryParse(raw); ok {
		if in.Name != "" && in.Name != pastedName {
			return "", "", fmt.Errorf("pasted key %q does not match expected %q", pastedName, in.Name)
		}
		return pastedName, pastedValue, nil
	}
	if in.Paste {
		return "", "", fmt.Errorf("%w: expected a KEY=value line", envfile.ErrMissingName)
	}
	if in.Name == "" {
		return "", "", fmt.Errorf("%w: name is required when the input is not KEY=value", envfile.ErrMissingName)
	}
	return in.Name, raw, nil
}

func tryParse(raw string) (string, string, bool) {
	name, value, err := envfile.ParsePasted(raw)
	if err != nil {
		return "", "", false
	}
	return name, value, true
}

// readOneLine reads the first line of r. In "line" mode (pasted input) it stops at a newline
// so a whole `KEY=value` is captured; otherwise it consumes everything, which lets a bare
// value contain no trailing newline artefact either way.
func readOneLine(r io.Reader, line bool) (string, error) {
	if !line {
		data, err := io.ReadAll(r)
		if err != nil {
			return "", err
		}
		return strings.TrimRight(string(data), "\r\n"), nil
	}
	reader := bufio.NewReader(r)
	text, err := reader.ReadString('\n')
	if err != nil && !errors.Is(err, io.EOF) {
		return "", err
	}
	return strings.TrimRight(text, "\r\n"), nil
}
