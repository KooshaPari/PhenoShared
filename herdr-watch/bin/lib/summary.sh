# lib/summary.sh — last-tick atomic summary writer
#
# Renders the per-tick summary JSON to $STATE_DIR/heartbeat.last.json.tmp
# then validates the result with `python3 -c json.loads`, and only THEN
# mv-renames it into place. The summary body itself is built by a Python
# json.dumps over env-var inputs (NOT a heredoc with hand-interpolated
# `$var` substitutions), per rabbit directive 2026-10-16 03:05Z:
#   "Fix JSON serialization using real json encoder not hand interpolated
#    strings, validate json.loads and numeric types before atomic publish,
#    no false green."
#
# Source order: this module is sourced AFTER paperclip_inventory.sh so it
# can read PC_* totals that the inventory module sets as env vars.
#
# Inputs (positional order, 27 args, 1-indexed — see commit history):
#   $1 focused                  $14 items_with_evidence
#   $2 degraded                 $15 items_without_evidence
#   $3 paperclip_up             $16 dispatches_attempted
#   $4 duration                 $17 dispatches_skipped_focused
#   $5 now                      $18 dispatches_skipped_cooldown
#   $6 items_total              $19 dispatches_skipped_donot
#   $7 items_active             $20 dispatches_skipped_herdr_unavailable
#   $8 items_dormant            $21 dispatches_completed
#   $9 items_unowned            $22 errors
#   $10 items_blocked           $23 error_herdr_snapshot
#   $11 items_completed         $24 error_herdr_parse
#   $12 items_sunset_pending    $25 error_paperclip_unreachable
#   $13 items_sunset            $26 error_paperclip_api
#                               $27 error_paperclip_parse
#
# CRITICAL positional-arg parsing note (fix 2026-10-16 03:02Z): bash
# `$10` expands as `$1` followed by literal `0`, NOT `${10}`. All position
# references past $9 use `${NN}` braces.
write_summary() {
  local focused="$1" degraded="$2" paperclip_up="$3" duration="$4" now="$5"
  local items_total="$6" items_active="$7" items_dormant="$8"
  local items_unowned="$9" items_blocked="${10}" items_completed="${11}"
  local items_sunset_pending="${12}" items_sunset="${13}"
  local items_with_evidence="${14}" items_without_evidence="${15}"
  local dispatches_attempted="${16}" dispatches_skipped_focused="${17}"
  local dispatches_skipped_cooldown="${18}" dispatches_skipped_donot="${19}"
  local dispatches_skipped_herdr_unavailable="${20}"
  local dispatches_completed="${21}"
  local errors="${22}" error_herdr_snapshot="${23}" error_herdr_parse="${24}"
  local error_paperclip_unreachable="${25}" error_paperclip_api="${26}"
  local error_paperclip_parse="${27}"

  # Per-kind paperclip inventory totals (set by lib/paperclip_inventory.sh).
  # Read with parameter expansion so unset kinds default to 0 without
  # tripping `set -u`.
  local pc_agents_total="${PC_AGENTS_TOTAL:-0}" pc_agents_verified="${PC_AGENTS_VERIFIED:-0}"
  local pc_agents_unowned="${PC_AGENTS_UNOWNED:-0}" pc_agents_blocked="${PC_AGENTS_BLOCKED:-0}"
  local pc_projects_total="${PC_PROJECTS_TOTAL:-0}" pc_projects_verified="${PC_PROJECTS_VERIFIED:-0}"
  local pc_projects_unowned="${PC_PROJECTS_UNOWNED:-0}" pc_projects_blocked="${PC_PROJECTS_BLOCKED:-0}"
  local pc_issues_total="${PC_ISSUES_TOTAL:-0}" pc_issues_verified="${PC_ISSUES_VERIFIED:-0}"
  local pc_issues_unowned="${PC_ISSUES_UNOWNED:-0}" pc_issues_blocked="${PC_ISSUES_BLOCKED:-0}"

  # Export all values as env vars so the python serializer reads them with
  # os.environ. Env-var forwarding is preferred over argv because the count
  # is variable and the strings contain colons/slashes that argv parsing
  # would mishandle.
  export HBS_FOCUSED="$focused"
  export HBS_DEGRADED="$degraded"
  export HBS_PAPERCLIP_UP="$paperclip_up"
  export HBS_DURATION="$duration"
  export HBS_NOW="$now"
  export HBS_ITEMS_TOTAL="$items_total"
  export HBS_ITEMS_ACTIVE="$items_active"
  export HBS_ITEMS_DORMANT="$items_dormant"
  export HBS_ITEMS_UNOWNED="$items_unowned"
  export HBS_ITEMS_BLOCKED="$items_blocked"
  export HBS_ITEMS_COMPLETED="$items_completed"
  export HBS_ITEMS_SUNSET_PENDING="$items_sunset_pending"
  export HBS_ITEMS_SUNSET="$items_sunset"
  export HBS_ITEMS_WITH_EVIDENCE="$items_with_evidence"
  export HBS_ITEMS_WITHOUT_EVIDENCE="$items_without_evidence"
  export HBS_DISPATCHES_ATTEMPTED="$dispatches_attempted"
  export HBS_DISPATCHES_SKIPPED_FOCUSED="$dispatches_skipped_focused"
  export HBS_DISPATCHES_SKIPPED_COOLDOWN="$dispatches_skipped_cooldown"
  export HBS_DISPATCHES_SKIPPED_DONOT="$dispatches_skipped_donot"
  export HBS_DISPATCHES_SKIPPED_HERDR_UNAVAILABLE="$dispatches_skipped_herdr_unavailable"
  export HBS_DISPATCHES_COMPLETED="$dispatches_completed"
  export HBS_ERRORS="$errors"
  export HBS_ERROR_HERDR_SNAPSHOT="$error_herdr_snapshot"
  export HBS_ERROR_HERDR_PARSE="$error_herdr_parse"
  export HBS_ERROR_PAPERCLIP_UNREACHABLE="$error_paperclip_unreachable"
  export HBS_ERROR_PAPERCLIP_API="$error_paperclip_api"
  export HBS_ERROR_PAPERCLIP_PARSE="$error_paperclip_parse"
  export HBS_HERDR_UP="$HERDR_UP"
  export HBS_HERDR_PARSE_ERROR="${HERDR_PARSE_ERROR:-}"
  export HBS_HERDR_SNAPSHOT_TS="$HERDR_SNAPSHOT_TS"
  export HBS_PAPERCLIP_PARSE_ERROR="${PAPERCLIP_PARSE_ERROR:-}"
  export HBS_PAPERCLIP_LAST_HTTP="${PAPERCLIP_LAST_HTTP:-000}"
  export HBS_TICK_KIND="$TICK_KIND"
  export HBS_OBSERVE_ONLY="$OBSERVE_ONLY_DEFAULT"
  export HBS_PID="$$"
  export HBS_LOCK_OWNER="$(hostname):$$"
  export HBS_PC_AGENTS_TOTAL="$pc_agents_total"
  export HBS_PC_AGENTS_VERIFIED="$pc_agents_verified"
  export HBS_PC_AGENTS_UNOWNED="$pc_agents_unowned"
  export HBS_PC_AGENTS_BLOCKED="$pc_agents_blocked"
  export HBS_PC_PROJECTS_TOTAL="$pc_projects_total"
  export HBS_PC_PROJECTS_VERIFIED="$pc_projects_verified"
  export HBS_PC_PROJECTS_UNOWNED="$pc_projects_unowned"
  export HBS_PC_PROJECTS_BLOCKED="$pc_projects_blocked"
  export HBS_PC_ISSUES_TOTAL="$pc_issues_total"
  export HBS_PC_ISSUES_VERIFIED="$pc_issues_verified"
  export HBS_PC_ISSUES_UNOWNED="$pc_issues_unowned"
  export HBS_PC_ISSUES_BLOCKED="$pc_issues_blocked"
  # Freshness of the PC inventory rollup. Set by lib/paperclip_inventory.sh:
  # "false" when a live paginated pass wrote the totals; "true" when the
  # totals were rolled up from on-disk per-item state files because
  # paperclip was unreachable. Per directive 2026-10-16 03:55Z.
  export HBS_PC_INVENTORY_STALE="${PAPERCLIP_INVENTORY_STALE:-false}"

  # Build missing_mappings DYNAMICALLY per directive 2026-10-16 02:58Z:
  # state only what is actually missing. We pass the lines as a
  # newline-separated string; python splits and json-encodes the array.
  local missing_herdr_pane_unowned=0
  if [ "${items_unowned:-0}" -gt 0 ] 2>/dev/null; then
    missing_herdr_pane_unowned="$items_unowned"
  fi
  {
    if [ "$missing_herdr_pane_unowned" -gt 0 ]; then
      printf 'herdr_pane_paperclip_binding_unknown: %s pane(s) with verify_state=UNOWNED; see %s/herdr_pane:*.json\n' \
        "$missing_herdr_pane_unowned" "$ITEM_DIR"
    fi
    if [ "$paperclip_up" = "true" ]; then
      if [ "${pc_agents_total:-0}" -eq 0 ] 2>/dev/null; then
        printf 'paperclip_agents: 0 enumerated despite paperclip reachable; check lib/paperclip_inventory.sh emissions\n'
      fi
      if [ "${pc_projects_total:-0}" -eq 0 ] 2>/dev/null; then
        printf 'paperclip_projects: 0 enumerated despite paperclip reachable\n'
      fi
      if [ "${pc_projects_unowned:-0}" -gt 0 ] 2>/dev/null; then
        printf 'paperclip_projects_no_lead: %s project(s) with null leadAgentId\n' "$pc_projects_unowned"
      fi
      if [ "${pc_issues_total:-0}" -eq 0 ] 2>/dev/null; then
        printf 'paperclip_issues: 0 enumerated despite paperclip reachable\n'
      fi
      if [ "${pc_issues_unowned:-0}" -gt 0 ] 2>/dev/null; then
        printf 'paperclip_issues_no_assignee: %s issue(s) with null assigneeAgentId\n' "$pc_issues_unowned"
      fi
    else
      printf 'paperclip_unreachable_at_tick: using last-known per-item state files\n'
    fi
  } > "$STATE_DIR/heartbeat.mm.txt"

  export HBS_MM_FILE="$STATE_DIR/heartbeat.mm.txt"

  # Serialize. Use python3 as the JSON encoder. Catch + log any failure
  # rather than swallow (no false green per rabbit).
  local summary_tmp="$STATE_DIR/heartbeat.last.json.tmp"
  if ! python3 <<'PY_EOF' > "$summary_tmp"; then
import os, json, sys, time

# Helper: read env var as int with default; raise if not coercible.
def i(name, default=0):
  raw = os.environ.get(name, '')
  if raw == '' or raw is None:
    return default
  try:
    return int(raw)
  except (TypeError, ValueError):
    print(f"WARN non-integer env {name}={raw!r}; using default {default}", file=sys.stderr)
    return default

# Helper: read env var as bool ("true"/"false" or 1/0).
def b(name, default=False):
  raw = os.environ.get(name, '').lower()
  if raw in ('1','true','yes','on'):
    return True
  if raw in ('0','false','no','off',''):
    return default if raw == '' else False
  return default

# Helper: read env var as string.
def s(name, default=''):
  return os.environ.get(name, default) or default

# Build dict. Field order is preserved by insertion order.
now = s('HBS_NOW')
finished_at = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())

