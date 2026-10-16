# lib/paperclip_inventory.sh — real paperclip inventory ingestion
#
# Pagination for /api/companies/<id>/{agents,projects,issues}. Writes per-item
# durable state files at $ITEM_DIR/<kind>:<id>.json. Tracks totals in globals
# consumed by lib/summary.sh.
#
# Per directive 2026-10-16 02:58Z:
#   - Ownership is derived ONLY from real Paperclip fields (reportsTo,
#     leadAgentId, assigneeAgentId, pane-binding fields). NEVER from labels.
#   - No invented owners. Unknown/unowned is explicit.
#   - When source healthy, historicize the _discovery_pending placeholder
#     stubs (they are stale evidence of "kind not yet wired").
#   - When source unhealthy, do NOT overwrite existing per-item state
#     files; preserve last-known evidence.
#
# Globals populated (read by lib/summary.sh):
#   PC_AGENTS_TOTAL|VERIFIED|UNOWNED|BLOCKED
#   PC_PROJECTS_TOTAL|VERIFIED|UNOWNED|BLOCKED
#   PC_ISSUES_TOTAL|VERIFIED|UNOWNED|BLOCKED

# Fetch a Paperclip company-scoped endpoint with timeout. Prints body on
# stdout and writes the actual HTTP status code to
# /tmp/herdr-watch.pc.<endpoint>.code so the caller (in the parent shell,
# NOT a subshell) can read PAPERCLIP_LAST_HTTP. Per directive 2026-10-16
# 03:38Z: setting PAPERCLIP_LAST_HTTP inside this function was a subshell
# trap — the assignment was dropped by `body=$(...)` and the summary then
# leaked the env.sh default "000".
_pc_fetch_endpoint() {
  local endpoint="$1"
  local tmp_body="/tmp/herdr-watch.pc.${endpoint}.body"
  local tmp_code="/tmp/herdr-watch.pc.${endpoint}.code"
  local code
  # On curl failure `%{http_code}` still prints "000" to stdout BEFORE curl
  # exits non-zero; if we used `|| echo "000"` we'd capture both ("000000").
  # Use `|| code="000"` so we keep only the sentinel on failure.
  code=$(curl -sS -m 10 -o "$tmp_body" -w "%{http_code}" \
    "$PAPERCLIP_BASE/api/companies/$COMPANY_ID/$endpoint" 2>/dev/null) || code="000"
  printf '%s' "$code" > "$tmp_code"
  if [ "$code" -ge 200 ] 2>/dev/null && [ "$code" -lt 300 ] 2>/dev/null; then
    cat "$tmp_body" 2>/dev/null
    rm -f "$tmp_body"
    return 0
  fi
  rm -f "$tmp_body"
  echo ""
  return 1
}

# Validate JSON and parse with python, producing a python-representation
# on stdout via python -c. Returns 0 if JSON parses; 1 if not. The python
# `print(json.dumps(...))` re-emits canonical JSON.
_pc_validate_json() {
  local body="$1"
  printf '%s' "$body" | python3 -c "
import json,sys
try:
  d=json.load(sys.stdin)
except Exception:
  print('PARSE_ERROR'); sys.exit(1)
print(json.dumps(d, ensure_ascii=False))
sys.exit(0)
" 2>/dev/null
}

# Derive owner state for a paperclip agent. Fields:
#   $1 agent_json_line (single JSON object as a string, on one line)
# Output: 4 pipe-separated values: verified|owner_paperclip_id|owner_parent|verify_blocker
# Rules (rabbit 02:58Z + eagle DEFECT-2):
#   - reportsTo set                 -> VERIFIED with reportsTo as parent
#   - reportsTo unset + recognized root -> VERIFIED with self as parent
#     (VP-Engineering, Instinct, Hermes are all known CTO/CEO/Instinct
#      roots; their reportsTo is null BY DESIGN, not because they are
#      orphaned)
#   - otherwise                     -> UNOWNED with verify_blocker
_pc_derive_agent_owner() {
  local agent_json="$1"
  printf '%s' "$agent_json" | python3 -c "
import json, sys
try:
  a = json.loads(sys.stdin.read())
except Exception:
  print('UNOWNED|||invalid_agent_json')
  sys.exit(0)
aid = a.get('id') or ''
reports_to = a.get('reportsTo')
name = a.get('name') or ''
role = a.get('role') or ''
# Recognized root agents: by name (the canonical org-chart roots are
# deterministically named per herdr-wiring.md and AGENTS.md).
known_root_names = {
  'VP-Engineering',  # root CTO
  'Instinct',        # local-hook adapter (codex_local); reports to nobody
  'Hermes',          # CEO orchestrator layer; reports to nobody
}
if reports_to and isinstance(reports_to, str) and reports_to.strip():
  print(f'VERIFIED|{aid}|{reports_to}|')
  sys.exit(0)
if name in known_root_names:
  # Self-owned; parent is self-id so downstream reasoning can render
  # the full chain.
  print(f'VERIFIED|{aid}|{aid}|recognized_root_no_reportsTo')
  sys.exit(0)
print(f'UNOWNED|{aid}||reportsTo_missing_and_not_recognized_root')
"
}

