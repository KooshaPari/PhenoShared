# lib/summary.sh — last-tick atomic summary writer
#
# Renders the per-tick summary JSON to $STATE_DIR/heartbeat.last.json.tmp
# then mv-renames it into place. All counters are passed in as positional
# arguments in a fixed order (see call site in lib/tick.sh) so this module
# has no dependency on tick.sh's variable namespace beyond the env-defined
# timestamp/state vars (TICK_KIND, OBSERVE_ONLY_DEFAULT, HERDR_UP, ...).

# Write the per-tick summary atomically. Positional order (28 args):
#   $1  focused
#   $2  degraded
#   $3  paperclip_up
#   $4  duration
#   $5  now
#   $6  items_total
#   $7  items_active
#   $8  items_dormant
#   $9  items_unowned
#   $10 items_blocked
#   $11 items_completed
#   $12 items_sunset_pending
#   $13 items_sunset
#   $14 items_with_evidence
#   $15 items_without_evidence
#   $16 dispatches_attempted
#   $17 dispatches_skipped_focused
#   $18 dispatches_skipped_cooldown
#   $19 dispatches_skipped_donot
#   $20 dispatches_skipped_herdr_unavailable
#   $21 dispatches_completed
#   $22 errors
#   $23 error_herdr_snapshot
#   $24 error_herdr_parse
#   $25 error_paperclip_unreachable
#   $26 error_paperclip_api
#   $27 error_paperclip_parse
write_summary() {
  local focused="$1" degraded="$2" paperclip_up="$3" duration="$4" now="$5"
  local items_total="$6" items_active="$7" items_dormant="$8"
  local items_unowned="$9" items_blocked="$10" items_completed="$11"
  local items_sunset_pending="$12" items_sunset="$13"
  local items_with_evidence="$14" items_without_evidence="$15"
  local dispatches_attempted="$16" dispatches_skipped_focused="$17"
  local dispatches_skipped_cooldown="$18" dispatches_skipped_donot="$19"
  local dispatches_skipped_herdr_unavailable="$20"
  local dispatches_completed="$21"
  local errors="$22" error_herdr_snapshot="$23" error_herdr_parse="$24"
  local error_paperclip_unreachable="$25" error_paperclip_api="$26"
  local error_paperclip_parse="$27"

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
}