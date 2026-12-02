//go:build !windows

// Command ocgo-console is the light native GUI console for ocgo. On platforms other than
// Windows it is a one-line stub: the native window uses the Win32 API and is Windows-only.
package main

import (
	"fmt"
	"os"
)

func main() {
	fmt.Fprintln(os.Stderr, "ocgo-console: native GUI is Windows-only; run `ocgo watch` instead")
	os.Exit(0)
}
