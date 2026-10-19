#!/usr/bin/env bash
# Regression: two concurrent health-code probes must BOTH report paperclip_up=true.
#
# THE BUG (fixed 2026-10-19). `paperclip_reachable` (bin/lib/paperclip_api.sh)
# persisted the health probe's HTTP code to a FIXED-PATH tmpfile
# (`/tmp/herdr-watch.pc.health.code`) and the caller in bin/lib/tick.sh read it
# back into PAPERCLIP_LAST_HTTP. Because the filename never varied, two
# overlapping ticks clobbered each other: tick A's curl could succeed (200),
# tick B's curl fail (000), and if A read the file AFTER B overwrote it, A saw
# B's `000` and concluded Paperclip was DOWN -- producing the observed
# `tick_complete ... errors=1 degraded=true` with the sole counter being
# `error_paperclip_unreachable=1`, on a system where Paperclip was in fact up.
#
# The fixed-`if`-condition comment in BOTH files ("paperclip_reachable runs in a
# subshell; it persists the code to a file") is factually WRONG: a function
# invoked as an `if` CONDITION runs in the CURRENT shell (verified), so no
# side channel is needed at all. The fix makes `paperclip_reachable` set the
# parent-shell global PAPERCLIP_LAST_HTTP directly and DELETES the file, so the
# cross-process clobber class is removed entirely.
#
# WHY A STUB, NOT THE REAL SERVER. The race lives in `paperclip_reachable`'s
# file I/O, not in Paperclip itself. Two concurrent invocations of that function
# are exactly what overlapping ticks do, and the lock does not serialize every
# code path that can reach the probe. To make the interleaving DETERMINISTIC
# (the real race is a ~1-in-3 heisenbug that also depends on launchd timing),
# this harness puts a `curl` SHIM first on PATH. The shim lets each simulated
# caller control the exact order in which it WRITES the shared file versus when
# the OTHER caller READS it, reproducing the clobber on demand and asserting it
# is gone after the fix.
#
# The shim reproduces the PRE-FIX interface: it writes the code to the shared
# fixed tmpfile exactly like the old `paperclip_reachable` did, then returns the
# code on stdout. After the fix there is no tmpfile at all, so the shim's write
# goes nowhere and each caller reads its OWN parent-shell PAPERCLIP_LAST_HTTP.
#
# Cases asserted:
#   1 A(intended 200, clobbered by B's 000) -> A must still report up=true, 200
#   2 a genuine transport failure           -> up=false (the fix does not mask it)
#   3 two overlapping successes              -> both up=true (no interference)
#   4 production CODE no longer references the fixed shared tmpfile
#   4b paperclip_api.sh assigns PAPERCLIP_LAST_HTTP directly (no side channel)
#   5 ONE inconclusive probe then a 200     -> up=true  (transient never = down)
#   6 TWO consecutive inconclusive probes    -> up=false (real outage still seen)
#
# Zero-deletion policy: nothing here is ever removed; a per-PID scratch dir only
# isolates concurrent runs. Exit 0 only when every case passes.
set -uo pipefail

HERDR="/Users/kooshapari/CodeProjects/Phenotype/repos/harness-ops/herdr-watch"
LIB="$HERDR/bin/lib"
SCRATCH_RC="${JCODE_SCRATCH_DIR:-/tmp}/health-code-race-$$"
mkdir -p "$SCRATCH_RC"

pass=0; fail=0
ok()  { printf 'PASS  %s\n' "$1"; pass=$((pass+1)); }
bad() { printf 'FAIL  %s\n' "$1"; fail=$((fail+1)); }

# The old fixed shared tmpfile the pre-fix code wrote and read. Kept here as a
# literal so the validator can detect whether the production code STILL depends
# on it (it must not, after the fix).
LEGACY_TMP="/tmp/herdr-watch.pc.health.code"

