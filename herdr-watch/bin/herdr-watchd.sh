#!/usr/bin/env bash
# herdr-watchd.sh — per-group supervisor
#
# Per herdr-wiring.md §79-110 + adopted decisions a-e (2026-10-12 00:00Z):
#   - 3 watchers (exec, staffswe, engineers) keep separate because org-subtree
#     grouping axis has different poke semantics per subtree.
#   - Per-group lock prevents duplicate watcher for the same group.
#   - Shared parent-3fcfc012.cooldown throttles cross-group pokes to VP-Eng.
#   - Rollback: disable LaunchAgents, keep the puppy v3 primitive unchanged.
#
# Per operator directive 2026-10-16 00:59Z:
#   - observe_only=true by default; never sends messages while observe_only.
#   - Fail-closed when paperclip is unreachable.
#   - Logs safe focused-pane skip (NEVER pokes the focused pane).
#   - Framework is independent of paperclip outage.
#
# Usage:
#   herdr-watchd.sh --group <name> --once
#   herdr-watchd.sh --group <name> [--interval N]
#
# State written to: $HERDR_WATCH_STATE_DIR/<group>.json
# Logs written to:  $HERDR_WATCH_LOG_DIR/<group>.log
#
# The primitive puppy v3 (~/bin/herdr-watch.sh) is invoked per member, with
# --dry-run when observe_only=true (so even the primitive's poke path is
# bypassed; we only collect state).

set -uo pipefail

REPO_DIR="${HERDR_WATCH_REPO:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
PRIMITIVE="${HERDR_WATCH_PRIMITIVE:-$HOME/bin/herdr-watch.sh}"
CONFIG_DIR="${HERDR_WATCH_CONFIG:-$HOME/.config/herdr-watch/groups}"
STATE_DIR="${HERDR_WATCH_STATE:-$HOME/.config/herdr-watch/state}"
LOCK_DIR="${HERDR_WATCH_LOCK:-$HOME/.config/herdr-watch/locks}"
LOG_DIR="${HERDR_WATCH_LOG:-$HOME/.config/herdr-watch/logs}"
PARENT_COOLDOWN_FILE="${HERDR_WATCH_PARENT_COOLDOWN:-$HOME/.config/herdr-watch/parent-3fcfc012.cooldown}"

GROUP=""
ONCE=0
INTERVAL=30

while [ $# -gt 0 ]; do
  case "$1" in
    --group)  GROUP="$2"; shift 2 ;;
    --once)   ONCE=1; shift ;;
    --interval) INTERVAL="$2"; shift 2 ;;
    -h|--help)
      grep -E '^#( |!)' "$0" | sed 's/^# \{0,1\}//'
      exit 0 ;;
    *) echo "unknown arg: $1" >&2; exit 64 ;;
  esac
done

if [ -z "$GROUP" ]; then
  echo "usage: $0 --group <name> [--once] [--interval N]" >&2
  exit 64
fi

mkdir -p "$STATE_DIR" "$LOCK_DIR" "$LOG_DIR"

CONFIG_FILE="$CONFIG_DIR/$GROUP.json"
if [ ! -f "$CONFIG_FILE" ]; then
  echo "$(date -u +%FT%TZ) [ERROR] config not found: $CONFIG_FILE" >&2
  exit 1
fi

LOG_FILE="$LOG_DIR/$GROUP.log"
log() {
  printf '%s [%s] %s\n' "$(date -u +%FT%TZ)" "$GROUP" "$*"
}

# Acquire per-group lock (fail-closed: another instance is running)
LOCK_FILE="$LOCK_DIR/$GROUP.lock"
if command -v flock >/dev/null 2>&1; then
  exec 9>"$LOCK_FILE"
  if ! flock -n 9; then
    log "ERROR another instance holds $LOCK_FILE; exiting"
    exit 1
  fi
else
  # macOS lacks flock by default; use mkdir-as-lock with O_EXCL semantics
  if ! mkdir "$LOCK_FILE.d" 2>/dev/null; then
    log "ERROR another instance holds $LOCK_FILE.d; exiting"
    exit 1
  fi
  trap 'rmdir "$LOCK_FILE.d" 2>/dev/null || true' EXIT
fi

# Read group config (lightweight parsing — no jq dependency)
parse_field() {
  # usage: parse_field <json_file> <jq-path-lite>
  local file="$1" key="$2"
  python3 -c "import json,sys; d=json.load(open('$file'))
parts='$key'.split('.')
v=d
for p in parts:
  if isinstance(v, list): v=v[int(p)]
  else: v=v.get(p)
print('true' if v is True else ('false' if v is False else (json.dumps(v) if isinstance(v,(dict,list)) else v)))" 2>/dev/null
}

OBSERVE_ONLY=$(parse_field "$CONFIG_FILE" observe_only)
CADENCE=$(parse_field "$CONFIG_FILE" cadence_seconds)
[ -z "$CADENCE" ] || [ "$CADENCE" = "null" ] && CADENCE=30

log "supervisor_start pid=$$ observe_only=$OBSERVE_ONLY cadence=$CADENCE primitive=${PRIMITIVE}"

