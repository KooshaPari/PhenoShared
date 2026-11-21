#!/usr/bin/env bash
# Install ocgo on a macOS (or Linux) machine. Run this ON the target host.
#
#   ./install-mac.sh [path-to-binary]
#
# Installs to ~/.local/bin/ocgo, adds that directory to PATH in ~/.zshrc, and verifies the
# binary runs. It never touches your keys: Ocgo.env is expected at ~/Ocgo.env and is read,
# never modified.
set -euo pipefail

BIN="${1:-$(cd "$(dirname "$0")/.." && pwd)/dist/ocgo-darwin-arm64}"
if [ ! -f "$BIN" ]; then
  echo "install: binary not found: $BIN" >&2
  echo "install: run scripts/dist.sh first, or pass the binary path" >&2
  exit 1
fi

BINDIR="$HOME/.local/bin"
mkdir -p "$BINDIR"
install -m 0755 "$BIN" "$BINDIR/ocgo"
echo "installed $BINDIR/ocgo ($("$BINDIR/ocgo" version))"

SHELL_RC="$HOME/.zshrc"
[ -n "${BASH_VERSION:-}" ] && [ ! -f "$SHELL_RC" ] && SHELL_RC="$HOME/.bashrc"
if ! grep -qs 'HOME/.local/bin' "$SHELL_RC" 2>/dev/null; then
  printf '\nexport PATH="$HOME/.local/bin:$PATH"\n' >>"$SHELL_RC"
  echo "added ~/.local/bin to PATH in $SHELL_RC"
fi

if [ -f "$HOME/Ocgo.env" ]; then
  chmod 600 "$HOME/Ocgo.env" 2>/dev/null || true
  echo "keys: found ~/Ocgo.env"
else
  echo "keys: ~/Ocgo.env is missing — create it with OC_*_API_KEY / MINIMAX_*_API_KEY lines"
fi

# launchd: keep the local key pool running at login so jcode/kcode can point at 127.0.0.1:8791.
PLIST_SRC="$(cd "$(dirname "$0")" && pwd)/com.kooshapari.ocgo.serve.plist"
PLIST_DST="$HOME/Library/LaunchAgents/com.kooshapari.ocgo.serve.plist"
if [ -f "$PLIST_SRC" ]; then
  mkdir -p "$HOME/Library/LaunchAgents"
  # 8791 is the documented default; if something already holds it (a stray http.server, say),
  # take the next port instead of crash-looping on bind.
  PORT=8791
  if lsof -nP -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; then PORT=8792; fi
  sed -e "s|__BIN__|$BINDIR/ocgo|" -e "s|__LOG__|$HOME/Library/Logs/ocgo-serve.log|" \
    -e "s|127.0.0.1:8791|127.0.0.1:$PORT|" "$PLIST_SRC" >"$PLIST_DST"
  launchctl unload "$PLIST_DST" 2>/dev/null || true
  launchctl load -w "$PLIST_DST"
  echo "serve: launchd agent loaded on 127.0.0.1:$PORT ($PLIST_DST)"
fi

echo
echo "checks:"
"$BINDIR/ocgo" version
"$BINDIR/ocgo" usage --no-bar 2>&1 | head -6 || true
