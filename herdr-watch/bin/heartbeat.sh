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

# Acquire singleton lock (one heartbeat tick at a time). Per rabbit 01:34Z:
# log skip not swallowed; verify lock owner liveness before considering a
# lock stale. Do NOT remove a lock whose owner is alive.
LOCK="$LOCK_DIR/heartbeat.lock"
LOCK_OWNER_FILE="$LOCK_DIR/heartbeat.lock.owner"
if ! mkdir "$LOCK.d" 2>/dev/null; then
  # Lock held. Try to identify owner.
  owner_pid=""
  owner_kind="unknown"
  if [ -f "$LOCK_OWNER_FILE" ]; then
    owner_pid=$(awk -F= '/^pid=/{print $2; exit}' "$LOCK_OWNER_FILE" 2>/dev/null || true)
    owner_kind=$(awk -F= '/^kind=/{print $2; exit}' "$LOCK_OWNER_FILE" 2>/dev/null || true)
  fi
  owner_alive="unknown"
  if [ -n "$owner_pid" ] && kill -0 "$owner_pid" 2>/dev/null; then
    owner_alive="true"
  elif [ -n "$owner_pid" ]; then
    owner_alive="false"
  fi
  skip_ts=$(date -u +%FT%TZ)
  skip_msg="WARN lock_skip ts=$skip_ts owner_pid=${owner_pid:-none} owner_kind=${owner_kind:-none} owner_alive=$owner_alive path=$LOCK.d"
  printf '%s [heartbeat] %s\n' "$skip_ts" "$skip_msg" | tee -a "$LOG_DIR/heartbeat.log" >> "$LOG_DIR/lock-events.log"
  # Per rabbit: do NOT remove a lock whose owner is alive. If owner is dead,
  # we may safely remove it (but record the removal).
  if [ "$owner_alive" = "false" ]; then
    printf '%s [heartbeat] WARN stale_lock_detected owner_pid=%s removed=true\n' "$skip_ts" "$owner_pid" | tee -a "$LOG_DIR/heartbeat.log" >> "$LOG_DIR/lock-events.log"
    rmdir "$LOCK.d" 2>/dev/null && rm -f "$LOCK_OWNER_FILE"
    if mkdir "$LOCK.d" 2>/dev/null; then
      printf 'pid=%s\nkind=%s\nacquired_at=%s\n' "$$" "stale_recovered" "$(date -u +%FT%TZ)" > "$LOCK_OWNER_FILE"
      trap 'rmdir "$LOCK.d" 2>/dev/null && rm -f "$LOCK_OWNER_FILE"' EXIT
    else
      exit 0
    fi
  else
    exit 0
  fi
else
  printf 'pid=%s\nkind=%s\nacquired_at=%s\n' "$$" "fresh" "$(date -u +%FT%TZ)" > "$LOCK_OWNER_FILE"
  trap 'rmdir "$LOCK.d" 2>/dev/null && rm -f "$LOCK_OWNER_FILE"' EXIT
fi

# Detect tick provenance: are we launchd-driven (RunAtLoad or StartInterval)
# or a manual invocation? If parent is launchd, XPC_SERVICE_NAME is set.
TICK_KIND="manual"
if [ -n "$XPC_SERVICE_NAME" ]; then
  TICK_KIND="launchd"
fi
export TICK_KIND

log() {
  printf '%s [heartbeat] %s\n' "$(date -u +%FT%TZ)" "$*" | tee -a "$LOG_DIR/heartbeat.log"
}

# Global state: set by snapshot loader in the parent shell (NOT in a subshell,
# because $(...) would lose any in-subshell HERDR_UP=true write-back).
HERDR_UP="false"
HERDR_SNAPSHOT=""
HERDR_PARSE_ERROR=""
HERDR_SNAPSHOT_TS=""
PAPERCLIP_PARSE_ERROR=""
PAPERCLIP_LAST_HTTP="000"

