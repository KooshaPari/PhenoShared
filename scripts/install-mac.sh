#!/usr/bin/env bash
# Install ocgo on a macOS (or Linux) machine. Run this ON the target host.
#
#   ./install-mac.sh [--allow-port-shift] [path-to-binary]
#
# Installs to ~/.local/bin/ocgo, adds that directory to PATH in ~/.zshrc, and verifies the
# binary runs. It never touches your keys: Ocgo.env is expected at ~/Ocgo.env and is read,
# never modified.
#
# Port policy: 8791 is the documented endpoint. If something else already listens there the
# installer FAILS and names the process, because a silently relocated pool answers on the
# wrong port. Pass --allow-port-shift to restore the old behaviour (take the next free port).
set -euo pipefail

PREFERRED_PORT=8791
ALLOW_PORT_SHIFT=0
BIN=""

usage() {
  cat <<EOF
usage: install-mac.sh [--allow-port-shift] [path-to-binary]

  --allow-port-shift   if 127.0.0.1:$PREFERRED_PORT is taken, use the next free port instead
                       of failing (the default) and print a warning
  -h, --help           show this message
EOF
}

while [ $# -gt 0 ]; do
  case "$1" in
  --allow-port-shift) ALLOW_PORT_SHIFT=1 ;;
  -h | --help) usage; exit 0 ;;
  --*)
    echo "install: unknown flag: $1" >&2
    usage >&2
    exit 2
    ;;
  *)
    if [ -n "$BIN" ]; then
      echo "install: unexpected extra argument: $1" >&2
      exit 2
    fi
    BIN="$1"
    ;;
  esac
  shift
done

if [ -z "$BIN" ]; then
  BIN="$(cd "$(dirname "$0")/.." && pwd)/dist/ocgo-darwin-arm64"
fi
if [ ! -f "$BIN" ]; then
  echo "install: binary not found: $BIN" >&2
  echo "install: run scripts/dist.sh first, or pass the binary path" >&2
  exit 1
fi

# port_listening PORT -> 0 when something listens on 127.0.0.1:PORT
port_listening() {
  local port=$1
  if command -v lsof >/dev/null 2>&1; then
    lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1
  else
    ss -ltn 2>/dev/null | awk -v p=":$port\$" '$4 ~ p {found=1} END {exit !found}'
  fi
}

# port_owner PORT -> "pid<TAB>args" for the listening process, or nothing when unknown
port_owner() {
  local port=$1 pid args
  if command -v lsof >/dev/null 2>&1; then
    pid=$(lsof -nP -iTCP:"$port" -sTCP:LISTEN -t 2>/dev/null | head -1)
  else
    pid=$(ss -ltnp 2>/dev/null | awk -v p=":$port\$" '$4 ~ p {print $0}' |
      sed -n 's/.*pid=\([0-9]*\).*/\1/p' | head -1)
  fi
  [ -n "${pid:-}" ] || return 0
  if ps -p "$pid" -o args= >/dev/null 2>&1; then
    args=$(ps -p "$pid" -o args= | tr -s ' ')
  else
    args="(command line unavailable)"
  fi
  printf '%s\t%s\n' "$pid" "$args"
}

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
  echo "keys: ~/Ocgo.env is missing - create it with OC_*_API_KEY / MINIMAX_*_API_KEY lines"
fi

# launchd: keep the local key pool running at login so jcode/kcode can point at 127.0.0.1:8791.
PLIST_SRC="$(cd "$(dirname "$0")" && pwd)/com.kooshapari.ocgo.serve.plist"
PLIST_DST="$HOME/Library/LaunchAgents/com.kooshapari.ocgo.serve.plist"

PORT=$PREFERRED_PORT
if port_listening "$PORT"; then
  OWNER=$(port_owner "$PORT")
  OWNER_PID=${OWNER%%$'\t'*}
  OWNER_ARGS=${OWNER#*$'\t'}
  echo "install: port 127.0.0.1:$PORT is already in use" >&2
  if [ -n "${OWNER_PID:-}" ]; then
    echo "install:   pid $OWNER_PID: ${OWNER_ARGS:-<unknown>}" >&2
  else
    echo "install:   owner pid unknown (lsof/ss could not attribute the listener)" >&2
  fi
  # Our own launchd pool may be running from a previous install; re-installing over it is
  # expected, and launchctl unload below frees the port. Anything else is a conflict.
  if [ -n "${OWNER_ARGS:-}" ] && printf '%s' "$OWNER_ARGS" | grep -q 'ocgo.*serve'; then
    echo "install: that is the ocgo pool itself; re-installing over it on $PORT" >&2
  elif [ "$ALLOW_PORT_SHIFT" -eq 1 ]; then
    PORT=""
    for candidate in $(seq $((PREFERRED_PORT + 1)) $((PREFERRED_PORT + 20))); do
      if ! port_listening "$candidate"; then PORT=$candidate; break; fi
    done
    if [ -z "$PORT" ]; then
      echo "install: no free port in $((PREFERRED_PORT + 1))-$((PREFERRED_PORT + 20))" >&2
      echo "install: free 127.0.0.1:$PREFERRED_PORT and re-run the installer" >&2
      exit 1
    fi
    echo "install: WARNING --allow-port-shift in effect, pool will listen on 127.0.0.1:$PORT" >&2
    echo "install: clients that expect $PREFERRED_PORT will not reach this pool" >&2
  else
    echo "install: refusing to relocate the pool; launchd agent NOT loaded" >&2
    echo "install: free 127.0.0.1:$PREFERRED_PORT (kill the pid above) and re-run, or pass --allow-port-shift" >&2
    exit 1
  fi
fi

if [ -f "$PLIST_SRC" ]; then
  mkdir -p "$HOME/Library/LaunchAgents"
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
