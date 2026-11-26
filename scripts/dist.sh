#!/usr/bin/env bash
# Build release binaries for every platform this project targets. CGO disabled, so ocgo
# cross-compiles anywhere.
#
# ocgo-tray is built for Windows and Linux only: fyne.io/systray is pure Go on both (Win32
# calls / D-Bus StatusNotifier), but needs cgo on macOS for AppKit, so the macOS tray must be
# built ON the Mac instead of cross-compiled here.
set -euo pipefail

cd "$(dirname "$0")/.."
mkdir -p dist

export CGO_ENABLED=0
printf '%-34s %s\n' "target" "size"

build() {
  local goos=$1 goarch=$2 pkg=$3 out=$4
  GOOS="$goos" GOARCH="$goarch" go build -trimpath -ldflags "-s -w" -o "dist/$out" "$pkg"
  printf '%-34s %s\n' "$goos/$goarch $out" "$(wc -c <"dist/$out") bytes"
}

# core CLI: every platform
build darwin arm64 ./cmd/ocgo ocgo-darwin-arm64
build darwin amd64 ./cmd/ocgo ocgo-darwin-amd64
build linux amd64 ./cmd/ocgo ocgo-linux-amd64
build windows amd64 ./cmd/ocgo ocgo-windows-amd64.exe

# tray: Windows and Linux only (see header)
build linux amd64 ./cmd/ocgo-tray ocgo-tray-linux-amd64
build windows amd64 ./cmd/ocgo-tray ocgo-tray-windows-amd64.exe

echo
echo "macOS tray is built on the Mac:  cd ocgo && go build -o ocgo-tray ./cmd/ocgo-tray"
echo
sha256sum dist/* 2>/dev/null || shasum -a 256 dist/*