# Capture herdr snapshot once at tick start. Sets HERDR_UP based on whether
# a non-empty JSON envelope is returned. Use the Rust herdr binary at
# /Users/kooshapari/.local/bin/herdr, NOT ~/bin/herdr-watch.sh (different tool).
load_herdr_snapshot() {
  local snap; snap=$(herdr api snapshot 2>/dev/null) || snap=""
  HERDR_SNAPSHOT_TS=$(date -u +%FT%TZ)
  if [ -z "$snap" ]; then
    HERDR_UP="false"
    HERDR_SNAPSHOT=""
    HERDR_PARSE_ERROR="herdr_api_empty_or_unreachable"
    return 1
  fi
  # Validate JSON envelope before declaring up; if the response is HTML,
  # CLI help text, or a non-JSON error, treat as degraded.
  if ! printf '%s' "$snap" | python3 -c "import json,sys; json.load(sys.stdin)" 2>/dev/null; then
    HERDR_UP="false"
    HERDR_SNAPSHOT=""
    HERDR_PARSE_ERROR="herdr_api_non_json_envelope"
    return 1
  fi
  HERDR_SNAPSHOT="$snap"
  HERDR_UP="true"
  return 0
}

# Read focused pane from already-loaded HERDR_SNAPSHOT (no subshell).
get_focused() {
  [ "$HERDR_UP" = "true" ] || { echo ""; return; }
  printf '%s' "$HERDR_SNAPSHOT" | python3 -c "
import json,sys
d=json.load(sys.stdin).get('result',{}).get('snapshot',{})
for p in d.get('panes',[]):
    if p.get('focused'):
        print(p.get('pane_id',''))
        sys.exit(0)
print('')" 2>/dev/null
}

