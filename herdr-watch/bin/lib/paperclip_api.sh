# lib/paperclip_api.sh — paperclip HTTP probes + pane-binding owner resolver
#
# Reachability probe + the only live dispatch-path owner resolver. The
# pane-binding path probes paperclip's actual `assignedPaneId`/`paneId`/
# `terminalPaneId` fields; a label-only match is NOT ownership per
# eagle DEFECT-2 / rabbit directive 2026-10-16 01:14Z. The deprecated
# name-match function is preserved as a no-op shim for documentation.

# Check paperclip reachability. Per directive 2026-10-16 03:38Z: persist the
# actual HTTP status code (NOT just the boolean decision) so the summary can
# record paperclip_last_http=200 instead of leaking "000".
#
# The code is published as the parent-shell global PAPERCLIP_LAST_HTTP directly.
#
# HISTORY (fixed 2026-10-19 — the concurrent-probe clobber). This function used
# to write the code to a FIXED-PATH tmpfile (/tmp/herdr-watch.pc.health.code)
# and the caller read it back, on the (incorrect) belief that `paperclip_reachable`
# runs in a $(...) subshell so an env var could not survive. That belief is wrong:
# a function invoked as an `if` CONDITION — which is exactly how tick.sh calls
# this — runs in the CURRENT shell, so the assignment already reaches the parent.
# The constant filename meant two overlapping ticks clobbered each other: one
# tick could read the other's transient `000` and wrongly report Paperclip DOWN
# (the observed `errors=1 degraded=true` with error_paperclip_unreachable=1 on a
# healthy host). Publishing to the parent-shell global removes the entire
# cross-process side-channel class; the only writer is the caller itself.
paperclip_reachable() {
  local code="" ms="" code2="" ms2=""
  # Attempt 1. On curl failure `%{http_code}` still prints "000" to stdout
  # BEFORE curl exits non-zero; if we used `|| echo "000"` we'd capture both
  # ("000000"). Use `|| code="000"` so we keep only the sentinel on failure.
  #
  # LATENCY (added 2026-10-21). We also capture %{time_total} because "answered
  # too slowly" and "not there" both surface as 000 and were indistinguishable.
  # D-22 showed failing ticks correlate with tick duration (clean median 12s vs
  # failing median 252s), so a DOWN verdict during an I/O stall is a latency
  # artifact, not an outage. Recording the timing makes that diagnosable next
  # time instead of re-derived. This does NOT change the -m 3 timeout, which is
  # directive-governed; it only observes what already happened.
  #
  # The `|| raw="000 0"` fallback must NOT fire on timeout. curl exits 28 when
  # -m trips but STILL writes the -w string ("000 1.003756" verified), so a
  # blanket `||` would discard the one number this whole change exists to
  # capture. We therefore accept ANY non-empty output and only fall back when
  # curl produced nothing at all.
  local raw=""
  raw=$(curl -sS -m 3 -o /dev/null -w "%{http_code} %{time_total}" \
    "$PAPERCLIP_BASE/api/health" 2>/dev/null)
  [ -z "$raw" ] && raw="000 0"
  code="${raw%% *}"
  ms=$(printf '%s' "${raw#* }" | awk '{printf "%d", ($1*1000)}')
  case "$code" in
    2*|3*)
      PAPERCLIP_LAST_HTTP="$code"
      PAPERCLIP_LAST_MS="$ms"
      log "paperclip_health_probe verdict=up http=$code ms=$ms"
      return 0
      ;;
  esac
  # Inconclusive. Confirm with a second, independent probe before claiming down.
  raw=$(curl -sS -m 3 -o /dev/null -w "%{http_code} %{time_total}" \
    "$PAPERCLIP_BASE/api/health" 2>/dev/null)
  [ -z "$raw" ] && raw="000 0"
  code2="${raw%% *}"
  ms2=$(printf '%s' "${raw#* }" | awk '{printf "%d", ($1*1000)}')
  case "$code2" in
    2*|3*)
      # The retry answered: Paperclip IS up. Publish the code we really got,
      # NOT the first probe's inconclusive sentinel.
      PAPERCLIP_LAST_HTTP="$code2"
      PAPERCLIP_LAST_MS="$ms2"
      log "paperclip_health_probe retry_after_inconclusive first=$code($ms ms) retry=$code2($ms2 ms) verdict=up"
      return 0
      ;;
  esac
  # Two consecutive inconclusive probes. This is the only path that may assert
  # unreachability, and it publishes the sentinel so the summary records 000.
  # Both attempts burning their full 3000ms budget is the signature of a SLOW
  # dependency rather than a refused connection; log it distinctly.
  PAPERCLIP_LAST_HTTP="000"
  PAPERCLIP_LAST_MS="$ms2"
  log "paperclip_health_probe confirmed_unreachable attempts=$code($ms ms),$code2($ms2 ms) verdict=down timeout_budget_ms=3000"
  return 1
}