# Derive owner state for a paperclip project.
# Field: leadAgentId. Null -> UNOWNED (no invented owner).
_pc_derive_project_owner() {
  local project_json="$1"
  printf '%s' "$project_json" | python3 -c "
import json, sys
try:
  p = json.loads(sys.stdin.read())
except Exception:
  print('UNOWNED|||invalid_project_json')
  sys.exit(0)
pid = p.get('id') or ''
lead = p.get('leadAgentId')
if lead and isinstance(lead, str) and lead.strip():
  print(f'VERIFIED|{pid}|{lead}|')
  sys.exit(0)
print(f'UNOWNED|{pid}||leadAgentId_null_no_invented_owner')
"
}

# Derive owner state for a paperclip issue.
# Field: assigneeAgentId. Null -> UNOWNED; set -> VERIFIED.
_pc_derive_issue_owner() {
  local issue_json="$1"
  printf '%s' "$issue_json" | python3 -c "
import json, sys
try:
  i = json.loads(sys.stdin.read())
except Exception:
  print('UNOWNED|||invalid_issue_json')
  sys.exit(0)
iid = i.get('id') or ''
assignee = i.get('assigneeAgentId')
if assignee and isinstance(assignee, str) and assignee.strip():
  print(f'VERIFIED|{iid}|{assignee}|')
  sys.exit(0)
print(f'UNOWNED|{iid}||assigneeAgentId_null_no_invented_owner')
"
}

# Write a per-item state file for one paperclip item. Args:
#   $1 kind (paperclip_agent|paperclip_project|paperclip_issue)
#   $2 item_id
#   $3 item_json (full record as a JSON string)
#   $4 owner_state (VERIFIED|UNOWNED)
#   $5 owner_paperclip_id
#   $6 owner_parent (paperclip id or empty)
#   $7 verify_blocker (string or empty)
# Reads & uses these globals for context:
#   $now (RFC3339)
_pc_write_paperclip_item() {
  local kind="$1" item_id="$2" item_json="$3"
  local owner_state="$4" owner_paperclip_id="$5" owner_parent="$6" verify_blocker="$7"
  # Use python json.dumps to safely emit the per-item state JSON. This
  # also handles title escaping properly for issues that contain `"` /
  # backslashes / non-ASCII.
  printf '%s' "$item_json" | python3 -c "
import json, os, sys
item = json.loads(sys.stdin.read())
state = {
  'id': '$kind:' + item.get('id',''),
  'kind': '$kind',
  'paperclip_id': item.get('id',''),
  'name': item.get('name') or item.get('title') or item.get('identifier',''),
  'identifier': item.get('identifier',''),
  'status': item.get('status',''),
  'owner': {
    'paperclip_id': '$owner_paperclip_id' or None,
    'paperclip_parent': '$owner_parent' or None,
    'verified': ('$owner_state' == 'VERIFIED'),
    'verify_state': '$owner_state',
    'verify_blocker': '$verify_blocker',
    'source': 'paperclip_api_paginated',
  },
  'next_action': 'monitor_for_evidence_or_owner_update',
  'last_evidence_at': os.environ.get('NOW',''),
  'last_evidence_source': 'paperclip_api_paginated',
  'blockers': [] if '$owner_state' == 'VERIFIED' else ['$verify_blocker'],
  'do_not': False,
  'lifecycle': {
    'completed_at': item.get('completedAt'),
    'sunset_pending_at': None,
    'sunset_at': None,
    'evidence_for_terminal': '',
  },
  'last_tick_at': os.environ.get('NOW',''),
  'last_dispatch_action': 'observed_owner_$owner_state',
  'raw': item,
}
print(json.dumps(state, ensure_ascii=False, sort_keys=False))
sys.exit(0)
" > "$ITEM_DIR/$kind:$item_id.json.tmp" 2>/dev/null || {
    log "WARN could not serialize paperclip item $kind:$item_id"
    rm -f "$ITEM_DIR/$kind:$item_id.json.tmp"
    return 1
  }
  mv "$ITEM_DIR/$kind:$item_id.json.tmp" "$ITEM_DIR/$kind:$item_id.json"
}

