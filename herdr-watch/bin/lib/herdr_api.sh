# lib/herdr_api.sh — herdr snapshot loader + enumerators
#
# Capture the herdr snapshot ONCE per tick in the parent shell. The
# `herdr api snapshot` envelope is a JSON object whose `result.snapshot`
# contains a `panes` list. We validate the envelope is real JSON (not HTML,
# not CLI help) before declaring herdr_up. get_focused / list_herdr_panes
# parse the already-loaded snapshot via printf | python3 — they do NOT
# re-invoke herdr and do NOT spawn a subshell that would lose HERDR_UP.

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