# ---------------------------------------------------------------------------
# Per-tick pane-binding probe cache.
#
# Per directive 2026-10-18 (pane-binding probe honesty): the /agents fetch was
# issued ONCE PER PANE inside the resolution loop, so its timeout was
# multiplied by the pane count. Measured on this host 2026-10-18: the
# company-scoped /agents took 1.85s-25s (unscoped /agents is 200 in 1.8s),
# and the old `timeout 2 curl -m 2` bound sits right at that latency. A
# slow-but-healthy endpoint therefore read as `agents_fetch_failed`, and a
# top-level LIST response read as `api_error` because the probe only knew the
# `{result:{agents:[...]}}` envelope.
#
# The fix is NOT to widen the per-call timeout (that re-creates the 267s tick
# the 2s bound was introduced to prevent, per directive 2026-10-16 05:08Z).
# The fix is to fetch ONCE per tick into these parent-shell globals and have
# every pane consult the cached result. One call per tick means the timeout
# can be generous without multiplying by the pane count. Command-substitution
# subshells are forks of the parent, so these are visible inside every
# per-pane `$(resolve_...)`.
#
# PANE_BIND_PROBE_FETCH is the FETCH-layer verdict, deliberately distinct
# from the SCHEMA verdict:
#   ok            payload fetched, parse deferred to the resolver
#   fetch_failed  timeout / empty / non-2xx  -> api_error, NOT a schema claim
# PANE_BIND_PROBE_BODY holds the raw payload when FETCH=ok.
PANE_BIND_PROBE_BODY=""
PANE_BIND_PROBE_FETCH=""

# Fetch the company-scoped /agents payload ONCE for the whole tick.
# Must be called in the parent shell (not a subshell) so the globals persist.
# Safe to call more than once per tick; re-primes on each call.
prime_pane_binding_probe() {
  local body=""
  PANE_BIND_PROBE_BODY=""
  PANE_BIND_PROBE_FETCH="fetch_failed"
  # Layered bounded timeout. ONE call per tick (not one per pane), so a generous
  # -m 20 is ~80x the measured 1.85s floor and tolerates the ~25s stall seen
  # under load, without any per-pane multiplication.
  #
  # THE "one call per tick" GUARANTEE USED TO BE FALSE ON THE FAILURE PATH.
  # When this fetch FAILED, PANE_BIND_PROBE_BODY stayed empty and
  # PANE_BIND_PROBE_FETCH became "fetch_failed", and the caller's guard
  # (`if [ -z "$PANE_BIND_PROBE_BODY" ] && [ "$FETCH" != "fetch_failed" ]`)
  # therefore RE-PRIMED ON EVERY PANE — 38 panes x a 5s timed-out fetch = the
  # 29-43s per-pane cost that made a tick take 2294s. A failed probe is
  # "we could not reach the dependency"; retrying it 38 times cannot change
  # that answer, it can only multiply the cost.
  #
  # So a failed prime is now STICKY for the tick: prime() must not attempt the
  # fetch again once it has failed, and the caller's guard must not re-enter
  # it on the fetch_failed path. A successful prime is still re-primable so a
  # standalone caller outside run_tick still works.
  if [ "${PANE_BIND_PROBE_PRIMED:-0}" = "1" ] && [ "$PANE_BIND_PROBE_FETCH" != "ok" ]; then
    return 0
  fi
  PANE_BIND_PROBE_PRIMED=1
  body=$(timeout 25 curl -sS -m 20 -H "X-Paperclip-Local: trusted" \
    "$PAPERCLIP_BASE/api/companies/$COMPANY_ID/agents" 2>/dev/null) || return 0
  if [ -z "$body" ]; then
    return 0
  fi
  PANE_BIND_PROBE_BODY="$body"
  PANE_BIND_PROBE_FETCH="ok"
  return 0
}

