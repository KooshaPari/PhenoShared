# lib/tick.sh — run_tick orchestration
#
# The per-tick orchestrator. Sources its dependencies from env.sh and
# the other lib/ modules (must be sourced first). Reads herdr snapshot
# in the parent shell so HERDR_UP=true persists across the whole tick,
# iterates herdr panes + group configs + paperclip discovery stubs,
# and writes both per-item state files and the atomic last-tick summary.
#
# This module is the only one with mutable counters; it owns the
# declare-and-accumulate pattern that summary.sh renders to JSON.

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
  if paperclip_reachable; then
    paperclip_up="true"
  fi
  # `paperclip_reachable` is invoked as an `if` CONDITION, which runs it in the
  # CURRENT (parent) shell — it publishes the live HTTP code straight into
  # PAPERCLIP_LAST_HTTP. Per directive 2026-10-16 03:38Z: keep the code the live
  # curl actually returned (do NOT reset it to the env.sh default "000"), but
  # read it from the parent-shell variable the probe just set.
  #
  # HISTORY (fixed 2026-10-19 — concurrent-probe clobber). This used to
  # `cat /tmp/herdr-watch.pc.health.code`, a FIXED-PATH side channel shared by
  # every concurrent tick. A tick could read the OTHER tick's transient `000`
  # and wrongly report Paperclip DOWN (error_paperclip_unreachable=1,
  # degraded=true) on a healthy host. There is no file to read any more; the
  # only writer of PAPERCLIP_LAST_HTTP is the probe in THIS process.
  : "${PAPERCLIP_LAST_HTTP:=000}"
  log "paperclip_reachable=$paperclip_up health_http=$PAPERCLIP_LAST_HTTP"

  # ONE pane-binding /agents fetch per tick. Per directive 2026-10-18: the
  # fetch used to live inside the per-pane resolve call, so its timeout was
  # multiplied by the pane count (267s tick under a slow endpoint). Priming
  # once here into parent-shell globals makes every per-pane resolve a pure
  # cache read, so the fetch timeout can be generous without regressing the
  # tick. Called in the parent shell so the globals survive into the loop.
  if [ "$paperclip_up" = "true" ]; then
    local _pbt_start _pbt_end
    _pbt_start=$(date +%s)
    prime_pane_binding_probe
    _pbt_end=$(date +%s)
    log "pane_binding_probe_fetch=$PANE_BIND_PROBE_FETCH duration_s=$((_pbt_end - _pbt_start)) payload_bytes=${#PANE_BIND_PROBE_BODY}"
  fi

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
    # Hoisted owner-resolution pipe-string. Was previously `local r="||"`
    # here AND `local r; r=$(resolve_...)` inside the if-block, which
    # shadowed the outer `r` so the heredoc reference at line ~203 read
    # the literal "||" instead of the resolved value (paperclip_name was
    # always empty). Fix: hoist a uniquely-named variable and write to
    # it directly inside the if-block, no inner `local` redeclaration.
    local owner_resolution="||"
    local owner_name="" owner_parent=""
    local new_state="active" lifecycle_ev="" sunset_pending_at=""
    local operator_declaration="$HOME/.config/herdr-watch/operator-declarations/herdr_pane:$pane_id.json"

    if [ "$paperclip_up" = "true" ] && [ -n "$label" ]; then
      # Per eagle DEFECT-2 + rabbit directive 2026-10-16 01:14Z: name match is
      # NOT owner verification. Resolve via paperclip's actual pane binding
      # (assignedPaneId or equivalent) so the reportsTo chain is real, not
      # a label guess. If paperclip has no such field, fall back to UNOWNED
      # with `no_pane_binding_in_paperclip_schema` (preserve unknowns).
      # Write directly to the hoisted `owner_resolution` (no inner `local`).
      owner_resolution=$(resolve_pane_owner_via_pane_binding "$pane_id" "$label")
      owner_paperclip_id=$(printf '%s' "$owner_resolution" | cut -d'|' -f1)
      local owner_name; owner_name=$(printf '%s' "$owner_resolution" | cut -d'|' -f2)
      local owner_parent; owner_parent=$(printf '%s' "$owner_resolution" | cut -d'|' -f3)
      owner_status=$(printf '%s' "$owner_resolution" | cut -d'|' -f4)
      local pane_binding; pane_binding=$(printf '%s' "$owner_resolution" | cut -d'|' -f5)
      if [ -n "$owner_paperclip_id" ] && [ -n "$owner_parent" ] && [ -n "$owner_status" ] && [ "$pane_binding" = "bound" ]; then
        verify_state="VERIFIED"
        verify_blocker=""
        items_with_evidence=$((items_with_evidence + 1))
      elif [ -z "$pane_binding" ] || [ "$pane_binding" = "schema_unknown" ]; then
        # The probe COMPLETED: it fetched, parsed, and inspected every agent
        # record and found no assignedPaneId/paneId/terminalPaneId. That is a
        # real schema finding, so it may honestly claim the blocker.
        verify_state="UNOWNED"
        verify_blocker="no_pane_binding_in_paperclip_schema"
        items_without_evidence=$((items_without_evidence + 1))
      elif [ "$pane_binding" = "agents_fetch_failed" ] || [ "$pane_binding" = "api_error" ]; then
        # The probe FAILED to complete (fetch timeout, empty body, or a payload
        # shape we could not inspect). This is NOT a schema finding and MUST
        # NOT be reported as one. Blocker names the probe failure; the
        # source-specific error counter makes degraded=true so the plane
        # surfaces UNKNOWN rather than a false assurance claim, and the
        # last-known inventory is rolled up by enumerate_paperclip_inventory.
        verify_state="UNOWNED"
        verify_blocker="pane_binding_probe_failed"
        error_paperclip_api=$((error_paperclip_api + 1))
        errors=$((errors + 1))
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
    "paperclip_name": "$(printf '%s' "$owner_resolution" 2>/dev/null | cut -d'|' -f2)",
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

  # 3) Paperclip inventory: real pagination for agents/projects/issues via
  #    lib/paperclip_inventory.sh. Replaces the prior stub-emit loop
  #    (which wrote only _discovery_pending placeholders). When source is
  #    healthy, per-item state files + PC_* totals are populated. When
  #    source is unhealthy, last-known per-item state files are preserved
  #    (no destructive overwrite) and PC_* totals are zeroed.
  enumerate_paperclip_inventory "$paperclip_up"
  log "paperclip_inventory: agents=$PC_AGENTS_TOTAL/$PC_AGENTS_VERIFIED projects=$PC_PROJECTS_TOTAL/$PC_PROJECTS_VERIFIED issues=$PC_ISSUES_TOTAL/$PC_ISSUES_VERIFIED"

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

  # Last-tick summary (atomic write via lib/summary.sh)
  write_summary "$focused" "$degraded" "$paperclip_up" "$duration" "$now" \
    "$items_total" "$items_active" "$items_dormant" \
    "$items_unowned" "$items_blocked" "$items_completed" \
    "$items_sunset_pending" "$items_sunset" \
    "$items_with_evidence" "$items_without_evidence" \
    "$dispatches_attempted" "$dispatches_skipped_focused" \
    "$dispatches_skipped_cooldown" "$dispatches_skipped_donot" \
    "$dispatches_skipped_herdr_unavailable" "$dispatches_completed" \
    "$errors" "$error_herdr_snapshot" "$error_herdr_parse" \
    "$error_paperclip_unreachable" "$error_paperclip_api" "$error_paperclip_parse"
  log "tick_complete duration=${duration}s kind=$TICK_KIND items_total=$items_total active=$items_active unowned=$items_unowned errors=$errors degraded=$degraded"

  # 5) Hourly plane digest. Derived from THIS tick (no new timer, no new
  #    launchd job -- spec §0.4: no hourly job exists anywhere). Emits at most
  #    one line per clock hour and is a no-op for the rest of the hour.
  #    Runs AFTER write_summary so heartbeat.last.json is fresh for the
  #    stale/degraded verdict. plane_digest_maybe_emit never throws and
  #    never returns non-zero: a digest failure must not stop the heartbeat.
  if declare -f plane_digest_maybe_emit >/dev/null 2>&1; then
    plane_digest_maybe_emit || true
  fi
}