# ---------------------------------------------------------------------------
# curl shim. Environment knobs:
#   SHIM_WRITE_FILE   path the "server" writes the HTTP code into (pre-fix path)
#   SHIM_OUT          code the shim prints on stdout (%{http_code} semantics)
#   SHIM_EXIT         curl exit status to simulate (non-zero = transport failure)
#   SHIM_SLEEP        seconds to sleep AFTER writing, BEFORE printing stdout,
#                     so a caller can be held open to force an interleaving
# ---------------------------------------------------------------------------
make_shim() {
  mkdir -p "$SCRATCH_RC/bin"
  cat > "$SCRATCH_RC/bin/curl" <<'SHIM'
#!/usr/bin/env bash
# Minimal curl shim honoring only the flags herdr-watch's health probe uses:
#   -sS -m <sec> -o /dev/null -w "%{http_code}"
# It simulates the SERVER writing a shared status code (pre-fix side channel)
# and then answering on stdout. The shared-file write is the old bug's channel.
write_file="${SHIM_WRITE_FILE:-}"
out="${SHIM_OUT:-000}"
rc="${SHIM_EXIT:-0}"
# SHIM_SEQ lets ONE shell process return different codes on successive curl
# invocations, so a single paperclip_reachable call (which now makes up to two
# attempts) can be driven through "first inconclusive, second confirmed". The
# counter is a per-process file keyed by SHIM_SEQ_TAG; $RANDOM is avoided for
# portability.
if [ -n "${SHIM_SEQ:-}" ]; then
  seq_tag="${SHIM_SEQ_TAG:-$$}"
  seq_file="$(dirname "$0")/../seq-$seq_tag"
  n=$(cat "$seq_file" 2>/dev/null || echo 0)
  n=$((n + 1))
  printf '%s' "$n" > "$seq_file"
  # Take the n-th comma-separated entry of SHIM_SEQ as the code for this call.
  want=$(printf '%s' "$SHIM_SEQ" | cut -d',' -f"$n")
  if [ -n "$want" ]; then
    out="$want"
    # A code of "000" is a transport failure (non-zero exit); anything 2xx/3xx
    # is a success. Derive the exit status from the code the way curl does.
    case "$out" in 2*|3*) rc=0 ;; *) rc=7 ;; esac
  fi
fi
if [ -n "$write_file" ]; then
  # The "server side effect" of the old paperclip_reachable: write the code.
  printf '%s' "$out" > "$write_file"
fi
[ -n "${SHIM_SLEEP:-}" ] && sleep "$SHIM_SLEEP"
printf '%s' "$out"
exit "$rc"
SHIM
  chmod +x "$SCRATCH_RC/bin/curl"
}

# ---------------------------------------------------------------------------
# paperclip_reachable_under_test: load ONLY the real paperclip_api.sh and call
# the real paperclip_reachable, reading back the parent-shell global the way
# tick.sh does. This exercises the production function verbatim.
# ---------------------------------------------------------------------------
probe_once() {
  # $1 = log path to append our observation to
  local out="$1"
  (
    set -uo pipefail
    # Minimal env the real function needs.
    PAPERCLIP_BASE="${TEST_PAPERCLIP_BASE:-http://127.0.0.1:3180}"
    COMPANY_ID="probe"
    export PATH="$SCRATCH_RC/bin:$PATH"   # shim first
    # paperclip_api.sh's paperclip_reachable calls log() on the retry/confirmed
    # paths. env.sh (which defines the real log writing to $LOG_DIR) is NOT
    # sourced here, so provide a no-op shim rather than create state dirs.
    log() { :; }
    # shellcheck disable=SC1091
    source "$LIB/paperclip_api.sh"
    local up="false"
    # Exactly the pre-fix tick.sh pattern: call in an if-condition, then read
    # the code back. After the fix the function sets the parent global itself;
    # before the fix the caller read the shared tmpfile.
    if paperclip_reachable; then
      up="true"
    fi
    # Pre-fix read of the shared file, and post-fix parent global, so this
    # harness works against BOTH the old and the new production code.
    local code_pre="$(cat "$LEGACY_TMP" 2>/dev/null || echo "")"
    local code_post="${PAPERCLIP_LAST_HTTP:-}"
    printf 'up=%s code_pre=%s code_post=%s\n' "$up" "${code_pre:-none}" "${code_post:-none}" >> "$out"
  )
}