# Resolve pane to a paperclip agent via the actual pane binding
# (assignedPaneId / paneId / terminalPaneId field) so the reportsTo chain is real.
# Output fields: id|name|reportsTo|status|pane_binding_state
#   pane_binding_state in {bound, unbound, schema_unknown, api_error}
#
# HONESTY CONTRACT (2026-10-18): `api_error` means the probe could NOT
# complete (fetch or parse failure). `schema_unknown` means the probe DID
# complete and inspected every record and found no pane-binding field. These
# must never be conflated: asserting a schema finding from a probe that never
# ran is what made `no_pane_binding_in_paperclip_schema` untrustworthy.
#
# Per rabbit directive 2026-10-16 01:14Z + eagle DEFECT-2: a label-only match
# is NOT ownership. We probe the paperclip schema for a known pane-binding
# field; if absent, return `schema_unknown` so the caller can mark
# `no_pane_binding_in_paperclip_schema` and preserve the unknown.
resolve_pane_owner_via_pane_binding() {
  local pane_id="$1"
  # `$2` (label) is intentionally unused: a label-only match is NOT ownership.
  # Fall back to a self-priming fetch so the function is correct standalone
  # (e.g. when called outside run_tick). Inside run_tick, prime_pane_binding_probe
  # has already run and this is a cache read — no HTTP at all.
  if [ -z "$PANE_BIND_PROBE_BODY" ] && [ "$PANE_BIND_PROBE_FETCH" != "fetch_failed" ]; then
    prime_pane_binding_probe
  fi
  # NOTE: the guard above deliberately does NOT re-enter prime() on the
  # fetch_failed path. A failed probe means "we could not reach the
  # dependency"; retrying it once per pane cannot change that answer, it can
  # only multiply the cost (see prime_pane_binding_probe for the measurement
  # that motivated this). prime() also refuses to run twice after a failure,
  # so this is belt-and-braces rather than the only defence.
  if [ "$PANE_BIND_PROBE_FETCH" != "ok" ] || [ -z "$PANE_BIND_PROBE_BODY" ]; then
    # FETCH layer failed (timeout / empty / unreachable). Report api_error so
    # the caller marks the probe FAILED. Do NOT assert a schema finding.
    echo "|||+api_error"
    return
  fi
  # Probe the schema for a known pane-binding field. paperclip currently
  # exposes: assignedPaneId, paneId, terminalPaneId. We probe each in
  # order; first match wins. If none of the keys is present in any
  # returned agent record, the schema is unknown to us.
  # pane_id is passed as argv[1], not interpolated into the source, so a pane
  # id containing a quote cannot break the probe.
  printf '%s' "$PANE_BIND_PROBE_BODY" | python3 -c "
import json,sys
try:
  d = json.load(sys.stdin)
except Exception:
  # Fetched fine but unparseable: still a PROBE failure, not a schema claim.
  print('|||+api_error'); sys.exit(0)
# The endpoint returns EITHER a bare top-level array OR a {result:{agents:[..]}}
# envelope (verified live 2026-10-18: it returns a bare array of 9). Tolerate
# both, exactly like the inventory path in paperclip_inventory.sh.
items = d.get('result',{}).get('agents') if isinstance(d, dict) else None
if items is None:
  items = d if isinstance(d, list) else None
if items is None:
  # Recognised JSON, but neither shape: we cannot inspect the records, so this
  # is a probe failure rather than a verified absence of a pane field.
  print('|||+api_error'); sys.exit(0)
pane_id = sys.argv[1]
candidates=['assignedPaneId','paneId','terminalPaneId']
schema_hits=set()
for a in items:
  if isinstance(a, dict):
    for k in candidates:
      if k in a:
        schema_hits.add(k)
if not schema_hits:
  # Fetched AND parsed AND inspected every record: a real schema finding.
  print('|||+schema_unknown'); sys.exit(0)
# Find the agent whose binding field matches pane_id
for a in items:
  if not isinstance(a, dict):
    continue
  for k in candidates:
    if a.get(k) == pane_id:
      print(\"|\".join([str(a.get('id','')), str(a.get('name','')),
                       str(a.get('reportsTo') or ''), str(a.get('status','')),
                       'bound']))
      sys.exit(0)
print('|||unbound')
" "$pane_id" 2>/dev/null || echo "|||+api_error"
}

# Backwards-compat shim: keep the old name-match function available for
# documentation; NOT used by the live dispatch path.
resolve_pane_owner() {
  local pane_label="$1"
  echo "|||+deprecated_name_match_only"
}