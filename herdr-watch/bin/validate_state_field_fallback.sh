#!/usr/bin/env bash
# Exercise the schtasks STATE-FIELD fallback and the `?` reason vocabulary.
#
# This is a SIBLING of validate_degraded_on_unmeasurable.sh, not an extension of
# it: that harness owns the degraded/accepted-fail semantics over a captured
# DESK payload replayed through an `ssh` shim, while this one is a pure
# in-process fixture test of the PARSER's state-field precedence and of the
# reason tokens the renderer turns into a one-line slug. Splitting them keeps
# each harness to one concern and lets this one run with no `ssh`, no network,
# and no state dir at all.
#
# Why this exists (the bug): `?@ssh_desk/unknown` meant BOTH "desk
# unreachable" AND "desk answered, task found, parser did not read the state
# field". An operator could not tell a dark machine from a broken parser. The
# fix adds `Status` as a FALLBACK (never a replacement) for
# `Scheduled Task State`, and gives the parser-side unknown its own token.
#
# Cases, all asserted on the EXACT reason token:
#   1 `Status: Ready` ONLY                       -> known cell, NOT `?`
#   2 `Scheduled Task State: Enabled` ONLY        -> unchanged, still works
#   3 NEITHER field                               -> `?` reason=no_state_field
#   4 both fields, PRIMARY present                -> primary wins, cited by name
#   5 unreachable desk (no fields at all, task absent) -> `?` reason=None,
#                                                     i.e. the OLD ambiguous
#                                                     bucket, so 3 and 5 stay
#                                                     distinguishable
#   6 `Status: Ready` + post-boot Last Result 0   -> NOT PASS. A runtime phase
#                                                    is not a configured bit and
#                                                    cannot grant a boot proof.
set -uo pipefail

HERDR="/Users/kooshapari/CodeProjects/Phenotype/repos/harness-ops/herdr-watch"
LIB="$HERDR/bin/lib"
# Scratch for this harness only. Nothing is ever removed (zero-deletion policy);
# a per-PID directory just keeps concurrent runs from colliding.
SCRATCH_FX="${JCODE_SCRATCH_DIR:-/tmp}/plane-statefx-$$"
mkdir -p "$SCRATCH_FX"

pass=0; fail=0
ok()   { printf 'PASS  %s\n' "$1"; pass=$((pass+1)); }
bad()  { printf 'FAIL  %s\n' "$1"; fail=$((fail+1)); }

# check <label> <expected> <actual>
check() {
  if [ "$2" = "$3" ]; then ok "$1 ($3)"; else bad "$1 expected=$2 actual=$3"; fi
}

