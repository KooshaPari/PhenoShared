#!/usr/bin/env bash
# Build release binaries for every platform this project targets. Pure Go, CGO disabled, so
# the macOS and Linux binaries cross-compile from any host.
set -euo pipefail

cd "$(dirname "$0")/.."
mkdir -p dist

export CGO_ENABLED=0
printf '%-28s %s\n' "target" "size"

build() {
  local goos=$1 goarch=$2 out=$3
  GOOS="$goos" GOARCH="$goarch" go build -trimpath -ldflags "-s -w" -o "dist/$out" ./cmd/ocgo
  printf '%-28s %s\n' "$goos/$goarch" "$(wc -c <"dist/$out") bytes"
}

build darwin arm64 ocgo-darwin-arm64
build darwin amd64 ocgo-darwin-amd64
build linux amd64 ocgo-linux-amd64
build windows amd64 ocgo-windows-amd64.exe

echo
sha256sum dist/* 2>/dev/null || shasum -a 256 dist/*