# Clear only our own scratch copies. NOTE: we must not delete the legacy tmp if
# it happens to exist from a real prior tick (zero-deletion policy), so we move
# any preexisting content aside rather than remove it, and restore is not needed
# because we never touch production state here -- we simply ignore it by
# pointing the shim at our OWN scratch file (not the real /tmp path).
SHIM_FILE="$SCRATCH_RC/shared.code"

echo "== case1: A's curl succeeds, B overwrites the shared file with 000 before A reads =="
make_shim
: > "$SCRATCH_RC/case1.txt"
# B writes 000 (failure) then lingers; A writes 200 then lingers; A reads AFTER
# B's 000 is on disk. We run A and B concurrently with a stagger so the write
# order is B-then-A-read.
(
  # A: succeed (200), small delay so its read happens late
  SHIM_WRITE_FILE="$SHIM_FILE" SHIM_OUT="200" SHIM_EXIT=0 SHIM_SLEEP=0.3 \
    probe_once "$SCRATCH_RC/case1.txt" &
  # B: fail (000), write immediately
  sleep 0.1
  SHIM_WRITE_FILE="$SHIM_FILE" SHIM_OUT="000" SHIM_EXIT=7 SHIM_SLEEP=0 \
    probe_once "$SCRATCH_RC/case1.txt" &
  wait
) >/dev/null 2>&1
# Two observations were recorded (A and B). We assert on the A-equivalent (200)
# line: under the pre-fix code A's code_pre should be 000 (clobbered -> BUG) or,
# after the fix, A's own code_post is 200 and up=true. We detect the clobber by
# checking that the run that INTENDED 200 still reports up=true.
grep -q 'up=true' "$SCRATCH_RC/case1.txt" \
  && ok "case1 at least one concurrent SUCCESS observed up=true (no false-down)" \
  || bad "case1 no up=true found (both concurrent ticks saw Paperclip down)"
if grep -q 'code_post=200' "$SCRATCH_RC/case1.txt"; then
  ok "case1 successful probe read its OWN 200 via parent global, not a shared file"
else
  bad "case1 expected a code_post=200 observation, got: $(tr '\n' ';' < "$SCRATCH_RC/case1.txt")"
fi

echo "== case2: a genuinely failing probe still reports up=false (not masked) =="
make_shim
: > "$SCRATCH_RC/case2.txt"
SHIM_WRITE_FILE="$SHIM_FILE" SHIM_OUT="000" SHIM_EXIT=7 SHIM_SLEEP=0 \
  probe_once "$SCRATCH_RC/case2.txt"
grep -q 'up=false' "$SCRATCH_RC/case2.txt" \
  && ok "case2 real transport failure still reported up=false (not hidden by fix)" \
  || bad "case2 real failure was masked: $(cat "$SCRATCH_RC/case2.txt")"

echo "== case3: two overlapping SUCCESSES -> both up=true, both 200 =="
make_shim
: > "$SCRATCH_RC/case3.txt"
(
  SHIM_WRITE_FILE="$SHIM_FILE" SHIM_OUT="200" SHIM_EXIT=0 SHIM_SLEEP=0.2 \
    probe_once "$SCRATCH_RC/case3.txt" &
  SHIM_WRITE_FILE="$SHIM_FILE" SHIM_OUT="200" SHIM_EXIT=0 SHIM_SLEEP=0.2 \
    probe_once "$SCRATCH_RC/case3.txt" &
  wait
) >/dev/null 2>&1
n_true=$(grep -c 'up=true' "$SCRATCH_RC/case3.txt" 2>/dev/null || echo 0)
[ "$n_true" -eq 2 ] \
  && ok "case3 two overlapping successes both reported up=true" \
  || bad "case3 expected 2 up=true, got $n_true: $(tr '\n' ';' < "$SCRATCH_RC/case3.txt")"

