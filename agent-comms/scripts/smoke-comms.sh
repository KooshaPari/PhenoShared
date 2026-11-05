#!/usr/bin/env bash
# End-to-end smoke test for the comms plane.
#
# Every failure found in the SSOT wiring pass was found by hand: a missing
# postChannels array, a wake that failed silently on a 402, a bridge that could
# not survive a restart because node_modules was gone, a Paperclip that degraded
# to multi-second responses while still answering /health. Each of those has a
# cheap check. This is that check, in one command.
#
# Read-only by default. --send additionally proves the Discord send path by
# posting one message and deleting it again.
#
#   ./scripts/smoke-comms.sh            # checks only
#   ./scripts/smoke-comms.sh --send     # also prove send (posts + deletes)
#
# Exit code: 0 if every check passed, 1 otherwise. Warnings do not fail.

set -uo pipefail

WITH_SEND=0
[ "${1:-}" = "--send" ] && WITH_SEND=1

PASS=0; FAIL=0; WARN=0
pass() { printf 'PASS  %-22s %s\n' "$1" "$2"; PASS=$((PASS+1)); }
fail() { printf 'FAIL  %-22s %s\n' "$1" "$2"; FAIL=$((FAIL+1)); }
warn() { printf 'WARN  %-22s %s\n' "$1" "$2"; WARN=$((WARN+1)); }

BRIDGE_HOME="${BRIDGE_HOME:-$HOME/.config/discord-bridge}"
BRIDGE_REPO="${BRIDGE_REPO:-$HOME/CodeProjects/Phenotype/repos/PhenoBot}"
AGENTCOM="${AGENTCOM:-$HOME/.config/agent-comms}"
PAPERCLIP_URL="${PAPERCLIP_URL:-http://127.0.0.1:3180}"

echo "comms plane smoke test"
echo "----------------------"

# ---------------------------------------------------------------- bridge daemon
if command -v node >/dev/null 2>&1 && [ -d "$BRIDGE_REPO/bridge" ]; then
  if ( cd "$BRIDGE_REPO" && node bridge/main.mjs status >/dev/null 2>&1 ); then
    pid=$(cd "$BRIDGE_REPO" && node bridge/main.mjs status 2>/dev/null | awk '/^pid:/{print $2}')
    pass "bridge-daemon" "responding on socket (pid ${pid:-?})"
  else
    fail "bridge-daemon" "no daemon answering at $BRIDGE_HOME/bridge.sock"
  fi

  # doctor covers postChannels and wake validation, which is where the real
  # breakages lived.
  doc=$( cd "$BRIDGE_REPO" && node bridge/main.mjs doctor 2>&1 )
  if printf '%s' "$doc" | grep -q 'doctor: clean'; then
    pass "bridge-doctor" "clean"
  else
    fail "bridge-doctor" "$(printf '%s' "$doc" | grep -E 'FAIL|problem' | head -3 | tr '\n' ' ')"
  fi
  targets=$(printf '%s' "$doc" | awk -F': *' '/^postChannels:/{print $2}' | head -1)
  if printf '%s' "$doc" | grep -q '^postChannels: MISSING'; then
    fail "post-channels" "empty: every new-message send is refused"
  else
    pass "post-channels" "${targets:-configured}"
  fi
  wake=$(printf '%s' "$doc" | awk -F': *' '/^wake.validate:/{print $2}' | head -1)
  case "$wake" in
    FAIL*) fail "wake-config" "$wake" ;;
    *inert*) warn "wake-config" "$wake" ;;
    *) pass "wake-config" "${wake:-ok}" ;;
  esac
else
  fail "bridge-repo" "cannot run the bridge CLI (node or repo missing)"
fi