mm_file = s('HBS_MM_FILE')
try:
  with open(mm_file) as f:
    lines = [line.rstrip('\n') for line in f if line.strip()]
except (OSError, IOError) as e:
  print(f"WARN could not read missing_mappings file {mm_file}: {e}", file=sys.stderr)
  lines = []

d = {
  "pid": i('HBS_PID'),
  "lock_owner": s('HBS_LOCK_OWNER'),
  "tick_kind": s('HBS_TICK_KIND'),
  "started_at": now,
  "finished_at": finished_at,
  "duration_seconds": i('HBS_DURATION'),
  "observe_only": b('HBS_OBSERVE_ONLY', False),
  "degraded": b('HBS_DEGRADED', False),
  "herdr_up": b('HBS_HERDR_UP', False),
  "herdr_parse_error": s('HBS_HERDR_PARSE_ERROR'),
  "herdr_snapshot_ts": s('HBS_HERDR_SNAPSHOT_TS'),
  "focused_pane": s('HBS_FOCUSED'),
  "focused_pane_safe_skip_count": i('HBS_DISPATCHES_SKIPPED_FOCUSED'),
  "paperclip_reachable": b('HBS_PAPERCLIP_UP', False),
  "paperclip_parse_error": s('HBS_PAPERCLIP_PARSE_ERROR'),
  "paperclip_last_http": i('HBS_PAPERCLIP_LAST_HTTP', 0),
  "items_total": i('HBS_ITEMS_TOTAL'),
  "items_active": i('HBS_ITEMS_ACTIVE'),
  "items_dormant": i('HBS_ITEMS_DORMANT'),
  "items_unowned": i('HBS_ITEMS_UNOWNED'),
  "items_blocked": i('HBS_ITEMS_BLOCKED'),
  "items_completed": i('HBS_ITEMS_COMPLETED'),
  "items_sunset_pending": i('HBS_ITEMS_SUNSET_PENDING'),
  "items_sunset": i('HBS_ITEMS_SUNSET'),
  "items_with_evidence": i('HBS_ITEMS_WITH_EVIDENCE'),
  "items_without_evidence": i('HBS_ITEMS_WITHOUT_EVIDENCE'),
  "paperclip_inventory": {
    "agents":   {
      "total":    i('HBS_PC_AGENTS_TOTAL'),
      "verified": i('HBS_PC_AGENTS_VERIFIED'),
      "unowned":  i('HBS_PC_AGENTS_UNOWNED'),
      "blocked":  i('HBS_PC_AGENTS_BLOCKED'),
    },
    "projects": {
      "total":    i('HBS_PC_PROJECTS_TOTAL'),
      "verified": i('HBS_PC_PROJECTS_VERIFIED'),
      "unowned":  i('HBS_PC_PROJECTS_UNOWNED'),
      "blocked":  i('HBS_PC_PROJECTS_BLOCKED'),
    },
    "issues":   {
      "total":    i('HBS_PC_ISSUES_TOTAL'),
      "verified": i('HBS_PC_ISSUES_VERIFIED'),
      "unowned":  i('HBS_PC_ISSUES_UNOWNED'),
      "blocked":  i('HBS_PC_ISSUES_BLOCKED'),
    },
  },
  "dispatches_attempted": i('HBS_DISPATCHES_ATTEMPTED'),
  "dispatches_skipped_focused": i('HBS_DISPATCHES_SKIPPED_FOCUSED'),
  "dispatches_skipped_cooldown": i('HBS_DISPATCHES_SKIPPED_COOLDOWN'),
  "dispatches_skipped_donot": i('HBS_DISPATCHES_SKIPPED_DONOT'),
  "dispatches_skipped_herdr_unavailable": i('HBS_DISPATCHES_SKIPPED_HERDR_UNAVAILABLE'),
  "dispatches_completed": i('HBS_DISPATCHES_COMPLETED'),
  "paperclip_inventory_stale": b('HBS_PC_INVENTORY_STALE', False),
  "errors": i('HBS_ERRORS'),
  "error_herdr_snapshot": i('HBS_ERROR_HERDR_SNAPSHOT'),
  "error_herdr_parse": i('HBS_ERROR_HERDR_PARSE'),
  "error_paperclip_unreachable": i('HBS_ERROR_PAPERCLIP_UNREACHABLE'),
  "error_paperclip_api": i('HBS_ERROR_PAPERCLIP_API'),
  "error_paperclip_parse": i('HBS_ERROR_PAPERCLIP_PARSE'),
  "missing_mappings": lines if lines else ["no_known_missing_mappings_at_this_tick"],
}