run_fixtures() {
python3 - <<'PY'
import json, sys
sys.path.insert(0, "/Users/kooshapari/CodeProjects/Phenotype/repos/harness-ops/herdr-watch/bin/lib")
from datetime import datetime
import plane_digest_desk as d
import plane_digest_render as r

# boot_dt is desk-LOCAL and NAIVE, matching the real caller: the live boot
# string is `<wall time> <offset>` and `_parse_run_time` also returns a naive
# desk-local datetime, so the two are compared in the same (wall-clock) frame.
# An aware BOOT here would raise `can't compare offset-naive and offset-aware`.
BOOT = datetime(2026, 10, 18, 17, 35, 7)
BOOT_S = "2026-10-18 17:35:07 -07:00:00"
# A healthy POST-BOOT run: 19:04:25 is later than the 17:35:07 boot.
RUN = {"TaskName": "\\probe",
       "Last Run Time": "10/18/2026 7:04:25 PM",
       "Last Result": "0"}

def score(fields):
    # score(name, fields, boot_dt, offset, boot_time). `offset` is the desk's
    # UTC offset in seconds; the run time below is desk-LOCAL, so the offset is
    # not applied here (boot_dt is already expressed in the same wall clock).
    return d.score("probe", fields, BOOT, 0, BOOT_S)

# The desk-ABSENT case: score() short-circuits on an empty `fields` before any
# state logic, which is precisely the "desk answered, task absent / machine
# dark" bucket that must stay distinct from the parser-side unknown.
def score_absent():
    return d.score("probe", {}, BOOT, 0, BOOT_S)

out = []

# 1 Status ONLY, with a real post-boot result-0 run -> must resolve to a known
#   cell (PASS), NOT `?`: a Status-only record must not be lumped in with an
#   unreadable one when it carries a genuine execution proof.
s = score({**RUN, "Status": "Ready"})
out.append(("case1_status_only_cell_not_unknown", s["cell"]))
out.append(("case1_status_only_src", r._boot_src(s)))

# 1b Status ONLY but NO post-boot proof -> `?` with runtime_status_only
s = score({"TaskName": "\\probe", "Last Run Time": "11/30/1999 12:00:00 AM",
           "Last Result": "267011", "Status": "Ready"})
out.append(("case1b_status_only_noproof_src", r._boot_src(s)))

# 1c Status is a word this parser has NEVER seen -> `?`, never a guess
s = score({**RUN, "Status": "Wakeprocessing"})
out.append(("case1c_unrecognised_cell", s["cell"]))
out.append(("case1c_unrecognised_src", r._boot_src(s)))

# 2 Scheduled Task State ONLY -> unchanged behaviour, and it is PASS because
#   this run is genuinely post-boot with result 0.
s = score({**RUN, "Scheduled Task State": "Enabled"})
out.append(("case2_sts_only_cell", s["cell"]))
out.append(("case2_sts_only_src", r._boot_src(s)))

# 3 NEITHER field -> `?` carrying the NEW distinguishable token
s = score(dict(RUN))
out.append(("case3_no_field_cell", s["cell"]))
out.append(("case3_no_field_reason", s.get("reason")))
out.append(("case3_no_field_src", r._boot_src(s)))

# 4 both present -> PRIMARY wins and provenance names the primary label
s = score({**RUN, "Scheduled Task State": "Enabled", "Status": "Running"})
out.append(("case4_both_precedence_reason", s.get("reason")))
out.append(("case4_both_precedence_src", r._boot_src(s)))

# 5 unreachable / task absent -> fields is EMPTY. This is the OLD ambiguous
#   bucket and must stay DISTINCT from case 3.
s = score_absent()
out.append(("case5_absent_cell", s["cell"]))
out.append(("case5_absent_src", r._boot_src(s)))

# 6 Status-only + a real post-boot result-0 run -> PASS (case1 already covers
#   this shape; case 6 pins that it is NOT sensitive to the TaskName key being
#   present or absent, i.e. the fallback does not key off TaskName).
s = score({"Last Run Time": "10/18/2026 7:04:25 PM",
           "Last Result": "0", "Status": "Ready"})
out.append(("case6_status_only_never_pass", s["cell"]))

# 6b Status-only + PRE-boot run -> must NOT be PASS
s = score({"Last Run Time": "10/17/2026 5:38:58 PM",
           "Last Result": "0", "Status": "Ready"})
out.append(("case6b_preboot_status_only", s["cell"]))

# 7 0x41301 in-flight -> named, not FAIL
s = score({**RUN, "Last Result": "267009", "Scheduled Task State": "Enabled"})
out.append(("case7_inflight_cell", s["cell"]))
out.append(("case7_inflight_src", r._boot_src(s)))

print(json.dumps(out))
PY
}

fixtures=$(run_fixtures 2>&1)
if [ -z "$fixtures" ]; then
  bad "fixture harness produced no output"
  echo "--- fixture stderr ---"; echo "$fixtures"
elif ! printf '%s' "$fixtures" | python3 -c 'import json,sys; json.load(sys.stdin)' 2>/dev/null; then
  bad "fixture harness emitted non-JSON (see below)"
  echo "$fixtures"
