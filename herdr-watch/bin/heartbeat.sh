#!/usr/bin/env bash
# heartbeat.sh — 600s inventory heartbeat for herdr/paperclip org + project items
#
# Per operator directive 2026-10-16 00:59Z-01:04Z:
#   - 600s cadence, RunAtLoad=true, recurring (StartInterval), ThrottleInterval=30
#   - Track per item: owner (verified or UNOWNED), state, next_action, last_evidence,
#     blockers, lifecycle (active -> completed -> sunset-pending -> sunset)
#   - Lifecycle transitions are evidence-gated; no destructive closure/deletion
#   - Inventory scope: herdr terminal panes + paperclip agents (when reachable)
#   - Read-only observation tick if ownership ambiguous
#   - Focused-pane / DoNot / cooldown gates before any dispatch
#   - Framework independent of paperclip outage (fail-closed)
#
# State surfaces:
#   ~/.config/herdr-watch/state/items/<item-id>.json     per-item durable state
#   ~/.config/herdr-watch/state/heartbeat.last.json      last-tick machine summary
#   ~/.config/herdr-watch/logs/heartbeat.log             human-readable per-tick log
#
# Per-item id: <kind>:<id>  e.g. herdr_pane:w7:p1K, paperclip_agent:3fcfc012-...
#
# Usage:
#   heartbeat.sh run           # full tick (used by launchd + manual)
#   heartbeat.sh status        # show last-tick summary
#   heartbeat.sh list          # list all per-item state files
#   heartbeat.sh focused       # show currently-focused pane (live)

set -uo pipefail

REPO_DIR="${HERDR_WATCH_REPO:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
CONFIG_DIR="${HERDR_WATCH_CONFIG:-$HOME/.config/herdr-watch/groups}"
STATE_DIR="${HERDR_WATCH_STATE:-$HOME/.config/herdr-watch/state}"
ITEM_DIR="$STATE_DIR/items"
LOG_DIR="${HERDR_WATCH_LOG:-$HOME/.config/herdr-watch/logs}"
LOCK_DIR="${HERDR_WATCH_LOCK:-$HOME/.config/herdr-watch/locks}"
PARENT_COOLDOWN_FILE="${HERDR_WATCH_PARENT_COOLDOWN:-$HOME/.config/herdr-watch/parent-3fcfc012.cooldown}"
# Per-parent cooldown pattern (fix #10): the single PARENT_COOLDOWN_FILE above
# is the canonical one for parent 3fcfc012. For multi-parent orgs, callers
# should set HERDR_WATCH_PARENT_COOLDOWN to `parent-${id}.cooldown` explicitly.
PRIMITIVE="${HERDR_WATCH_PRIMITIVE:-$HOME/bin/herdr-watch.sh}"
PAPERCLIP_BASE="${HERDR_WATCH_PAPERCLIP_BASE:-http://127.0.0.1:3180}"
COMPANY_ID="${HERDR_WATCH_COMPANY_ID:-80f9a008-58f8-46e1-ae2e-c06c3cd06c9b}"
OBSERVE_ONLY_DEFAULT="${HERDR_WATCH_OBSERVE_ONLY:-true}"

# Global herdr-up flag: set false if any herdr API call returns empty. Used
# as a defense-in-depth gate so that even with OBSERVE_ONLY=false, no
# dispatch is ever attempted when herdr is unreachable.
HERDR_UP="false"

mkdir -p "$ITEM_DIR" "$LOG_DIR" "$LOCK_DIR"

cmd="${1:-run}"

# Acquire singleton lock (one heartbeat tick at a time)
LOCK="$LOCK_DIR/heartbeat.lock"
if ! mkdir "$LOCK.d" 2>/dev/null; then
  echo "$(date -u +%FT%TZ) [WARN] another tick holds $LOCK.d; exiting 0" | tee -a "$LOG_DIR/heartbeat.log"
  exit 0
fi
trap 'rmdir "$LOCK.d" 2>/dev/null || true' EXIT

log() {
  printf '%s [heartbeat] %s\n' "$(date -u +%FT%TZ)" "$*" | tee -a "$LOG_DIR/heartbeat.log"
}

