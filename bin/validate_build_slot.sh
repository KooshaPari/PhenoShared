#!/usr/bin/env bash
# validate_build_slot.sh — regression tests for bin/build-slot.sh
#
# Every case here exists because it caught a real bug in an earlier revision:
#   T1/T2  a slot that is never released would leak capacity forever
#   T3     count_slots globbed "*.slot" while acquire created "slot-*" — the
#          limit was therefore NEVER enforced and the script looked healthy
#   T4     the pid file held the token PATH instead of the PID, so reap() could
#          never tell a live holder from a dead one
#   T5     a crashed build must not permanently consume a slot
#
# Run: bash bin/validate_build_slot.sh
# Exit 0 only if every case passes.

set -uo pipefail

HERDR="$(cd "$(dirname "$0")/.." && pwd)"
SCRIPT="$HERDR/bin/build-slot.sh"
# Isolated root so the test never touches a real fleet's slots.
TESTROOT="${JCODE_SCRATCH_DIR:-$HOME/.jcode/scratch}/build-slot-test.$$"
mkdir -p "$TESTROOT"

pass=0; fail=0
ok()  { printf 'PASS  %s\n' "$1"; pass=$((pass + 1)); }
bad() { printf 'FAIL  %s\n' "$1"; fail=$((fail + 1)); }

# Run build-slot.sh with an isolated scratch root and the given env.
bs() { JCODE_SCRATCH_DIR="$TESTROOT" "$SCRIPT" "$@"; }

# --- T1: a successful run leaves no slot behind ----------------------------
out=$(bs run /bin/echo hello 2>&1)
[ "$out" = "hello" ] || bad "T1 run output is '$out'"
n=$(bs status | head -1 | sed 's/.*: \([0-9]*\)\/.*/\1/')
[ "$n" = "0" ] && ok "T1 slot released after a successful run" \
                || bad "T1 leaked a slot (in use: $n)"

# --- T2: a failing build releases its slot AND propagates the exit code ----
bs run /bin/sh -c 'exit 42' >/dev/null 2>&1
rc=$?
[ "$rc" = "42" ] && ok "T2 exit code propagated (42)" \
                 || bad "T2 exit code was $rc, expected 42"
n=$(bs status | head -1 | sed 's/.*: \([0-9]*\)\/.*/\1/')
[ "$n" = "0" ] && ok "T2 slot released after a FAILED run" \
                || bad "T2 leaked a slot on failure (in use: $n)"

# --- T3: the limit is actually enforced ------------------------------------
# Eight concurrent builds against a limit of three. At no point may more than
# three hold a slot. This is the case the glob bug silently defeated.
JCODE_BUILD_SLOTS=3 JCODE_BUILD_WAIT=60 bs reap >/dev/null
for i in $(seq 1 8); do
  ( JCODE_BUILD_SLOTS=3 JCODE_BUILD_WAIT=60 bs run /bin/sh -c 'sleep 2' >/dev/null 2>&1 ) &
done
sleep 1
peak=0
for _ in 1 2 3 4 5; do
  n=$(JCODE_BUILD_SLOTS=3 bs status | head -1 | sed 's/.*: \([0-9]*\)\/.*/\1/')
  [ "$n" -gt "$peak" ] 2>/dev/null && peak=$n
  sleep 1
done
wait
[ "$peak" -le 3 ] && ok "T3 limit held: peak $peak concurrent (limit 3)" \
                  || bad "T3 limit BROKEN: peak $peak concurrent (limit 3)"

# --- T4: the pid file holds a PID, not a path ------------------------------
JCODE_BUILD_SLOTS=4 bs reap >/dev/null
JCODE_BUILD_SLOTS=4 bs run /bin/sh -c 'sleep 3' >/dev/null 2>&1 &
bgpid=$!
sleep 1
pidfile=$(cat "$TESTROOT"/build-slots/slot-*/pid 2>/dev/null | head -1)
case "$pidfile" in
  ''|*/*) bad "T4 pid file does not contain a bare PID (got '$pidfile')" ;;
  *)     ok "T4 pid file contains a bare PID ($pidfile)" ;;
esac
wait $bgpid 2>/dev/null

# --- T5: a dead holder's slot is reclaimed ---------------------------------
# Forge a slot owned by a PID that cannot exist, then confirm reap removes it.
mkdir -p "$TESTROOT/build-slots/slot-999999-1"
printf '999999\n' > "$TESTROOT/build-slots/slot-999999-1/pid"
n_before=$(bs status | head -1 | sed 's/.*: \([0-9]*\)\/.*/\1/')
freed=$(bs reap)
n_after=$(bs status | head -1 | sed 's/.*: \([0-9]*\)\/.*/\1/')
[ "$n_after" -lt "$n_before" ] && ok "T5 dead slot reclaimed ($n_before -> $n_after)" \
                               || bad "T5 dead slot NOT reclaimed ($n_before -> $n_after)"

# --- T6: waiting is bounded, and the failure is distinguishable -----------
# With the limit already saturated and a 0-second wait, acquisition must fail
# fast with EX_TEMPFAIL (75) rather than hang.
JCODE_BUILD_SLOTS=1 JCODE_BUILD_WAIT=0 bs reap >/dev/null
JCODE_BUILD_SLOTS=1 JCODE_BUILD_WAIT=0 bs run /bin/sh -c 'sleep 4' >/dev/null 2>&1 &
holder=$!
sleep 1
JCODE_BUILD_SLOTS=1 JCODE_BUILD_WAIT=0 bs run /bin/echo should-not-run >/dev/null 2>&1
rc=$?
wait $holder 2>/dev/null
[ "$rc" = "75" ] && ok "T6 saturation fails fast with EX_TEMPFAIL (75)" \
                 || bad "T6 saturation returned $rc, expected 75"

echo
echo "validate_build_slot: $pass passed, $fail failed"
[ "$fail" = "0" ] || exit 1