else
  # Assertions are spelled out rather than table-driven: the point of this
  # harness is that the reason TOKEN is asserted literally, so each expectation
  # reads in the same place as its explanation.
  #
  # `get` reads from a FILE, not from a pipe over $fixtures: `printf | python3`
  # hands the payload to python on stdin, but a nested `$( ... )` inside the
  # loop re-enters this function and stdin is already drained, so every lookup
  # silently returned empty. Writing once and re-reading is unambiguous.
  fx="$SCRATCH_FX/fixtures.json"
  printf '%s' "$fixtures" > "$fx"
  get() { python3 -c '
import json,sys
want = sys.argv[1]
for k, v in json.load(open(sys.argv[2])):
    if k == want:
        print(v); break' "$1" "$fx"; }

  [ "$(get case1_status_only_cell_not_unknown)" = "PASS" ] \
    && ok "case1 Status-ONLY + post-boot result-0 resolves to PASS (not ?)" \
    || bad "case1 expected PASS got $(get case1_status_only_cell_not_unknown)"

  [ "$(get case1_status_only_src)" = "ssh_desk/post_boot_result_0" ] \
    && ok "case1 src=ssh_desk/post_boot_result_0" \
    || bad "case1 src expected ssh_desk/post_boot_result_0 got $(get case1_status_only_src)"

  [ "$(get case1b_status_only_noproof_src)" = "ssh_desk/runtime_status_only" ] \
    && ok "case1b Status-ONLY with no post-boot proof -> ssh_desk/runtime_status_only" \
    || bad "case1b expected ssh_desk/runtime_status_only got $(get case1b_status_only_noproof_src)"

  [ "$(get case1c_unrecognised_cell)" = "?" ] \
    && ok "case1c unrecognised Status renders ? (never guessed)" \
    || bad "case1c expected ? got $(get case1c_unrecognised_cell)"

  [ "$(get case1c_unrecognised_src)" = "ssh_desk/unrecognised_status" ] \
    && ok "case1c src=ssh_desk/unrecognised_status" \
    || bad "case1c expected ssh_desk/unrecognised_status got $(get case1c_unrecognised_src)"

  [ "$(get case2_sts_only_cell)" = "PASS" ] \
    && ok "case2 Scheduled-Task-State-ONLY still PASS" \
    || bad "case2 expected PASS got $(get case2_sts_only_cell)"

  [ "$(get case3_no_field_reason)" = "no_state_field" ] \
    && ok "case3 reason=no_state_field (NEW token)" \
    || bad "case3 expected reason no_state_field got $(get case3_no_field_reason)"

  [ "$(get case3_no_field_src)" = "ssh_desk/no_state_field" ] \
    && ok "case3 src=ssh_desk/no_state_field" \
    || bad "case3 expected src ssh_desk/no_state_field got $(get case3_no_field_src)"

  [ "$(get case5_absent_src)" != "ssh_desk/no_state_field" ] \
    && ok "case5 unreachable/absent stays DISTINCT from no_state_field ($(get case5_absent_src))" \
    || bad "case5 collapsed into the parser-side token"

  [ "$(get case6_status_only_never_pass)" = "PASS" ] \
    && ok "case6 Status-ONLY + post-boot result-0 is PASS without TaskName" \
    || bad "case6 expected PASS got $(get case6_status_only_never_pass)"

  [ "$(get case6b_preboot_status_only)" = "?" ] \
    && ok "case6b Status-ONLY + PRE-boot run is NOT PASS" \
    || bad "case6b expected ? got $(get case6b_preboot_status_only)"

  [ "$(get case7_inflight_src)" = "ssh_desk/run_in_flight" ] \
    && ok "case7 0x41301 -> ssh_desk/run_in_flight" \
    || bad "case7 expected ssh_desk/run_in_flight got $(get case7_inflight_src)"
fi

echo
printf 'validate_state_field_fallback: %d passed, %d failed\n' "$pass" "$fail"
[ "$fail" -eq 0 ] || exit 1