# ------------------------------------------------------------- envelope backlog
if [ -d "$BRIDGE_HOME/inbox" ] && [ -d "$BRIDGE_HOME/processed" ]; then
  pending=0
  for dir in "$BRIDGE_HOME"/inbox/*/; do
    [ -d "$dir" ] || continue
    for f in "$dir"*.json; do
      [ -e "$f" ] || continue
      id=$(basename "$f" .json)
      [ -e "$BRIDGE_HOME/processed/$id.json" ] || pending=$((pending+1))
    done
  done
  if [ "$pending" -eq 0 ]; then
    pass "envelope-backlog" "0 pending"
  elif [ "$pending" -le 3 ]; then
    warn "envelope-backlog" "$pending pending (wake may be mid-flight)"
  else
    fail "envelope-backlog" "$pending pending: wake is not draining the inbox"
  fi
fi

# --------------------------------------------------------------- wake outcomes
# Judge each envelope by its LATEST outcome, not by any failure anywhere in the
# log. The first version grepped the tail for "gave up" and reported a failure
# forever after one historical give-up -- a verifier that cries wolf gets ignored,
# which is worse than having none.
out_log="$BRIDGE_HOME/bridge.out.log"
if [ -f "$out_log" ]; then
  wake_check=$(python3 - "$out_log" <<'PY'
import re, sys
path = sys.argv[1]
last = {}
rx = re.compile(r'\[wake\] (ok|failed|giving up)[^\n]*?envelope=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})')
rx_giveup = re.compile(r'\[wake\] giving up on ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}) after')
try:
    with open(path, 'r', errors='replace') as fh:
        lines = fh.readlines()[-2000:]
except OSError:
    print('SKIP'); raise SystemExit
for line in lines:
    m = rx.search(line)
    if m:
        state, eid = m.group(1), m.group(2)
        last[eid] = 'failed' if state == 'giving up' else state
        continue
    g = rx_giveup.search(line)
    if g:
        last[g.group(1)] = 'failed'
bad = [e for e, s in last.items() if s != 'ok']
print(f'{len(bad)}/{len(last)}' if last else 'SKIP')
PY
  )
  case "$wake_check" in
    SKIP) warn "wake-outcomes" "no wake history yet" ;;
    0/*) pass "wake-outcomes" "every envelope's latest outcome is ok (${wake_check#0/} tracked)" ;;
    *) fail "wake-outcomes" "${wake_check%%/*} envelope(s) ended in failure; run doctor and read the log" ;;
  esac
fi

# ------------------------------------------------------------- email fallback
daemon_label="com.kooshapari.poll-resend-to-paperclip"
if launchctl list 2>/dev/null | grep -q "$daemon_label"; then
  dpid=$(launchctl list | awk -v l="$daemon_label" '$3==l{print $1}')
  if [ "${dpid:-"-"}" = "-" ]; then
    fail "email-daemon" "registered but not running"
  else
    pass "email-daemon" "running (pid $dpid)"
  fi
else
  fail "email-daemon" "launchd job $daemon_label not loaded"
fi
log="$AGENTCOM/agentcom-inbox.log"
if [ -f "$log" ]; then
  age=$(( $(date +%s) - $(stat -f %m "$log" 2>/dev/null || echo 0) ))
  if [ "$age" -lt 900 ]; then
    pass "email-polls" "log written ${age}s ago"
  else
    warn "email-polls" "log last written ${age}s ago (interval is 60s)"
  fi
fi

# -------------------------------------------------------------------- paperclip
if command -v curl >/dev/null 2>&1; then
  read -r code secs < <(curl -s -o /dev/null -w '%{http_code} %{time_total}' --max-time 8 "$PAPERCLIP_URL/health" 2>/dev/null)
  if [ "${code:-000}" = "200" ]; then
    # 2s is the threshold where it started timing out on DB-backed routes.
    if awk -v s="${secs:-0}" 'BEGIN{exit !(s<2.0)}'; then
      pass "paperclip-health" "200 in ${secs}s"
    else
      warn "paperclip-health" "200 but slow (${secs}s); DB-backed routes may time out"
    fi
  else
    fail "paperclip-health" "HTTP ${code:-000}"
  fi
fi

# ------------------------------------------------------------- prove the send
if [ "$WITH_SEND" = "1" ]; then
  channel="${SMOKE_CHANNEL:-1558650137041969192}"
  token="SMOKE_$(date +%Y%m%d%H%M%S)"
  out=$( cd "$BRIDGE_REPO" && node bridge/main.mjs send Instinct --channel "$channel" \
         "smoke test $token (auto-deleted)" 2>&1 )
  if printf '%s' "$out" | grep -q '"sent": *true'; then
    pass "discord-send" "accepted by the bridge"
    # Best-effort cleanup: the send proves the path, the message need not stay.
    if [ -f "$BRIDGE_HOME/instinct.env" ]; then
      ( set -a; . "$BRIDGE_HOME/instinct.env"; set +a
        python3 - "$channel" "$token" <<'PY'
import json, os, re, sys, urllib.request
ch, token = sys.argv[1], sys.argv[2]
tok = os.environ.get("DISCORD_BOT_TOKEN_INSTINCT")
if not tok:
    raise SystemExit(0)
ua = {"Authorization": f"Bot {tok}", "User-Agent": "DiscordBot (PhenoBot smoke, 1.0)"}
def call(method, url):
    req = urllib.request.Request(url, method=method, headers=ua)
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.loads(r.read() or b"[]")
try:
    for m in call("GET", f"https://discord.com/api/v10/channels/{ch}/messages?limit=10"):
        if token in (m.get("content") or ""):
            call("DELETE", f"https://discord.com/api/v10/channels/{ch}/messages/{m['id']}")
except Exception:
    pass
PY
      )
    fi
  else
    fail "discord-send" "$(printf '%s' "$out" | head -2 | tr '\n' ' ')"
  fi
fi

echo
if [ "$FAIL" -gt 0 ]; then
  echo "RESULT: FAIL ($FAIL failure(s), $WARN warning(s))"
  exit 1
fi
echo "RESULT: PASS ($WARN warning(s))"
exit 0
