#!/usr/bin/env bash
# verify.sh - post-install acceptance for a fleet host.
# Prints a checkable report; exits non-zero only when a required piece is missing.
set -uo pipefail
fail=0
ok()   { printf 'PASS  %s\n' "$*"; }
bad()  { printf 'FAIL  %s\n' "$*"; fail=1; }
note() { printf 'INFO  %s\n' "$*"; }

printf 'host: %s %s\n' "$(uname -s)" "$(uname -m)"

if have_herdr=$(command -v herdr 2>/dev/null); then
  printf 'PASS  herdr on PATH: %s (%s)\n' "$have_herdr" "$(herdr --version 2>/dev/null | head -1)"
else
  bad "herdr not on PATH"
fi

if have_hc=$(command -v hc 2>/dev/null); then
  printf 'PASS  hc on PATH: %s (%s)\n' "$have_hc" "$(hc -V 2>/dev/null | head -1)"
else
  bad "hc not on PATH"
fi

CFG_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/herdr"
if [ -f "$CFG_DIR/config.toml" ]; then
  ok "TUI config present: $CFG_DIR/config.toml"
  if command -v python3 >/dev/null 2>&1; then
    if python3 - "$CFG_DIR/config.toml" <<'PY'
import sys, tomllib
tomllib.load(open(sys.argv[1], "rb"))
PY
    then ok "config.toml parses"; else bad "config.toml does not parse"; fi
  else
    note "python3 missing, skipped TOML parse"
  fi
else
  bad "TUI config missing at $CFG_DIR/config.toml"
fi

if command -v hc >/dev/null 2>&1; then
  if hc server status >/dev/null 2>&1; then ok "hc server responds"; else note "hc server not running yet (starts on first use)"; fi
fi

if command -v herdr >/dev/null 2>&1; then
  if herdr integration status >/dev/null 2>&1; then
    note "integrations:"
    herdr integration status 2>/dev/null | sed 's/^/      /' | head -20
  else
    note "integration status unavailable (no server running)"
  fi
fi

if [ -x "$HOME/.jcode/hooks/herdr-jcode-meta.sh" ]; then
  ok "jcode metadata hook installed and executable"
elif [ -d "$HOME/.jcode" ]; then
  bad "jcode hook missing although ~/.jcode exists"
else
  note "jcode not installed on this host"
fi

APP="${XDG_CONFIG_HOME:-$HOME/.config}/herdr-app"
if [ -d "$APP/mods" ]; then
  mods=$(find "$APP/mods" -maxdepth 1 -mindepth 1 -type d | wc -l | tr -d ' ')
  ok "app mods directory present ($mods mods), layouts: $(ls "$APP/layouts" 2>/dev/null | tr '\n' ' ')"
else
  note "no herdr-app config on this host (expected for a server)"
fi

[ "$fail" -eq 0 ] && printf 'RESULT: ready\n' || printf 'RESULT: incomplete\n'
exit "$fail"
