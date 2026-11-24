#!/usr/bin/env bash
# Headless smoke test for the desktop POC.
#
# The unit tests never construct a window, so they cannot catch a Slint/back-end regression: a
# missing X library, a broken renderer or a bad binding all survive `cargo test` and only fail
# when the app is actually launched. This runs the real binary under Xvfb against a stub console,
# paints one frame (--once) and exits non-zero if the process panics or the backend fails.
#
# Needs: python3, xvfb-run, and the X/font libraries on LD_LIBRARY_PATH. On NixOS:
#   nix-shell -p xvfb-run --run "bash scripts/smoke-headless.sh"
set -euo pipefail
cd "$(dirname "$0")/.."

PORT=${PORT:-$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1]); s.close()')}
# Xvfb has no GL, so default to the software renderer; override SLINT_BACKEND on a real display.
export SLINT_BACKEND=${SLINT_BACKEND:-winit-software}
export STUB_TOKEN=${STUB_TOKEN:-stub-token}
BIN=${BIN:-./target/debug/ocgo-desktop-poc}

[ -x "$BIN" ] || { echo "smoke: $BIN is not built (cargo build)"; exit 2; }

if [ -z "${LD_LIBRARY_PATH:-}" ] && command -v nix >/dev/null 2>&1; then
  LD_LIBRARY_PATH=$(nix eval --raw --impure --expr 'with import <nixpkgs> {}; lib.makeLibraryPath [
    libx11 libxcursor libxrandr libxi libxcb libxext libxkbcommon fontconfig freetype ]')
  export LD_LIBRARY_PATH
fi

python3 scripts/stub_console.py "$PORT" &
stub=$!
trap 'kill "$stub" 2>/dev/null || true' EXIT
sleep 1

xvfb-run -a "$BIN" --once --base "http://127.0.0.1:$PORT" --token "$STUB_TOKEN"
echo "smoke: window opened, painted and exited cleanly"

# The failure path has to be just as harmless: a rejected token must render the error, not crash.
xvfb-run -a "$BIN" --once --base "http://127.0.0.1:$PORT" --token "definitely-not-the-token"
echo "smoke: rejected token rendered without crashing"