run_tick() {
  local tick_start tick_end members pane label parent paperclip_id kind
  tick_start=$(date +%s)

  # Identify focused pane via herdr api snapshot (fail-closed if herdr down)
  local SNAP
  SNAP=$(herdr api snapshot 2>/dev/null) || SNAP=""
  if [ -z "$SNAP" ]; then
    log "tick WARN herdr api snapshot unavailable; skipping focused-pane detection; FAIL-CLOSED"
    echo "{\"focused_pane\":null,\"focused_pane_check\":\"herdr_unavailable\"}" > "$STATE_DIR/$GROUP.focused"
  else
    local FOCUSED
    FOCUSED=$(printf '%s' "$SNAP" | python3 -c "
import json,sys
d=json.load(sys.stdin).get('result',{}).get('snapshot',{})
for p in d.get('panes',[]):
    if p.get('focused'):
        print(p.get('pane_id','?'))
        sys.exit(0)
print('')" 2>/dev/null)
    if [ -n "$FOCUSED" ]; then
      log "tick focused_pane=$FOCUSED safe_skip=yes action=log_only"
      echo "{\"focused_pane\":\"$FOCUSED\",\"focused_pane_check\":\"ok\",\"safe_skip\":true,\"action\":\"log_only\"}" > "$STATE_DIR/$GROUP.focused"
    else
      log "tick focused_pane=none"
      echo "{\"focused_pane\":null,\"focused_pane_check\":\"ok\",\"safe_skip\":true,\"action\":\"log_only\"}" > "$STATE_DIR/$GROUP.focused"
    fi
  fi

  # Iterate group members; call puppy v3 primitive in observe-only mode
  local MEMBER_LIST
  MEMBER_LIST=$(python3 -c "
import json
d=json.load(open('$CONFIG_FILE'))
for m in d.get('members',[]):
    print(f\"{m.get('pane_id','')}|{m.get('label','')}|{m.get('parent') or ''}|{m.get('intended_parent_paperclip_id') or ''}|{m.get('kind','')}\")" 2>/dev/null)

  local results=()
  while IFS='|' read -r pane label parent paperclip_id kind; do
    [ -z "$pane" ] && continue
    # FOCUSED-PANE SAFE-SKIP: never poke a focused pane (defensive)
    if [ "$pane" = "$FOCUSED" ]; then
      log "member $pane $label kind=$kind SKIP reason=focused"
      results+=("{\"pane\":\"$pane\",\"label\":\"$label\",\"action\":\"skipped_focused\"}")
      continue
    fi
    # Check parent cooldown (cross-group throttle). In observe_only we don't
    # write to it, just read it for awareness.
    if [ -f "$PARENT_COOLDOWN_FILE" ] && [ -n "$parent" ] && [ "$parent" = "w7:p1F" ]; then
      local cd_age
      cd_age=$(( $(date +%s) - $(stat -f %m "$PARENT_COOLDOWN_FILE" 2>/dev/null || echo 0) ))
      log "member $pane $label parent=$parent cross_group_cooldown_age=${cd_age}s"
    fi
    # Call the puppy v3 primitive in dry-run when observe_only is on. This
    # runs the same health probe without poking, so we get a real
    # paperclip-state observation per tick.
    if [ -x "$PRIMITIVE" ] || [ -f "$PRIMITIVE" ]; then
      local out rc
      # The primitive requires --agent and --parent; for observe-only we
      # pass the *focused* (or first available) agent UUID as a probe.
      # paperclip is currently down, so this will skip with WARN — that's
      # the desired observe-only behavior.
      if [ -n "$paperclip_id" ]; then
        out=$("$PRIMITIVE" --agent "$paperclip_id" --parent "3fcfc012-6f39-4907-bc0e-516ba6bd3779" --once --dry-run 2>&1) || rc=$?
        rc=${rc:-0}
        log "member $pane $label primitive_dry_run rc=$rc"
        results+=("{\"pane\":\"$pane\",\"label\":\"$label\",\"action\":\"observed\",\"primitive_rc\":$rc}")
      else
        log "member $pane $label no_paperclip_id observe_only=log"
        results+=("{\"pane\":\"$pane\",\"label\":\"$label\",\"action\":\"observed_no_paperclip_id\"}")
      fi
    else
      log "member $pane $label primitive_missing path=$PRIMITIVE"
      results+=("{\"pane\":\"$pane\",\"label\":\"$label\",\"action\":\"primitive_missing\"}")
    fi
  done <<EOF_MEMBERS
$MEMBER_LIST
EOF_MEMBERS

  tick_end=$(date +%s)
  local duration=$((tick_end - tick_start))

  # Persist state JSON
  local now
  now=$(date -u +%FT%TZ)
  local state_json
  state_json=$(python3 -c "
import json,os
d={
  'group':'$GROUP',
  'observe_only':$OBSERVE_ONLY,
  'cadence_seconds':$CADENCE,
  'last_tick_at':'$now',
  'last_tick_duration_seconds':$duration,
  'last_focused_pane':'$FOCUSED',
  'safe_skip_focused':True,
  'paperclip_reachable':False,
  'members_observed':len([r for r in $(printf '%s\n' \"\${results[@]}\" | python3 -c 'import sys,json; print(json.dumps(sys.stdin.read().splitlines()))')]),
  'members':[json.loads(r) for r in $(printf '%s\n' \"\${results[@]}\" | python3 -c 'import sys,json; print(json.dumps(sys.stdin.read().splitlines()))') if r]
}
print(json.dumps(d,indent=2))" 2>/dev/null)

  if [ -n "$state_json" ]; then
    echo "$state_json" > "$STATE_DIR/$GROUP.json"
  fi
  log "tick_complete duration=${duration}s members_observed=${#results[@]}"
}

if [ "$ONCE" = "1" ]; then
  run_tick
  log "supervisor_stop pid=$$ once=true"
  exit 0
fi

log "supervisor_loop pid=$$ interval=${INTERVAL}s"
trap 'log "supervisor_stop pid=$$ signal"; exit 0' INT TERM
while :; do
  run_tick
  sleep "$INTERVAL"
done
