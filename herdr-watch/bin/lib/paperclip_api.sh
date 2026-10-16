# lib/paperclip_api.sh — paperclip HTTP probes + pane-binding owner resolver
#
# Reachability probe + the only live dispatch-path owner resolver. The
# pane-binding path probes paperclip's actual `assignedPaneId`/`paneId`/
# `terminalPaneId` fields; a label-only match is NOT ownership per
# eagle DEFECT-2 / rabbit directive 2026-10-16 01:14Z. The deprecated
# name-match function is preserved as a no-op shim for documentation.

# Check paperclip reachability. Per directive 2026-10-16 03:38Z: persist the
# actual HTTP status code (NOT just the boolean decision) so the summary can
# record paperclip_last_http=200 instead of leaking "000". The code is written
# to a tmpfile because any in-function env var is dropped by the $(...)
# subshell at the call site. Caller reads /tmp/herdr-watch.pc.health.code
# into PAPERCLIP_LAST_HTTP in the parent shell.
paperclip_reachable() {
  local tmp_code="/tmp/herdr-watch.pc.health.code"
  local code
  # On curl failure `%{http_code}` still prints "000" to stdout BEFORE curl
  # exits non-zero; if we used `|| echo "000"` we'd capture both ("000000").
  # Use `|| code="000"` so we keep only the sentinel on failure.
  code=$(curl -sS -m 3 -o /dev/null -w "%{http_code}" \
    "$PAPERCLIP_BASE/api/health" 2>/dev/null) || code="000"
  printf '%s' "$code" > "$tmp_code"
  case "$code" in
    2*|3*) return 0 ;;
    *)      return 1 ;;
  esac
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
  # Layered bounded timeout: `timeout 2` (SIGTERM then SIGKILL) PLUS curl -m 2.
  # Per directive 2026-10-16 05:08Z (rabbit DM): a future paperclip /agents stall
  # MUST NOT let one per-pane call ride out the old -m 5 cap; 19 sequential
  # per-pane calls would otherwise multiply that wait and re-create the 267s
  # tick. Healthy paperclip /agents is ~10ms (verified 2026-10-16 05:04Z); 2s
  # is ~200x headroom. On timeout/empty, return api_error so tick.sh marks the
  # pane UNOWNED with `agents_fetch_failed`; last-known inventory on per-item
  # state files is preserved by enumerate_paperclip_inventory's file rollup.
  agent_payload=$(timeout 2 curl -sS -m 2 -H "X-Paperclip-Local: trusted" \
    "$PAPERCLIP_BASE/api/companies/$COMPANY_ID/agents" 2>/dev/null) || {
      echo "|||+agents_fetch_failed"
      return
    }
  if [ -z "$agent_payload" ]; then
    echo "|||+agents_fetch_failed"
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