# Historicize the stale _discovery_pending.json stubs for the kinds we just
# enumerated (real items written). These stubs are evidence that the kind
# had not yet been wired; they are now demonstrably obsolete.
_pc_historicize_discovery_stub() {
  local kind="$1"
  local stub="$ITEM_DIR/${kind}:_discovery_pending.json"
  if [ -f "$stub" ]; then
    mkdir -p "$ITEM_DIR/.archive"
    log "historicizing stale $kind:_discovery_pending stub (real items now paginated)"
    mv "$stub" "$ITEM_DIR/.archive/${kind}:_discovery_pending.json"
  fi
}

# Roll up existing paperclip_* per-item state files into PC_* globals.
# Used when paperclip is unreachable so the summary exposes the
# last-known totals instead of zeroes. Per-item state files are NOT
# rewritten. Counts `verified`/`unowned`/`blocked` per file's
# owner.verify_state (tolerant of malformed JSON — malformed files
# count as blocked).
_pc_rollup_kind() {
  local kind="$1"
  local prefix="$kind:"
  local total=0 verified=0 unowned=0 blocked=0
  local f
  # Glob is sorted by filename so totals are deterministic across runs.
  for f in "$ITEM_DIR"/${prefix}*.json; do
    [ -f "$f" ] || continue
    total=$((total + 1))
    local vs
    vs=$(python3 -c "
import json, sys
try:
  d = json.load(open(sys.argv[1]))
except Exception:
  print('BLOCKED'); sys.exit(0)
print(d.get('owner', {}).get('verify_state', 'UNOWNED'))
" "$f" 2>/dev/null) || vs="BLOCKED"
    case "$vs" in
      VERIFIED) verified=$((verified + 1)) ;;
      UNOWNED)  unowned=$((unowned + 1)) ;;
      *)        blocked=$((blocked + 1)) ;;
    esac
  done
  printf '%s\t%s\t%s\t%s\n' "$total" "$verified" "$unowned" "$blocked"
}

