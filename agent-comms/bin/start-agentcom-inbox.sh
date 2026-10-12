#!/bin/bash
# start-agentcom-inbox.sh — start the B2 cron-poll inbound daemon with all required env loaded.
# Usage:
#   ./start-agentcom-inbox.sh                    # default: interval=60s, dry-run=false
#   ./start-agentcom-inbox.sh --dry-run          # test mode, no issues filed
#   ./start-agentcom-inbox.sh --interval 30      # faster polling
#   ./start-agentcom-inbox.sh stop               # stop a running instance
#   ./start-agentcom-inbox.sh status             # show running + last log lines
#   ./start-agentcom-inbox.sh tail               # tail the log live
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DAEMON="${SCRIPT_DIR}/poll-resend-to-paperclip.py"
CONFIG_DIR="${HOME}/.config/agent-comms"
ENV_FILE="${CONFIG_DIR}/resend.env"
PID_FILE="${CONFIG_DIR}/agentcom-inbox.pid"
LOG_FILE="${CONFIG_DIR}/agentcom-inbox.log"
STATE_FILE="${CONFIG_DIR}/agentcom-inbox-state.json"

# Correct agent UUIDs (verified live 2026-10-11 against /api/companies/.../agents)
# Hermes=1c25d0df, VP-Eng=3fcfc012, Instinct=02cb2f92, jcode=StaffSWE-Jcode=e3f72882-a333
PAPERCLIP_COMPANY_ID="80f9a008-58f8-46e1-ae2e-c06c3cd06c9b"  # exported as env to daemon
CATCHALL_AGENT_ID="e3f72882-a333-4e89-acab-0220ef6f37bd"  # jcode
# AGENT_ALIASES is a JSON string; single-quoted so the shell preserves it literally for the daemon to JSON-parse.
# shellcheck disable=SC2089,SC2090
AGENT_ALIASES='{"jcode":"e3f72882-a333-4e89-acab-0220ef6f37bd","hermes":"1c25d0df-b74e-484f-b506-a2d1bc0703de","vp":"3fcfc012-6f39-4907-bc0e-516ba6bd3779","vp-engineering":"3fcfc012-6f39-4907-bc0e-516ba6bd3779","instinct":"02cb2f92-98de-42e3-a0fe-fceca155a42a","codex":"225cc631-cc50-4c36-b9dc-7d17982dfebe","kcode":"9767adde-27c5-410b-9c4c-d14860f105c0","winremote":"dd70da9c-3b19-4b32-b2ac-4e2b2286401f","engineer-general":"83e1628c-5b94-4c45-bc42-a9ea99ebd41c","engineer-specialist":"0788488c-2c8c-45b7-8a3d-58bce98116fa"}'

mkdir -p "$CONFIG_DIR"
chmod 700 "$CONFIG_DIR"

cmd="${1:-start}"
interval=60
dry_run_flag=""

# Pre-scan for flags so they work whether passed as first arg or after a "start" subcommand
# (the case statement below matches "start|--dry-run|..." but doesn't *parse* them)
for arg in "$@"; do
  case "$arg" in
    --dry-run) dry_run_flag="--dry-run" ;;
  esac
done

case "$cmd" in
  stop)
    if [ -f "$PID_FILE" ]; then
      pid=$(cat "$PID_FILE")
      if kill -0 "$pid" 2>/dev/null; then
        kill "$pid"
        echo "stopped pid $pid"
        rm -f "$PID_FILE"
      else
        echo "pid $pid not running; cleaning stale pidfile"
        rm -f "$PID_FILE"
      fi
    else
      echo "no pidfile at $PID_FILE"
    fi
    exit 0
    ;;
  status)
    if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
      echo "RUNNING (pid $(cat "$PID_FILE"))"
    else
      echo "NOT RUNNING"
      [ -f "$PID_FILE" ] && rm -f "$PID_FILE"
    fi
    echo "log:   $LOG_FILE ($(wc -l < "$LOG_FILE" 2>/dev/null || echo 0) lines)"
    echo "state: $STATE_FILE ($(python3 -c "import json; print(len(json.load(open('$STATE_FILE')).get('seen',{})))" 2>/dev/null || echo 0) seen ids)"
    exit 0
    ;;
  tail)
    tail -F "$LOG_FILE"
    exit 0
    ;;
  start|--dry-run|--interval|--interval=*)
    # Parse remaining args. Handle both `start [flags]` and `[flags]` where a flag
    # may be the first arg (e.g. the documented `--interval 30` form). Do NOT
    # blindly `shift`: that ate the value when the first arg was itself a flag.
    while [ $# -gt 0 ]; do
      case "$1" in
        start)        shift ;;  # no-op subcommand
        --dry-run)    dry_run_flag="--dry-run"; shift ;;
        --interval)   interval="${2:?--interval requires a value}"; shift 2 ;;
        --interval=*) interval="${1#*=}"; shift ;;
        *) echo "unknown flag: $1" >&2; exit 2 ;;
      esac
    done
    ;;
  *)
    echo "usage: $0 [start [--dry-run] [--interval N] | stop | status | tail]" >&2
    exit 2
    ;;
esac

# start logic
if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  echo "already running (pid $(cat "$PID_FILE"))" >&2
  exit 1
fi

# Load Resend key
if [ ! -f "$ENV_FILE" ]; then
  echo "missing $ENV_FILE (should contain RESEND_API_KEY=...)" >&2
  exit 1
fi
chmod 600 "$ENV_FILE"
set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

if [ -z "${RESEND_API_KEY:-}" ]; then
  echo "RESEND_API_KEY is empty in $ENV_FILE" >&2
  exit 1
fi

# Sanity: paperclip reachable
if ! curl -sS -m 3 -H "X-Paperclip-Local: trusted" "http://127.0.0.1:3180/api/agents/$CATCHALL_AGENT_ID" >/dev/null 2>&1; then
  echo "WARN: paperclip :3180 not reachable; daemon will retry each tick" >&2
fi

# Start in background with env
export PAPERCLIP_COMPANY_ID
export CATCHALL_AGENT_ID
# shellcheck disable=SC2089,SC2090
export AGENT_ALIASES
nohup "$DAEMON" $dry_run_flag --interval "$interval" \
  >> "$LOG_FILE" 2>&1 &
echo $! > "$PID_FILE"
sleep 0.5
if kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  echo "STARTED (pid $(cat "$PID_FILE")) — log: $LOG_FILE"
  if [ -n "$dry_run_flag" ]; then
    echo "  (DRY-RUN mode: no issues will be filed)"
  fi
else
  echo "FAILED to start; see $LOG_FILE" >&2
  tail -10 "$LOG_FILE" >&2
  rm -f "$PID_FILE"
  exit 1
fi
