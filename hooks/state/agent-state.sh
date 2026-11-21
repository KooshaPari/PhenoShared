#!/bin/sh
# agent-state.sh - POSIX counterpart of agent-state.ps1.
#
# Wired from a harness config as:  sh /path/to/agent-state.sh turn_end
# (or with JCODE_HOOK_EVENT already exported and no argument).
#
# Appends one JSON line per event to <state>/agent-ledger.jsonl and refreshes
# <state>/current/<session>.json. <state> is JCODE_STATE_DIR or ~/.jcode/state.
# Never writes stdout, never blocks, always exits 0. No OSC, no HERDR_*.
set -u

[ "${JCODE_HOOKS_DISABLED:-}" = "1" ] && exit 0

event="${1:-${JCODE_HOOK_EVENT:-}}"
[ -n "$event" ] || exit 0

state_root="${JCODE_STATE_DIR:-${HOME:-.}/.jcode/state}"
mkdir -p "$state_root/current" 2>/dev/null || exit 0

if command -v python3 >/dev/null 2>&1; then
  python3 - "$event" "$state_root" <<'PY'
import json, os, sys, tempfile, datetime

event, state_root = sys.argv[1], sys.argv[2]
harness = "kcode" if any(key.startswith("KCODE_") for key in os.environ) else "jcode"
def env(name):
    value = os.environ.get(name, "")
    return value if value.strip() else None

def as_int(name):
    raw = env(name)
    if raw is None:
        return None
    try:
        return int(raw)
    except ValueError:
        return None

session_id = env("JCODE_HOOK_SESSION_ID") or "unknown"
safe = "".join(c if c.isalnum() or c in "._-" else "_" for c in session_id)
ledger = os.path.join(state_root, "agent-ledger.jsonl")
session_path = os.path.join(state_root, "current", safe + ".json")
now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.") + \
      f"{datetime.datetime.now(datetime.timezone.utc).microsecond // 1000:03d}Z"

tokens = {
    "input": as_int("JCODE_HOOK_INPUT_TOKENS"),
    "output": as_int("JCODE_HOOK_OUTPUT_TOKENS"),
    "cache_read": as_int("JCODE_HOOK_CACHE_READ_TOKENS"),
    "cache_write": as_int("JCODE_HOOK_CACHE_WRITE_TOKENS"),
    "prompt": as_int("JCODE_HOOK_PROMPT_TOKENS"),
}
record = {
    "ts": now,
    "event": event,
    "harness": harness,
    "session_id": session_id,
    "hc_terminal_id": env("HC_TERMINAL_ID"),
    "hc_scope": env("HC_SCOPE"),
    "hc_socket": env("HC_TERMINAL_SOCKET") or env("HC_SOCKET"),
    "cwd": env("JCODE_HOOK_CWD"),
    "model": env("JCODE_HOOK_MODEL"),
    "status": env("JCODE_HOOK_STATUS"),
    "source": env("JCODE_HOOK_SOURCE"),
    "duration_ms": as_int("JCODE_HOOK_DURATION_MS"),
    "output_bytes": as_int("JCODE_HOOK_OUTPUT_BYTES"),
    "tool": ({"name": env("JCODE_HOOK_TOOL_NAME"), "call_id": env("JCODE_HOOK_TOOL_CALL_ID")}
             if env("JCODE_HOOK_TOOL_NAME") else None),
    "tokens": tokens,
    "resume": (f"jcode --resume {session_id}" if session_id != "unknown" else None),
}
with open(ledger, "a", encoding="utf-8") as handle:
    handle.write(json.dumps(record, separators=(",", ":")) + "\n")

state = {
    "session_start": "idle",
    "turn_start": "working",
    "pre_tool": "working",
    "post_tool": "working",
    "turn_end": "error" if env("JCODE_HOOK_STATUS") == "error" else "idle",
    "session_end": "closed",
}.get(event, "unknown")

previous = {}
try:
    with open(session_path, encoding="utf-8") as handle:
        previous = json.load(handle)
except Exception:
    previous = {}

def add(left, right):
    if left is None and right is None:
        return None
    return (left or 0) + (right or 0)

def next_total(previous, current, accumulate):
    # Counters describe one turn and may repeat across events.
    if not accumulate:
        return previous if previous is not None else current
    return add(previous, current)

previous_tokens = previous.get("tokens") or {}
accumulate = event == "turn_end"
snapshot = {
    "session_id": session_id,
    "harness": previous.get("harness") or harness,
    "hc_terminal_id": env("HC_TERMINAL_ID"),
    "hc_scope": env("HC_SCOPE"),
    "hc_socket": env("HC_TERMINAL_SOCKET") or env("HC_SOCKET"),
    "cwd": env("JCODE_HOOK_CWD") or previous.get("cwd"),
    "model": env("JCODE_HOOK_MODEL") or previous.get("model"),
    "state": state,
    "status": env("JCODE_HOOK_STATUS"),
    "source": env("JCODE_HOOK_SOURCE"),
    "turn": int(previous.get("turn") or 0) + 1,
    "last_event": event,
    "started_at": previous.get("started_at") or now,
    "updated_at": now,
    "tokens": {key: next_total(previous_tokens.get(key), tokens.get(key), accumulate) for key in tokens},
    "resume": (f"jcode --resume {session_id}" if session_id != "unknown" else None),
}

directory = os.path.dirname(session_path)
fd, temp = tempfile.mkstemp(dir=directory, prefix=".tmp-", suffix=".json")
with os.fdopen(fd, "w", encoding="utf-8") as handle:
    json.dump(snapshot, handle, indent=2)
os.replace(temp, session_path)
PY
  exit 0
fi

# Fallback: no python3. Minimal, append-only ledger with shell escaping.
json_escape() {
  printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' | tr -d '\r\n'
}
now=$(date -u +%Y-%m-%dT%H:%M:%SZ)
line="{\"ts\":\"$now\",\"event\":\"$(json_escape "$event")\",\"harness\":\"jcode\",\"session_id\":\"$(json_escape "${JCODE_HOOK_SESSION_ID:-unknown}")\",\"hc_terminal_id\":\"$(json_escape "${HC_TERMINAL_ID:-}")\",\"cwd\":\"$(json_escape "${JCODE_HOOK_CWD:-}")\"}"
printf '%s\n' "$line" >> "$state_root/agent-ledger.jsonl" 2>/dev/null || exit 0
exit 0