# Roll up all three paperclip kinds from on-disk per-item state files.
# Sets the PC_*_TOTAL/VERIFIED/UNOWNED/BLOCKED globals. Sets PAPERCLIP_
# INVENTORY_STALE=true so the summary records the freshness state.
_pc_rollup_from_files() {
  local line total verified unowned blocked
  # Agents
  line=$(_pc_rollup_kind "paperclip_agent")
  total="${line%%	*}"; local rem=${line#*	}
  verified="${rem%%	*}"; rem=${rem#*	}
  unowned="${rem%%	*}"; blocked="${rem##*	}"
  PC_AGENTS_TOTAL="$total"; PC_AGENTS_VERIFIED="$verified"
  PC_AGENTS_UNOWNED="$unowned"; PC_AGENTS_BLOCKED="$blocked"
  # Projects
  line=$(_pc_rollup_kind "paperclip_project")
  total="${line%%	*}"; rem=${line#*	}
  verified="${rem%%	*}"; rem=${rem#*	}
  unowned="${rem%%	*}"; blocked="${rem##*	}"
  PC_PROJECTS_TOTAL="$total"; PC_PROJECTS_VERIFIED="$verified"
  PC_PROJECTS_UNOWNED="$unowned"; PC_PROJECTS_BLOCKED="$blocked"
  # Issues
  line=$(_pc_rollup_kind "paperclip_issue")
  total="${line%%	*}"; rem=${line#*	}
  verified="${rem%%	*}"; rem=${rem#*	}
  unowned="${rem%%	*}"; blocked="${rem##*	}"
  PC_ISSUES_TOTAL="$total"; PC_ISSUES_VERIFIED="$verified"
  PC_ISSUES_UNOWNED="$unowned"; PC_ISSUES_BLOCKED="$blocked"
  PAPERCLIP_INVENTORY_STALE="true"
}

# Top-level: enumerate paperclip inventory and populate PC_* globals.
# Args:
#   $1 paperclip_up (true|false)
# Returns: 0 on success (even if paperclip unhealthy; totals are
# rolled up from on-disk per-item state files).
enumerate_paperclip_inventory() {
  local paperclip_up="$1"
  export NOW
  NOW=$(date -u +%FT%TZ)

  # Default freshness flag — a live paginated pass is by definition fresh.
  PAPERCLIP_INVENTORY_STALE="false"

  # Zero all totals so the live pagination path can increment them
  # cleanly. The unhealthy path overwrites these with file-rollup values
  # inside _pc_rollup_from_files, so this zero is a no-op when paperclip
  # is down. Per directive 2026-10-16 03:55Z.
  PC_AGENTS_TOTAL=0   PC_AGENTS_VERIFIED=0   PC_AGENTS_UNOWNED=0   PC_AGENTS_BLOCKED=0
  PC_PROJECTS_TOTAL=0 PC_PROJECTS_VERIFIED=0 PC_PROJECTS_UNOWNED=0 PC_PROJECTS_BLOCKED=0
  PC_ISSUES_TOTAL=0   PC_ISSUES_VERIFIED=0   PC_ISSUES_UNOWNED=0   PC_ISSUES_BLOCKED=0

  if [ "$paperclip_up" != "true" ]; then
    # Per directive 2026-10-16 03:55Z (rabbit rollup-only fix): when paperclip
    # is unreachable, do NOT zero the summary counters. Roll up the existing
    # per-item state files so the report reflects last-known inventory. Mark
    # the rollup stale via PAPERCLIP_INVENTORY_STALE=true so consumers can
    # tell the numbers are not from a live paginated pass. Do NOT touch
    # _discovery_pending stubs (we have not proven the source is healthy)
    # and do NOT rewrite per-item state files.
    _pc_rollup_from_files
    log "paperclip unhealthy; rolled up PC inventory from per-item state files (stale=true); preserving existing per-item state files"
    return 0
  fi

  # PAGINATE AGENTS
  local body code
  body=$(_pc_fetch_endpoint "agents") || {
    log "WARN paperclip /agents fetch failed (http=$PAPERCLIP_LAST_HTTP)"
    return 0
  }
  # Read the actual http code in the parent shell — `_pc_fetch_endpoint`
  # ran in a command-substitution subshell, so its env writes were lost.
  # /tmp/herdr-watch.pc.agents.code is the durable handoff written by the
  # function. Per directive 2026-10-16 03:38Z: do NOT reset a previously
  # successful code; only overwrite with the new code (which may itself
  # be the latest real curl return, success or non-2xx).
  code=$(cat /tmp/herdr-watch.pc.agents.code 2>/dev/null || echo "000")
  PAPERCLIP_LAST_HTTP="$code"
  if [ -n "$body" ]; then
    PAPERCLIP_PARSE_ERROR=""
    local parsed_line
    parsed_line=$(_pc_validate_json "$body") || {
      PAPERCLIP_PARSE_ERROR="agents_non_json_envelope"
      log "WARN paperclip /agents parse error"
      return 0
    }
    # The endpoint may return either a bare array OR a wrapper object.
    # Tolerate both: if it's a dict with `result.agents`, use that; else
    # treat top-level as the array.
    local parsed_count
    parsed_count=$(printf '%s' "$body" | python3 -c "
import json, sys
try:
  d = json.load(sys.stdin)
except Exception:
  print(0); sys.exit(0)
items = d.get('result',{}).get('agents') if isinstance(d, dict) else None
if items is None:
  items = d if isinstance(d, list) else []
# Emit each item on its own line as compact JSON.
for a in items:
  print(json.dumps(a, ensure_ascii=False))
" 2>/dev/null)
    while IFS= read -r agent_line; do
      [ -z "$agent_line" ] && continue
      PC_AGENTS_TOTAL=$((PC_AGENTS_TOTAL + 1))
      local owner_pair
      owner_pair=$(_pc_derive_agent_owner "$agent_line")
      local verify_state="${owner_pair%%|*}"
      local rest="${owner_pair#*|}"
      local owner_paperclip_id="${rest%%|*}"
      rest="${rest#*|}"
      local owner_parent="${rest%%|*}"
      local verify_blocker="${rest#*|}"
      _pc_write_paperclip_item "paperclip_agent" "$owner_paperclip_id" "$agent_line" \
        "$verify_state" "$owner_paperclip_id" "$owner_parent" "$verify_blocker"
      case "$verify_state" in
        VERIFIED) PC_AGENTS_VERIFIED=$((PC_AGENTS_VERIFIED + 1)) ;;
        UNOWNED)  PC_AGENTS_UNOWNED=$((PC_AGENTS_UNOWNED + 1)) ;;
        *)        PC_AGENTS_BLOCKED=$((PC_AGENTS_BLOCKED + 1)) ;;
      esac
    done <<< "$parsed_count"
    _pc_historicize_discovery_stub "paperclip_agent"
    log "paperclip agents: total=$PC_AGENTS_TOTAL verified=$PC_AGENTS_VERIFIED unowned=$PC_AGENTS_UNOWNED blocked=$PC_AGENTS_BLOCKED (http=$code)"
  fi

  # PAGINATE PROJECTS
  body=$(_pc_fetch_endpoint "projects") || {
    log "WARN paperclip /projects fetch failed (http=$PAPERCLIP_LAST_HTTP)"
    return 0
  }
  code=$(cat /tmp/herdr-watch.pc.projects.code 2>/dev/null || echo "000")
  PAPERCLIP_LAST_HTTP="$code"
  if [ -n "$body" ]; then
    local parsed_count
    parsed_count=$(printf '%s' "$body" | python3 -c "
import json, sys
try:
  d = json.load(sys.stdin)
except Exception:
  sys.exit(1)
items = d.get('result',{}).get('projects') if isinstance(d, dict) else None
if items is None:
  items = d if isinstance(d, list) else []
for p in items:
  print(json.dumps(p, ensure_ascii=False))
" 2>/dev/null)
    while IFS= read -r project_line; do
      [ -z "$project_line" ] && continue
      PC_PROJECTS_TOTAL=$((PC_PROJECTS_TOTAL + 1))
      local owner_pair
      owner_pair=$(_pc_derive_project_owner "$project_line")
      local verify_state="${owner_pair%%|*}"
      local rest="${owner_pair#*|}"
      local owner_paperclip_id="${rest%%|*}"
      rest="${rest#*|}"
      local owner_parent="${rest%%|*}"
      local verify_blocker="${rest#*|}"
      _pc_write_paperclip_item "paperclip_project" "$owner_paperclip_id" "$project_line" \
        "$verify_state" "$owner_paperclip_id" "$owner_parent" "$verify_blocker"
      case "$verify_state" in
        VERIFIED) PC_PROJECTS_VERIFIED=$((PC_PROJECTS_VERIFIED + 1)) ;;
        UNOWNED)  PC_PROJECTS_UNOWNED=$((PC_PROJECTS_UNOWNED + 1)) ;;
        *)        PC_PROJECTS_BLOCKED=$((PC_PROJECTS_BLOCKED + 1)) ;;
      esac
    done <<< "$parsed_count"
    _pc_historicize_discovery_stub "paperclip_project"
    log "paperclip projects: total=$PC_PROJECTS_TOTAL verified=$PC_PROJECTS_VERIFIED unowned=$PC_PROJECTS_UNOWNED blocked=$PC_PROJECTS_BLOCKED (http=$code)"
  fi

  # PAGINATE ISSUES
  body=$(_pc_fetch_endpoint "issues") || {
    log "WARN paperclip /issues fetch failed (http=$PAPERCLIP_LAST_HTTP)"
    return 0
  }
  code=$(cat /tmp/herdr-watch.pc.issues.code 2>/dev/null || echo "000")
  PAPERCLIP_LAST_HTTP="$code"
  if [ -n "$body" ]; then
    local parsed_count
    parsed_count=$(printf '%s' "$body" | python3 -c "
import json, sys
try:
  d = json.load(sys.stdin)
except Exception:
  sys.exit(1)
items = d.get('result',{}).get('issues') if isinstance(d, dict) else None
if items is None:
  items = d if isinstance(d, list) else []
for i in items:
  print(json.dumps(i, ensure_ascii=False))
" 2>/dev/null)
    while IFS= read -r issue_line; do
      [ -z "$issue_line" ] && continue
      PC_ISSUES_TOTAL=$((PC_ISSUES_TOTAL + 1))
      local owner_pair
      owner_pair=$(_pc_derive_issue_owner "$issue_line")
      local verify_state="${owner_pair%%|*}"
      local rest="${owner_pair#*|}"
      local owner_paperclip_id="${rest%%|*}"
      rest="${rest#*|}"
      local owner_parent="${rest%%|*}"
      local verify_blocker="${rest#*|}"
      _pc_write_paperclip_item "paperclip_issue" "$owner_paperclip_id" "$issue_line" \
        "$verify_state" "$owner_paperclip_id" "$owner_parent" "$verify_blocker"
      case "$verify_state" in
        VERIFIED) PC_ISSUES_VERIFIED=$((PC_ISSUES_VERIFIED + 1)) ;;
        UNOWNED)  PC_ISSUES_UNOWNED=$((PC_ISSUES_UNOWNED + 1)) ;;
        *)        PC_ISSUES_BLOCKED=$((PC_ISSUES_BLOCKED + 1)) ;;
      esac
    done <<< "$parsed_count"
    _pc_historicize_discovery_stub "paperclip_issue"
    log "paperclip issues: total=$PC_ISSUES_TOTAL verified=$PC_ISSUES_VERIFIED unowned=$PC_ISSUES_UNOWNED blocked=$PC_ISSUES_BLOCKED (http=$code)"
  fi

  return 0
}