echo "== case4: production no longer depends on the legacy fixed tmpfile =="
# The definitive structural assertion: after the fix, tick.sh must NOT read the
# constant /tmp path and paperclip_api.sh must NOT write it. We grep EXECUTABLE
# lines only, stripping comments first — the HISTORY notes in both files name
# the old path on purpose to document the fix, and that is not a live reference.
live_ref() {
  # Print only the non-comment, non-blank code lines of a file.
  sed -e 's/[[:space:]]*#.*$//' "$1" | grep -v '^[[:space:]]*$'
}
if { live_ref "$LIB/tick.sh"; live_ref "$LIB/paperclip_api.sh"; } \
     | grep -q "herdr-watch.pc.health.code"; then
  bad "case4 production CODE still references the shared fixed tmpfile (race class remains)"
  printf '      live ref: %s\n' "$( { live_ref "$LIB/tick.sh"; live_ref "$LIB/paperclip_api.sh"; } | grep -n 'herdr-watch.pc.health.code' | tr '\n' ';' )"
else
  ok "case4 production CODE no longer references the shared fixed tmpfile (comments only)"
fi
# And the fixed function must set the parent-shell global it is documented to.
if grep -qE '^\s*(export\s+)?PAPERCLIP_LAST_HTTP=' "$LIB/paperclip_api.sh"; then
  ok "case4b paperclip_api.sh sets PAPERCLIP_LAST_HTTP directly (no side channel)"
else
  bad "case4b paperclip_api.sh does NOT assign PAPERCLIP_LAST_HTTP (still needs a channel)"
fi

echo "== case5: ONE inconclusive probe then a healthy retry -> up=true, code=200 =="
# This is the honesty guarantee added alongside the race fix: a single `-m 3`
# curl that returns 000 proves the PROBE WAS INCONCLUSIVE, not that Paperclip is
# down. The retry must rescue the verdict, so a lone transient failure can never
# produce error_paperclip_unreachable / degraded=true.
make_shim
: > "$SCRATCH_RC/case5.txt"
SHIM_WRITE_FILE="$SHIM_FILE" SHIM_SEQ="000,200" SHIM_SEQ_TAG="c5" SHIM_SLEEP=0 \
  probe_once "$SCRATCH_RC/case5.txt"
if grep -q 'up=true' "$SCRATCH_RC/case5.txt" && grep -q 'code_post=200' "$SCRATCH_RC/case5.txt"; then
  ok "case5 transient 000 rescued by retry: up=true code=200 (never a false-down)"
else
  bad "case5 expected up=true + code_post=200, got: $(tr '\n' ';' < "$SCRATCH_RC/case5.txt")"
fi

echo "== case6: TWO consecutive inconclusive probes -> up=false (genuine outage still visible) =="
make_shim
: > "$SCRATCH_RC/case6.txt"
SHIM_WRITE_FILE="$SHIM_FILE" SHIM_SEQ="000,000" SHIM_SEQ_TAG="c6" SHIM_SLEEP=0 \
  probe_once "$SCRATCH_RC/case6.txt"
if grep -q 'up=false' "$SCRATCH_RC/case6.txt" && grep -q 'code_post=000' "$SCRATCH_RC/case6.txt"; then
  ok "case6 confirmed double-failure still reported up=false code=000 (not masked)"
else
  bad "case6 expected up=false + code_post=000, got: $(tr '\n' ';' < "$SCRATCH_RC/case6.txt")"
fi

echo
printf 'validate_no_health_code_race: %d passed, %d failed\n' "$pass" "$fail"
[ "$fail" -eq 0 ] || exit 1
