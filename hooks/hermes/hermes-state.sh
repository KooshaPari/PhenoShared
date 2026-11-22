#!/usr/bin/env sh
# Hermes lifecycle hook adapter.
#
# Hermes runs inside WSL (distro FedoraLinux-Desk, HERMES_HOME=/root/.hermes), so this
# is POSIX sh rather than PowerShell. It appends one JSONL record per lifecycle event to
# the SAME ledger the Jcode/Codex/OpenCode adapters write, so one file covers the fleet.
#
# Wiring (inside WSL, in /root/.hermes/config.yaml):
#
#   hooks:
#     session_start:
#       - matcher: ".*"
#         command: /root/.hermes/hooks/hermes-state.sh session_start
#         timeout: 5
#     turn_end:
#       - matcher: ".*"
#         command: /root/.hermes/hooks/hermes-state.sh turn_end
#         timeout: 5
#
# Then, once:
#   hermes hooks doctor
#   hermes hooks test session_start
#
# Hermes requires first-use consent for shell hooks. Either run with --accept-hooks once,
# set HERMES_ACCEPT_HOOKS=1, or set hooks_auto_accept: true, otherwise the hook silently
# does not run and the ledger stays empty.
#
# Contract: read the payload on stdin (JSON), append one line, always exit 0.

event="${1:-unknown}"
ledger="/mnt/c/Users/koosh/.jcode/state/agent-ledger.jsonl"
state_dir="/mnt/c/Users/koosh/.jcode/state/current"

payload="$(cat 2>/dev/null)"
[ -d "$(dirname "$ledger")" ] || mkdir -p "$(dirname "$ledger")" 2>/dev/null || exit 0

if command -v python3 >/dev/null 2>&1; then
  printf '%s' "$payload" | EVENT="$event" LEDGER="$ledger" STATE_DIR="$state_dir" python3 -c '
import json, os, sys, time

event = os.environ.get("EVENT", "unknown")
ledger = os.environ["LEDGER"]
state_dir = os.environ.get("STATE_DIR", "")
raw = sys.stdin.read()
try:
    p = json.loads(raw) if raw.strip() else {}
except Exception:
    p = {"raw": raw[:2000]}

def pick(*names):
    for n in names:
        v = p.get(n)
        if v not in (None, ""):
            return v
    return None

session = pick("session_id", "sessionId", "session")
record = {
    "ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    "event": event,
    "harness": "hermes",
    "session_id": session,
    "session_id_source": "payload" if session else "unresolved",
    "hc_terminal_id": os.environ.get("HC_TERMINAL_ID"),
    "cwd": pick("cwd", "workdir", "directory"),
    "model": pick("model", "model_id"),
    "status": pick("status"),
    "tool": pick("tool", "tool_name"),
    "tokens": p.get("usage") if isinstance(p.get("usage"), dict) else {},
    "resume": ("hermes --resume %s" % session) if session else None,
}
try:
    with open(ledger, "a", encoding="utf-8") as fh:
        fh.write(json.dumps(record, separators=(",", ":")) + "\n")
except Exception:
    pass

if state_dir and session:
    try:
        os.makedirs(state_dir, exist_ok=True)
        state = {"working": "working", "turn_start": "working", "turn_end": "waiting",
                 "session_start": "idle", "session_end": "done"}.get(event, "idle")
        path = os.path.join(state_dir, str(session) + ".json")
        with open(path, "w", encoding="utf-8") as fh:
            json.dump({"state": state, "last_event": event, "harness": "hermes",
                       "updated": record["ts"]}, fh)
    except Exception:
        pass
' >/dev/null 2>&1 || true
else
  # No python3: record the raw payload so nothing is silently lost.
  printf '{"ts":"%s","event":"%s","harness":"hermes","raw":%s}\n' \
    "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$event" "'payload-unparsed'" >> "$ledger" 2>/dev/null || true
fi

exit 0