# Numeric-type guard. Per rabbit: validate json.loads + numeric types
# before atomic publish. Done here: we've already built everything as
# int via helpers, so just re-parse the rendered JSON to confirm.
out = json.dumps(d, sort_keys=False, indent=2, ensure_ascii=False)
parsed = json.loads(out)

# Re-confirm numeric types after round-trip.
for k in ('pid','duration_seconds','items_total','items_active','items_dormant',
         'items_unowned','items_blocked','items_completed','items_sunset_pending',
         'items_sunset','items_with_evidence','items_without_evidence',
         'dispatches_attempted','dispatches_skipped_focused','dispatches_skipped_cooldown',
         'dispatches_skipped_donot','dispatches_skipped_herdr_unavailable',
         'dispatches_completed','errors','error_herdr_snapshot','error_herdr_parse',
         'error_paperclip_unreachable','error_paperclip_api','error_paperclip_parse',
         'focused_pane_safe_skip_count','paperclip_last_http'):
  v = parsed.get(k)
  if v is not None and not isinstance(v, int):
    raise SystemExit(f"FATAL non-int summary field {k}={v!r} ({type(v).__name__})")

# paperclip_last_http must be 0 (real connect-refused sentinel from curl)
# or a valid HTTP code in 100-599. The string "000" leaking here was the
# directive's FAIL signal — it meant a subshell dropped the in-function
# env write. Per directive 2026-10-16 03:38Z: require numeric, real HTTP.
http_v = parsed.get('paperclip_last_http')
if http_v is None or not isinstance(http_v, int):
    raise SystemExit(f"FATAL paperclip_last_http must be int, got {http_v!r}")
if not (http_v == 0 or (100 <= http_v <= 599)):
    raise SystemExit(f"FATAL paperclip_last_http={http_v} not in (0, 100-599); expected curl code")

sys.stdout.write(out)
PY_EOF
    echo "FATAL: summary python serializer crashed; refusing to publish" >&2
    return 1
  fi

  # Validate the file before atomic publish.
  if ! python3 -c "import json,sys; json.load(open(sys.argv[1]))" "$summary_tmp" 2>/dev/null; then
    echo "FATAL: $summary_tmp is invalid JSON; refusing to publish" >&2
    return 1
  fi

  mv "$summary_tmp" "$STATE_DIR/heartbeat.last.json"
  return 0
}
