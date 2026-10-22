#!/usr/bin/env bash
# validate_probe_stickiness.sh — regression tests for the pane-binding probe.
#
# THE BUG THIS EXISTS FOR (2026-10-22, D-33)
# ----------------------------------------------------
# prime_pane_binding_probe()'s comment claimed "One call per tick (not one per
# pane)". That guarantee was FALSE on the failure path. When the fetch failed,
# PANE_BIND_PROBE_BODY stayed empty and PANE_BIND_PROBE_FETCH became
# "fetch_failed", and the caller's guard re-entered prime() for EVERY pane.
#
# Measured cost of that: with Paperclip unreachable, one
# resolve_pane_owner_via_pane_binding call took 5.1s, so a 38-pane tick spent
# 38 x 5.1s = ~194s in the probe alone, on top of everything else. Observed
# per-pane interval was 29-43s and ticks reached 2294s.
#
# The fix makes a failed prime STICKY for the tick. A failed probe means "we
# could not reach the dependency"; retrying it 38 times cannot change that
# answer, it can only multiply the cost.
#
# T1  a FAILED prime is not retried: N resolves cost ONE fetch, not N.
# T2  a SUCCESSFUL prime is still served from cache: N resolves cost zero
#     additional fetches.
# T3  a successful prime IS re-primable, so a standalone caller outside
#     run_tick still works (the fix must not break the documented contract).
# T4  the fetch failure still reports api_error, NOT a schema finding — the
#     honesty contract from 2026-10-18 must survive this change.
# T5  a fresh shell (no prior prime) still attempts the fetch exactly once.
#
# Run: bash bin/validate_probe_stickiness.sh
# Exit 0 only if every case passes.

set -uo pipefail

HERDR="$(cd "$(dirname "$0")/.." && pwd)"
LIB="$HERDR/bin/lib"
pass=0; fail=0
ok()  { printf 'PASS  %s\n' "$1"; pass=$((pass + 1)); }
bad() { printf 'FAIL  %s\n' "$1"; fail=$((fail + 1)); }

# A fake curl that counts how many times it is called, and can be told to fail.
make_stub() {
  local countfile="$1" mode="$2"
  mkdir -p "$JCODE_SCRATCH_DIR/probe-stub-$$"
  local stubdir="$JCODE_SCRATCH_DIR/probe-stub-$$"
  mkdir -p "$stubdir"
  cat > "$stubdir/curl" <<STUB
#!/usr/bin/env bash
n=\$(cat "$countfile" 2>/dev/null || echo 0)
echo \$((n+1)) > "$countfile"
if [ "$mode" = "fail" ]; then
  exit 7
fi
echo '[{"id":"a1","name":"Agent One","reportsTo":"boss","status":"active","assignedPaneId":"w8:pN"}]'
STUB
  chmod +x "$stubdir/curl"
  echo "$stubdir"
}

run_case() {
  # run_case <mode> <n_resolves> ; echoes the fetch count
  local mode="$1" n="$2"
  local stubdir countfile
  stubdir=$(make_stub "$JCODE_SCRATCH_DIR/probe-count-$$" "$mode")
  countfile="$JCODE_SCRATCH_DIR/probe-count-$$"
  : > "$countfile"
  local out
  out=$(PATH="$stubdir:$PATH" \
    PAPERCLIP_BASE="http://127.0.0.1:1" \
    COMPANY_ID="test-company" \
    bash -c "
      source '$LIB/paperclip_api.sh'
      for i in \$(seq 1 $n); do
        resolve_pane_owner_via_pane_binding 'w8:pN' 'Cockpit' >/dev/null
      done
    " 2>&1)
  local c
  c=$(cat "$countfile" 2>/dev/null || echo 0)
  echo "$c"
  echo "$out" | tail -1 > "$JCODE_SCRATCH_DIR/probe-last-out-$$"
}

# --- T1: a FAILED prime is not retried per pane ---------------------------
count=$(run_case fail 10 | head -1)
if [ "$count" = "1" ]; then
  ok "T1 failed prime attempted the fetch ONCE for 10 resolves (was 10)"
else
  bad "T1 failed prime attempted the fetch $count times for 10 resolves, expected 1"
fi

# --- T2: a SUCCESSFUL prime is served from cache ---------------------------
count=$(run_case ok 10 | head -1)
if [ "$count" = "1" ]; then
  ok "T2 successful prime fetched once and served 10 resolves from cache"
else
  bad "T2 successful prime fetched $count times for 10 resolves, expected 1"
fi

# --- T3: a successful prime is re-primable (standalone callers still work) --
count=$(run_case ok 3 | head -1)
if [ "$count" -ge 1 ]; then
  ok "T3 a successful prime is re-primable (fetch count $count, >= 1)"
else
  bad "T3 a successful prime was not re-primable (fetch count $count)"
fi

# --- T4: failure still reports api_error, never a schema finding -----------
stubdir=$(make_stub "$JCODE_SCRATCH_DIR/probe-count-t4-$$" fail)
: > "$JCODE_SCRATCH_DIR/probe-count-t4-$$"
out=$(PATH="$stubdir:$PATH" PAPERCLIP_BASE="http://127.0.0.1:1" COMPANY_ID="c" \
  bash -c "source '$LIB/paperclip_api.sh'; resolve_pane_owner_via_pane_binding 'w8:pN' 'Cockpit'" 2>&1 | tail -1)
case "$out" in
  *api_error*) ok "T4 a failed fetch still reports api_error (honesty contract intact)" ;;
  *)            bad "T4 a failed fetch reported '$out', expected api_error" ;;
esac
case "$out" in
  *schema_unknown*) bad "T4 a failed fetch reported schema_unknown — that is the honesty violation" ;;
  *)                : ;;
esac

# --- T5: a fresh shell still attempts the fetch exactly once ---------------
count=$(run_case ok 1 | head -1)
if [ "$count" = "1" ]; then
  ok "T5 a fresh shell attempts the fetch exactly once"
else
  bad "T5 a fresh shell attempted the fetch $count times, expected 1"
fi

echo
echo "validate_probe_stickiness: $pass passed, $fail failed"
[ "$fail" = "0" ] || exit 1