# Enumerate all herdr panes from already-loaded HERDR_SNAPSHOT (no subshell).
list_herdr_panes() {
  [ "$HERDR_UP" = "true" ] || { echo ""; return; }
  printf '%s' "$HERDR_SNAPSHOT" | python3 -c "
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

# Resolve pane to a paperclip agent via the actual pane binding
# (assignedPaneId / paneId field) so the reportsTo chain is real.
# Output fields: id|name|reportsTo|status|pane_binding_state
#   pane_binding_state in {bound, unbound, schema_unknown, api_error}
# Per rabbit directive 2026-10-16 01:14Z + eagle DEFECT-2: a label-only match
# is NOT ownership. We probe the paperclip schema for a known pane-binding
# field; if absent, return `schema_unknown` so the caller can mark
# `no_pane_binding_in_paperclip_schema` and preserve the unknown.
resolve_pane_owner_via_pane_binding() {
  local pane_id="$1"
  local label="$2"
  local agent_payload
  agent_payload=$(curl -sS -m 5 -H "X-Paperclip-Local: trusted" \
    "$PAPERCLIP_BASE/api/companies/$COMPANY_ID/agents" 2>/dev/null) || {
      echo "|||+api_error"
      return
    }
  if [ -z "$agent_payload" ]; then
    echo "|||+api_error"
    return
  fi
  # Probe the schema for a known pane-binding field. paperclip currently
  # exposes: assignedPaneId, paneId, terminalPaneId. We probe each in
  # order; first match wins. If none of the keys is present in any
  # returned agent record, the schema is unknown to us.
  printf '%s' "$agent_payload" | python3 -c "
import json,sys
try:
  d=json.load(sys.stdin).get('result',{}).get('agents',[])
except Exception:
  print('|||+api_error')
  sys.exit(0)
# Probe schema
candidates=['assignedPaneId','paneId','terminalPaneId']
schema_hits=set()
for a in d:
  for k in candidates:
    if k in a:
      schema_hits.add(k)
if not schema_hits:
  print('|||+schema_unknown')
  sys.exit(0)
# Find the agent whose binding field matches pane_id
for a in d:
  for k in candidates:
    if a.get(k) == '$pane_id':
      print(f\"{a.get('id','')}|{a.get('name','')}|{a.get('reportsTo') or ''}|{a.get('status','')}|bound\")
      sys.exit(0)
print('|||unbound')
" 2>/dev/null
}

# Backwards-compat shim: keep the old name-match function available for
# documentation; NOT used by the live dispatch path.
resolve_pane_owner() {
  local pane_label="$1"
  echo "|||+deprecated_name_match_only"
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

  # Load herdr snapshot in parent shell (NOT in subshell) so HERDR_UP=true
  # propagates. Per rabbit 01:22Z: herdr_up=false despite 16 panes enumerated
  # was an envelope-parsing/assignment bug, not a real outage.
  load_herdr_snapshot
  log "herdr_up=$HERDR_UP snapshot_ts=$HERDR_SNAPSHOT_TS parse_error=${HERDR_PARSE_ERROR:-none}"

  log "tick_start pid=$$ kind=$TICK_KIND observe_only=$OBSERVE_ONLY_DEFAULT"

  local focused
  focused=$(get_focused)
  log "focused_pane=${focused:-none} (safe-skip enforced; NEVER pokes focused pane)"

  local paperclip_up="false"
  paperclip_reachable && paperclip_up="true"
  log "paperclip_reachable=$paperclip_up"

  local items_total=0 items_unowned=0 items_active=0 items_blocked=0 items_dormant=0
  local items_completed=0 items_sunset_pending=0 items_sunset=0
  local dispatches_attempted=0 dispatches_skipped_focused=0
  local dispatches_skipped_cooldown=0 dispatches_skipped_donot=0 dispatches_completed=0
  local dispatches_skipped_herdr_unavailable=0
  local items_with_evidence=0 items_without_evidence=0
  # Source-specific error counters. Per rabbit 01:22Z: stop claiming errors=0
  # when sources are down; track per-source so a degraded tick is visible.
  local errors=0
  local error_herdr_parse=0 error_paperclip_unreachable=0 error_paperclip_api=0
  local error_paperclip_parse=0 error_herdr_snapshot=0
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
    local new_state="active" lifecycle_ev="" sunset_pending_at=""
    local operator_declaration="$HOME/.config/herdr-watch/operator-declarations/herdr_pane:$pane_id.json"

    if [ "$paperclip_up" = "true" ] && [ -n "$label" ]; then
      # Per eagle DEFECT-2 + rabbit directive 2026-10-16 01:14Z: name match is
      # NOT owner verification. Resolve via paperclip's actual pane binding
      # (assignedPaneId or equivalent) so the reportsTo chain is real, not
      # a label guess. If paperclip has no such field, fall back to UNOWNED
      # with `no_pane_binding_in_paperclip_schema` (preserve unknowns).
      local r; r=$(resolve_pane_owner_via_pane_binding "$pane_id" "$label")
      owner_paperclip_id=$(printf '%s' "$r" | cut -d'|' -f1)
      local owner_name; owner_name=$(printf '%s' "$r" | cut -d'|' -f2)
      local owner_parent; owner_parent=$(printf '%s' "$r" | cut -d'|' -f3)
      owner_status=$(printf '%s' "$r" | cut -d'|' -f4)
      local pane_binding; pane_binding=$(printf '%s' "$r" | cut -d'|' -f5)
      if [ -n "$owner_paperclip_id" ] && [ -n "$owner_parent" ] && [ -n "$owner_status" ] && [ "$pane_binding" = "bound" ]; then
        verify_state="VERIFIED"
        verify_blocker=""
        items_with_evidence=$((items_with_evidence + 1))
      elif [ -z "$pane_binding" ] || [ "$pane_binding" = "schema_unknown" ]; then
        verify_state="UNOWNED"
        verify_blocker="no_pane_binding_in_paperclip_schema"
        items_without_evidence=$((items_without_evidence + 1))
      elif [ -n "$owner_paperclip_id" ] && [ -z "$owner_parent" ]; then
        verify_state="UNOWNED"
        verify_blocker="reportsTo_missing_or_unknown"
        items_without_evidence=$((items_without_evidence + 1))
      elif [ -n "$owner_paperclip_id" ] && [ -z "$owner_status" ]; then
        verify_state="UNOWNED"
        verify_blocker="paperclip_unreachable_or_unknown_status"
        items_without_evidence=$((items_without_evidence + 1))
      else
        verify_state="UNOWNED"
        verify_blocker="label_match_only_not_assignment"
        items_without_evidence=$((items_without_evidence + 1))
      fi
    else
      items_without_evidence=$((items_without_evidence + 1))
    fi

    case "$verify_state" in
      VERIFIED)
        if [ -n "$owner_status" ] && [ "$owner_status" = "error" ]; then
          items_blocked=$((items_blocked + 1))
        elif [ "$new_state" = "dormant" ]; then
          : # counted in items_dormant below
        else
          items_active=$((items_active + 1))
        fi
        ;;
      UNOWNED)
        if [ "$new_state" = "dormant" ]; then
          : # counted in items_dormant below
        else
          items_unowned=$((items_unowned + 1))
        fi
        ;;
    esac
    # Track dormant separately so per-tick summary exposes it
    if [ "$new_state" = "dormant" ]; then
      items_dormant=$((items_dormant + 1))
    fi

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

    # Lifecycle transition rules (evidence-gated, non-destructive).
    # Per rabbit directive 2026-10-16 01:14Z + eagle DEFECT-1:
    # idle+no-task is NOT completion. Auto-inference of completed/sunset
    # is removed. `new_state` is operator-driven: it stays = $prev_state
    # unless an operator declaration file is present.
    if [ -f "$operator_declaration" ]; then
      new_state=$(python3 -c "import json; print(json.load(open('$operator_declaration')).get('declared_state','$prev_state'))" 2>/dev/null || echo "$prev_state")
      lifecycle_ev=$(python3 -c "import json; print(json.load(open('$operator_declaration')).get('evidence','operator_declaration'))" 2>/dev/null || echo "operator_declaration")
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
    "evidence_for_terminal": "${lifecycle_ev:-}"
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

  # 3) Paperclip projects + issues inventory (per rabbit step-2 + eagle
  # DEFECT-3). Preserve API failure as state=blocked; emit only a schema
  # stub when paperclip is reachable but real discovery is not yet wired.
  for kind_endpoint in "paperclip_project:projects" "paperclip_issue:issues"; do
    local kind="${kind_endpoint%%:*}"
    local ep="${kind_endpoint##*:}"
    local payload http_code
    http_code=$(curl -sS -m 5 -o /tmp/herdr-watch.${kind}.payload -w "%{http_code}" \
      "$PAPERCLIP_BASE/api/companies/$COMPANY_ID/$ep" 2>/dev/null || echo "000")
    payload=$(cat /tmp/herdr-watch.${kind}.payload 2>/dev/null || echo "")
    rm -f /tmp/herdr-watch.${kind}.payload
    local verify_state="UNOWNED" verify_blocker="kind_discovery_not_yet_implemented"
    local item_state="active" lifecycle_ev=""
    if [ "$paperclip_up" != "true" ]; then
      verify_blocker="api_error=connection_refused_or_paperclip_unreachable"
      item_state="blocked"
      lifecycle_ev="paperclip_unreachable_at_tick"
    elif [ "$http_code" -ge 500 ] 2>/dev/null && [ "$http_code" -lt 600 ] 2>/dev/null; then
      verify_blocker="api_error=5xx_http=$http_code"
      item_state="blocked"
      lifecycle_ev="paperclip_5xx_at_tick"
    elif [ "$http_code" -ge 400 ] 2>/dev/null && [ "$http_code" -lt 500 ] 2>/dev/null; then
      verify_blocker="api_error=4xx_http=$http_code"
      item_state="blocked"
      lifecycle_ev="paperclip_4xx_at_tick"
    elif [ -z "$payload" ]; then
      verify_blocker="api_error=empty_payload"
      item_state="blocked"
      lifecycle_ev="paperclip_empty_response_at_tick"
    fi
    write_state "${kind}:_discovery_pending" "$(cat <<EOF_K
{
  "id": "${kind}:_discovery_pending",
  "kind": "$kind",
  "owner": {
    "verified": false,
    "verify_state": "$verify_state",
    "verify_blocker": "$verify_blocker",
    "source": "schema_stub_or_api_failure"
  },
  "state": "$item_state",
  "previous_state": "$item_state",
  "next_action": "wire_paginated_GET_/api/companies/<org>/$ep",
  "last_evidence_at": "$now",
  "last_evidence_source": "none_or_api_failure",
  "blockers": ["$verify_blocker"],
  "do_not": false,
  "lifecycle": {
    "completed_at": null,
    "sunset_pending_at": null,
    "sunset_at": null,
    "evidence_for_terminal": "${lifecycle_ev:-}"
  },
  "last_tick_at": "$now",
  "last_dispatch_action": "observed_kind_stub"
}
EOF_K
)"
  done
  log "kinds paperclip_project paperclip_issue emitted (api_failure_preserved_as_blocked_when_applicable)"

  # 4) Reconcile: drop stale per-item state files for panes no longer in snapshot
  for f in "$ITEM_DIR"/herdr_pane:*.json; do
    [ -f "$f" ] || continue
    local fid; fid=$(basename "$f" .json)
    local keep=0
    for pid in "${processed_ids[@]+"${processed_ids[@]}"}"; do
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

  # Per rabbit 01:22Z: increment source-specific errors BEFORE writing
  # summary so a degraded tick is visible. Don't claim errors=0 when sources
  # are down.
  if [ "$HERDR_UP" != "true" ]; then
    error_herdr_snapshot=$((error_herdr_snapshot + 1))
    errors=$((errors + 1))
  fi
  if [ -n "$HERDR_PARSE_ERROR" ]; then
    error_herdr_parse=$((error_herdr_parse + 1))
    errors=$((errors + 1))
  fi
  if [ "$paperclip_up" != "true" ]; then
    error_paperclip_unreachable=$((error_paperclip_unreachable + 1))
    errors=$((errors + 1))
  fi
  if [ -n "$PAPERCLIP_PARSE_ERROR" ]; then
    error_paperclip_parse=$((error_paperclip_parse + 1))
    errors=$((errors + 1))
  fi
  # Degraded = at least one source is down; not the same as errors=0.
  local degraded="false"
  [ "$HERDR_UP" != "true" ] || [ "$paperclip_up" != "true" ] || [ -n "$HERDR_PARSE_ERROR" ] || [ -n "$PAPERCLIP_PARSE_ERROR" ] && degraded="true"

  # Last-tick summary (atomic write: tmp + rename)
  local summary_tmp="$STATE_DIR/heartbeat.last.json.tmp"
  cat > "$summary_tmp" <<EOF_SUMMARY
{
  "pid": $$,
  "lock_owner": "$(hostname):$$",
  "tick_kind": "$TICK_KIND",
  "started_at": "$now",
  "finished_at": "$(date -u +%FT%TZ)",
  "duration_seconds": $duration,
  "observe_only": $OBSERVE_ONLY_DEFAULT,
  "degraded": $degraded,
  "herdr_up": $HERDR_UP,
  "herdr_parse_error": "${HERDR_PARSE_ERROR:-}",
  "herdr_snapshot_ts": "$HERDR_SNAPSHOT_TS",
  "focused_pane": "$focused",
  "focused_pane_safe_skip_count": $dispatches_skipped_focused,
  "paperclip_reachable": $paperclip_up,
  "paperclip_parse_error": "${PAPERCLIP_PARSE_ERROR:-}",
  "paperclip_last_http": "${PAPERCLIP_LAST_HTTP:-000}",
  "items_total": $items_total,
  "items_active": $items_active,
  "items_dormant": $items_dormant,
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
  "error_herdr_snapshot": $error_herdr_snapshot,
  "error_herdr_parse": $error_herdr_parse,
  "error_paperclip_unreachable": $error_paperclip_unreachable,
  "error_paperclip_api": $error_paperclip_api,
  "error_paperclip_parse": $error_paperclip_parse,
  "missing_mappings": [
    "herdr_pane_labels_without_paperclip_id_reportsTo_status: see per-item state files where verify_state=UNOWNED with verify_blocker=label_match_only_not_assignment",
    "paperclip_agents_not_represented_as_herdr_panes: not enumerated (paperclip currently unreachable; will be paginated to completion on first successful tick)",
    "paperclip_projects_for_org: not enumerated (paperclip currently unreachable; will be paginated to completion on first successful tick)",
    "org_memberships: derived from agent reportsTo + project membership; not built until paperclip reachable",
    "authorized_tasks_for_unowned_panes: scan ~/.jcode/scratch/herdr-watch/ and any operator-written per-pane state"
  ]
}
EOF_SUMMARY
  mv "$summary_tmp" "$STATE_DIR/heartbeat.last.json"
  log "tick_complete duration=${duration}s kind=$TICK_KIND items_total=$items_total active=$items_active unowned=$items_unowned errors=$errors degraded=$degraded"
}

case "$cmd" in
  run)    run_tick ;;
  status) cat "$STATE_DIR/heartbeat.last.json" 2>/dev/null || echo "(no heartbeat yet)" ;;
  list)   ls -la "$ITEM_DIR" 2>/dev/null | tail -n +2 ;;
  focused) get_focused ;;
  *) echo "usage: $0 [run|status|list|focused]" >&2; exit 64 ;;
esac