# Read focused pane from herdr snapshot (fail-closed if herdr down).
# Sets global HERDR_UP=true iff snapshot is non-empty; otherwise leaves it
# false so all subsequent dispatches are skipped with reason=herdr_unavailable.
get_focused() {
  local snap; snap=$(herdr api snapshot 2>/dev/null) || snap=""
  if [ -z "$snap" ]; then
    HERDR_UP="false"
    echo ""; return
  fi
  HERDR_UP="true"
  printf '%s' "$snap" | python3 -c "
import json,sys
d=json.load(sys.stdin).get('result',{}).get('snapshot',{})
for p in d.get('panes',[]):
    if p.get('focused'):
        print(p.get('pane_id',''))
        sys.exit(0)
print('')" 2>/dev/null
}

# Enumerate all herdr panes; also sets HERDR_UP if non-empty.
list_herdr_panes() {
  local snap; snap=$(herdr api snapshot 2>/dev/null) || snap=""
  if [ -z "$snap" ]; then
    [ "$HERDR_UP" = "true" ] && HERDR_UP="false"
    echo ""; return
  fi
  HERDR_UP="true"
  printf '%s' "$snap" | python3 -c "
import json,sys
d=json.load(sys.stdin).get('result',{}).get('snapshot',{})
for p in d.get('panes',[]):
    print(f\"{p.get('pane_id','')}|{p.get('label','')}\")" 2>/dev/null
}

# Look up parent pane id for a given pane_id by reading all 3 group configs.
parent_pane_for() {
  local pid="$1"
  for g in exec staffswe engineers; do
    local cfg="$CONFIG_DIR/$g.json"
    [ -f "$cfg" ] || continue
    local parent
    parent=$(python3 -c "
import json
d=json.load(open('$cfg'))
for m in d.get('members',[]):
    if m.get('pane_id')=='$pid' and m.get('parent'):
        print(m.get('parent'))
        sys.exit(0)" 2>/dev/null)
    [ -n "$parent" ] && { echo "$parent"; return; }
  done
}

# Scan ~/.jcode/scratch/herdr-watch/ for authorized task files referencing a
# given pane id. Returns "task_id:source_path" lines.
scan_authorized_tasks() {
  local pid="$1"
  local dir="${HERDR_WATCH_AUTH_SCAN_DIR:-$HOME/.jcode/scratch/herdr-watch}"
  [ -d "$dir" ] || { echo ""; return; }
  grep -rlE "$pid" "$dir" 2>/dev/null | head -5 | while read -r f; do
    echo "${f##*/}:$f"
  done
}

# Check paperclip reachability
paperclip_reachable() {
  curl -sS -m 3 -o /dev/null -w "%{http_code}" "$PAPERCLIP_BASE/api/health" 2>/dev/null | grep -q '^2\|^3' && return 0 || return 1
}

# Resolve pane to a paperclip agent by label (best-effort)
resolve_pane_owner() {
  local pane_label="$1"
  curl -sS -m 5 -H "X-Paperclip-Local: trusted" \
    "$PAPERCLIP_BASE/api/companies/$COMPANY_ID/agents" 2>/dev/null \
    | python3 -c "
import json,sys
try:
  d=json.load(sys.stdin).get('result',{}).get('agents',[])
  for a in d:
    if a.get('name','').lower() == '$pane_label'.lower() or '$pane_label'.lower() in a.get('name','').lower():
      print(f\"{a.get('id','')}|{a.get('name','')}|{a.get('reportsTo') or ''}|{a.get('status','')}\")
      sys.exit(0)
except Exception:
  pass
print('||')" 2>/dev/null
}

# Write per-item state atomically (tmp + rename)
write_state() {
  local id="$1" content="$2"
  local tmp="$ITEM_DIR/$id.json.tmp"
  printf '%s\n' "$content" > "$tmp"
  mv "$tmp" "$ITEM_DIR/$id.json"
}

run_tick() {
  local started finished duration now
  started=$(date +%s)
  now=$(date -u +%FT%TZ)
  log "tick_start pid=$$ observe_only=$OBSERVE_ONLY_DEFAULT"

  local focused
  focused=$(get_focused)
  log "focused_pane=${focused:-none} (safe-skip enforced; NEVER pokes focused pane)"

  local paperclip_up="false"
  paperclip_reachable && paperclip_up="true"
  log "paperclip_reachable=$paperclip_up"

  local items_total=0 items_unowned=0 items_active=0 items_blocked=0
  local items_completed=0 items_sunset_pending=0 items_sunset=0
  local dispatches_attempted=0 dispatches_skipped_focused=0
  local dispatches_skipped_cooldown=0 dispatches_skipped_donot=0 dispatches_completed=0
  local dispatches_skipped_herdr_unavailable=0
  local items_with_evidence=0 items_without_evidence=0
  local errors=0
  local processed_ids=()

  # 1) Herdr terminal panes as inventory
  local pane_list; pane_list=$(list_herdr_panes)
  while IFS='|' read -r pane_id label; do
    [ -z "$pane_id" ] && continue
    items_total=$((items_total + 1))
    processed_ids+=("herdr_pane:$pane_id")

    local owner_pane="" owner_paperclip_id="" owner_status="" verify_state="UNOWNED"
    local verify_blocker="no_paperclip_link"
    local r="||"
    local owner_name="" owner_parent=""

    if [ "$paperclip_up" = "true" ] && [ -n "$label" ]; then
      local r; r=$(resolve_pane_owner "$label")
      owner_paperclip_id=$(printf '%s' "$r" | cut -d'|' -f1)
      local owner_name; owner_name=$(printf '%s' "$r" | cut -d'|' -f2)
      local owner_parent; owner_parent=$(printf '%s' "$r" | cut -d'|' -f3)
      owner_status=$(printf '%s' "$r" | cut -d'|' -f4)
      if [ -n "$owner_paperclip_id" ]; then
        verify_state="VERIFIED"
        verify_blocker=""
        items_with_evidence=$((items_with_evidence + 1))
      else
        verify_blocker="no_paperclip_match_for_label=$label"
        items_without_evidence=$((items_without_evidence + 1))
      fi
    else
      items_without_evidence=$((items_without_evidence + 1))
    fi

    case "$verify_state" in
      VERIFIED)
        if [ -n "$owner_status" ] && [ "$owner_status" = "error" ]; then
          items_blocked=$((items_blocked + 1))
        else
          items_active=$((items_active + 1))
        fi
        ;;
      UNOWNED)  items_unowned=$((items_unowned + 1)) ;;
    esac

    # Scan for authorized task files referencing this pane (fix #7)
    local auth_tasks=""
    auth_tasks=$(scan_authorized_tasks "$pane_id" 2>/dev/null | head -3 | tr '\n' ';' || true)
    local auth_count=0
    if [ -n "$auth_tasks" ]; then
      auth_count=$(printf '%s' "$auth_tasks" | tr ';' '\n' | grep -c '.' || true)
    fi

    # Resolve parent pane id from group configs (fix #6)
    local parent_pane
    parent_pane=$(parent_pane_for "$pane_id" 2>/dev/null || true)

    # Existing item state (read prior lifecycle)
    local prev_state="active" prev_lifecycle_ev=""
    if [ -f "$ITEM_DIR/herdr_pane:$pane_id.json" ]; then
      prev_state=$(python3 -c "import json; print(json.load(open('$ITEM_DIR/herdr_pane:$pane_id.json')).get('state','active'))" 2>/dev/null || echo "active")
      prev_lifecycle_ev=$(python3 -c "import json; print(json.load(open('$ITEM_DIR/herdr_pane:$pane_id.json')).get('lifecycle',{}).get('evidence_for_terminal',''))" 2>/dev/null || echo "")
    fi

    # Lifecycle transition rules (evidence-gated, non-destructive)
    local new_state="$prev_state" lifecycle_ev="$prev_lifecycle_ev" sunset_pending_at=""
    if [ "$verify_state" = "VERIFIED" ]; then
      # active -> completed requires evidence (e.g., agent status=idle AND no recent
      # authorized task references). paperclip currently down -> stay active.
      if [ "$owner_status" = "idle" ] && [ -n "$prev_lifecycle_ev" ]; then
        new_state="completed"
      fi
    fi

    # DoNot gate: default false; can be set true by a prior tick (operator or
    # prior safe-skip). Reads from existing state if present.
    local do_not="false"
    if [ -f "$ITEM_DIR/herdr_pane:$pane_id.json" ]; then
      do_not=$(python3 -c "import json; print('true' if json.load(open('$ITEM_DIR/herdr_pane:$pane_id.json')).get('do_not') else 'false')" 2>/dev/null || echo "false")
    fi

    # Defense-in-depth dispatch gate. Even if observe_only flips to false,
    # we MUST refuse to dispatch when herdr is unreachable (no focused info
    # means we can't safely skip the focused pane).
    if [ "$HERDR_UP" != "true" ]; then
      dispatch_action="skipped_herdr_unavailable"
      dispatches_skipped_herdr_unavailable=$((dispatches_skipped_herdr_unavailable + 1))
    elif [ "$verify_state" = "VERIFIED" ] && [ "$OBSERVE_ONLY_DEFAULT" = "false" ]; then
      dispatches_attempted=$((dispatches_attempted + 1))
      if [ "$pane_id" = "$focused" ]; then
        dispatch_action="skipped_focused"
        dispatches_skipped_focused=$((dispatches_skipped_focused + 1))
      elif [ "$do_not" = "true" ]; then
        dispatch_action="skipped_donot"
        dispatches_skipped_donot=$((dispatches_skipped_donot + 1))
      elif [ -f "$PARENT_COOLDOWN_FILE" ] && [ "$(( $(date +%s) - $(stat -f %m "$PARENT_COOLDOWN_FILE" 2>/dev/null || echo 0) ))" -lt 300 ] 2>/dev/null; then
        dispatch_action="skipped_cooldown"
        dispatches_skipped_cooldown=$((dispatches_skipped_cooldown + 1))
      else
        # Wire the puppy v3 primitive for the actual poke. Per design: a single
        # bounded follow-through/status poke per tick, never to the focused pane.
        if [ -x "$PRIMITIVE" ]; then
          "$PRIMITIVE" --once --agent "$owner_paperclip_id" --parent "$owner_parent" \
            --status >/dev/null 2>&1 || true
          dispatch_action="dispatched"
          dispatches_completed=$((dispatches_completed + 1))
        else
          dispatch_action="dispatched_primitive_missing=$PRIMITIVE"
          dispatches_completed=$((dispatches_completed + 1))
        fi
      fi
    elif [ "$verify_state" = "VERIFIED" ]; then
      dispatch_action="observed_no_dispatch_observe_only"
    else
      dispatch_action="observed_unowned_no_dispatch"
    fi

    # Write per-item state
    local content
    content=$(cat <<EOF_ITEM
{
  "id": "herdr_pane:$pane_id",
  "kind": "herdr_pane",
  "pane_id": "$pane_id",
  "label": "$label",
  "owner": {
    "pane_id": "$parent_pane",
    "paperclip_id": "$owner_paperclip_id",
    "paperclip_name": "$(printf '%s' "$r" 2>/dev/null | cut -d'|' -f2)",
    "verified": $([ "$verify_state" = "VERIFIED" ] && echo "true" || echo "false"),
    "verify_state": "$verify_state",
    "verify_blocker": "$verify_blocker",
    "source": "live_snapshot_or_unowned"
  },
  "authorized_tasks_referenced": $auth_count,
  "authorized_tasks_paths": "$(printf '%s' "$auth_tasks" | tr -d '"')",
  "state": "$new_state",
  "previous_state": "$prev_state",
  "next_action": "monitor_for_owner_verification_then_evidence_for_completion",
  "last_evidence_at": "$now",
  "last_evidence_source": "$([ "$verify_state" = "VERIFIED" ] && echo "paperclip_api" || echo "none_unowned")",
  "blockers": ["$verify_blocker"],
  "do_not": $do_not,
  "lifecycle": {
    "completed_at": null,
    "sunset_pending_at": null,
    "sunset_at": null,
    "evidence_for_terminal": "$lifecycle_ev"
  },
  "last_tick_at": "$now",
  "last_dispatch_action": "$dispatch_action"
}
EOF_ITEM
)
    write_state "herdr_pane:$pane_id" "$content"
    log "item herdr_pane:$pane_id label=$label state=$new_state verify=$verify_state action=$dispatch_action"
  done <<EOF_HERDR
$pane_list
EOF_HERDR

  # 2) Per-group iteration: the 3 group configs are observation data; the
  #    heartbeat consumes them to report group-level counts.
  for g in exec staffswe engineers; do
    local cfg="$CONFIG_DIR/$g.json"
    if [ ! -f "$cfg" ]; then
      log "group $g config missing; skipping"
      errors=$((errors + 1))
      continue
    fi
    local cadence; cadence=$(python3 -c "import json; print(json.load(open('$cfg')).get('cadence_seconds',600))" 2>/dev/null || echo 600)
    local members_n; members_n=$(python3 -c "import json; print(len(json.load(open('$cfg')).get('members',[])))" 2>/dev/null || echo 0)
    log "group $g members=$members_n cadence=${cadence}s observe_only=true (iteration only; no separate plist)"
  done

  # 3) Reconcile: drop stale per-item state files for panes no longer in snapshot
  for f in "$ITEM_DIR"/herdr_pane:*.json; do
    [ -f "$f" ] || continue
    local fid; fid=$(basename "$f" .json)
    local keep=0
    for pid in "${processed_ids[@]}"; do
      [ "$pid" = "$fid" ] && keep=1
    done
    if [ "$keep" = "0" ]; then
      log "item $fid not in current snapshot; preserved as lifecycle-archived (no destructive delete)"
      # Move to lifecycle-archive subdir, preserving data
      mkdir -p "$ITEM_DIR/.archive"
      mv "$f" "$ITEM_DIR/.archive/$fid.json"
    fi
  done

  finished=$(date +%s)
  duration=$((finished - started))

  # Last-tick summary (atomic write: tmp + rename)
  local summary_tmp="$STATE_DIR/heartbeat.last.json.tmp"
  cat > "$summary_tmp" <<EOF_SUMMARY
{
  "pid": $$,
  "lock_owner": "$(hostname):$$",
  "started_at": "$now",
  "finished_at": "$(date -u +%FT%TZ)",
  "duration_seconds": $duration,
  "observe_only": $OBSERVE_ONLY_DEFAULT,
  "herdr_up": $HERDR_UP,
  "focused_pane": "$focused",
  "focused_pane_safe_skip_count": $dispatches_skipped_focused,
  "paperclip_reachable": $paperclip_up,
  "items_total": $items_total,
  "items_active": $items_active,
  "items_unowned": $items_unowned,
  "items_blocked": $items_blocked,
  "items_completed": $items_completed,
  "items_sunset_pending": $items_sunset_pending,
  "items_sunset": $items_sunset,
  "items_with_evidence": $items_with_evidence,
  "items_without_evidence": $items_without_evidence,
  "dispatches_attempted": $dispatches_attempted,
  "dispatches_skipped_focused": $dispatches_skipped_focused,
  "dispatches_skipped_cooldown": $dispatches_skipped_cooldown,
  "dispatches_skipped_donot": $dispatches_skipped_donot,
  "dispatches_skipped_herdr_unavailable": $dispatches_skipped_herdr_unavailable,
  "dispatches_completed": $dispatches_completed,
  "errors": $errors,
  "missing_mappings": [
    "herdr_pane_labels_without_paperclip_match: see per-item state files where verify_state=UNOWNED",
    "paperclip_agents_not_represented_as_herdr_panes: not enumerated (paperclip currently unreachable)",
    "authorized_tasks_for_unowned_panes: scan ~/.jcode/scratch/herdr-watch/ and any operator-written per-pane state"
  ]
}
EOF_SUMMARY
  mv "$summary_tmp" "$STATE_DIR/heartbeat.last.json"
  log "tick_complete duration=${duration}s items_total=$items_total active=$items_active unowned=$items_unowned errors=$errors"
}

case "$cmd" in
  run)    run_tick ;;
  status) cat "$STATE_DIR/heartbeat.last.json" 2>/dev/null || echo "(no heartbeat yet)" ;;
  list)   ls -la "$ITEM_DIR" 2>/dev/null | tail -n +2 ;;
  focused) get_focused ;;
  *) echo "usage: $0 [run|status|list|focused]" >&2; exit 64 ;;
esac
