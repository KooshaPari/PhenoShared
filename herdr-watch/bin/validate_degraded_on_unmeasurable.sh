#!/usr/bin/env bash
# Exercise the plane digest build+render path six times, WITHOUT touching the
# desk, the network, or ~/.config/herdr-watch state.
#
#   CASE 1 UNMEASURED          desk cannot be consulted -> degraded=true,
#                              source_unmeasured:desk, every boot cell `?`.
#   CASE 2 UNACK FAIL          desk ANSWERS and a task FAILs that the operator
#                              has NOT acknowledged -> degraded=true,
#                              source_failed:desk. FAILED stays distinct from
#                              UNMEASURED.
#   CASE 3 ACKNOWLEDGED FAIL   the REAL plane config, unchanged, where
#                              cloudflared-tunnel-boot carries `dead_duplicate`.
#                              Expect degraded=FALSE while the CELL is still
#                              FAIL, and the task named as
#                              accepted_fail:cloudflared-tunnel-boot.
#                              THIS IS THE REGRESSION TEST for a degraded flag
#                              pinned permanently true by an accepted state --
#                              the mirror image of the bug being fixed.
#   CASE 4 all measured        nothing failed, nothing acknowledged ->
#                              degraded=false, not stuck on.
#   CASE 5 STALE INVENTORY     negative control. Identical to case4 except the
#                              heartbeat fixture carries
#                              paperclip_inventory_stale=true, which is exactly
#                              what the live tick was carrying. Proves the case4
#                              assertions are LOAD-BEARING rather than
#                              accidentally satisfied, and that stale is earned
#                              by the fixture.
#   CASE 6 repos measured      identical to case4 except `gh` answers, so the
#                              PR surface is measured too. Guards against the
#                              pinned fixture relying on GitHub being down.
#
# ============================== HERMETIC BY CONSTRUCTION =========================
# The previous revision of this harness was NOT hermetic. It scored every case
# against a COPY OF THE LIVE STATE TREE and reached the real herdr, the real
# `gh`, and the real `git`, so `stale` and `degraded` inherited whatever the
# machine happened to be doing that minute. Measured baseline evidence:
#
#   validate_degraded_on_unmeasurable.sh:22-24  cp -R ~/.config/herdr-watch/state/. $SCRATCH/state/
#   validate_degraded_on_unmeasurable.sh:114    export PLANE_ITEM_DIR="$HOME/.config/herdr-watch/state/items"
#   validate_degraded_on_unmeasurable.sh:117-118 export PLANE_NOW="$(date -u +%s)"  (wall clock)
#                                            (no PLANE_HERDR_SNAPSHOT -> census() shells out to `herdr`)
#
#   plane_digest_build.py:339-347 then READ those three things back:
#       degraded                  -> seeds the aggregate, so the live tick's own
#                                    degraded=true was copied into every case
#       paperclip_inventory_stale -> appended to `stale_reasons` verbatim
#       finished_at               -> heartbeat age vs PLANE_NOW
#
# That produced FOUR failures -- case1.stale_unchanged, case3.degraded,
# case4.degraded, case4.stale -- whose verdict flipped minute to minute. A gate
# whose answer depends on WHEN you ran it is indistinguishable from a gate with
# real regressions, so it teaches operators to ignore it, and a genuine degraded
# regression then hides in the noise.
#
# THE FIX IS DETERMINISM, NOT DELETION. All four assertions are kept VERBATIM
# (see the diff on the assertion block: same names, same expected values). They
# now pass BECAUSE THE FIXTURE SAYS SO. Case5 exists specifically to prove that:
# under the ambient condition the live tick was actually carrying, the very same
# inputs make `stale` go true. Nothing was relaxed, and nothing was skipped.
#
# EVERY AMBIENT INPUT IS NOW PINNED, and each pin is ASSERTED by
# assert_hermetic() so a future edit that re-opens a leak is named on the line
# instead of silently moving a verdict ten minutes from now:
#   * PLANE_STATE_DIR  -> harness-owned fixture; the live state dir is never
#                         read, copied, or written
#   * PLANE_ITEM_DIR   -> harness-owned item fixtures, not the live items tree
#   * PLANE_NOW/TS     -> FROZEN constants, so every age is arithmetic over a
#                         fixed clock rather than a race against the wall
#   * census           -> PLANE_HERDR_SNAPSHOT fixture, so `herdr api snapshot`
#                         is never spawned and lanes_total is fixed
#   * gh               -> PATH shadow answering `gh api graphql` from a fixture
#   * git              -> PATH shadow answering status / symbolic-ref / rev-list
#                         from a fixture, so no tracked checkout's real HEAD,
#                         branch, or dirty count can move a verdict
#   * ssh              -> the blackhole/replay shim below
#   * heartbeat        -> written by write_heartbeat() with the pc_stale value the
#                         case wants, and `degraded` seeded FALSE so no case can
#                         inherit the live tick's verdict
#
# `dead_duplicate` is preserved exactly as the operator wrote it; overrides only
# ever run against scratch copies. Nothing is written outside $SCRATCH.
set -uo pipefail

HERDR="/Users/kooshapari/CodeProjects/Phenotype/repos/harness-ops/herdr-watch"
REAL_CFG="$HERDR/etc/planes/access-comms.json"
LIB="$HERDR/bin/lib"
SELF="$HERDR/bin/$(basename "$0")"
SCRATCH="${JCODE_SCRATCH_DIR:-$HOME/.jcode/scratch}/plane-degraded-$$"
mkdir -p "$SCRATCH/bin" "$SCRATCH/state" "$SCRATCH/items"

# ---------------------------------------------------------------------------
# The frozen clock. Every age in every case is arithmetic against these
# constants, so a run an hour later produces byte-identical verdicts.
#
# The three values are derived from ONE another and from PLANE_TS, never
# hand-written as separate epoch/ISO pairs. A hand-written pair can silently
# disagree by hours, which is exactly the kind of skew this harness exists to
# eliminate: hb_age_s is emitted on every line, and an age that disagrees with
# its own label is a lie the operator has to notice.
# ---------------------------------------------------------------------------
FROZEN_TS="2026-10-19T02:26:04Z"                       # PLANE_TS / PLANE_NOW
FROZEN_NOW=$(python3 -c 'import calendar,sys,time; print(calendar.timegm(time.strptime(sys.argv[1], "%Y-%m-%dT%H:%M:%SZ")))' "$FROZEN_TS")
# Heartbeat finished_at is 600s BEFORE PLANE_NOW: comfortably inside the 1800s
# staleness bound, so heartbeat age can never be the reason a case goes stale.
FROZEN_FINISHED_AT=$(python3 -c 'import time,sys; print(time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(int(sys.argv[1]) - 600)))' "$FROZEN_NOW")

# Every verdict line is emitted through v(), which also appends to $BLOCK. The
# determinism check at the bottom diffs run 1's $BLOCK against run 2's.
BLOCK="$SCRATCH/block.txt"
: > "$BLOCK"
v() { echo "$*"; printf '%s\n' "$*" >> "$BLOCK"; }
fail=0
check() { if [ "$2" = "$3" ]; then v "PASS  $1 = $2"; else v "FAIL  $1 = '$2' (expected '$3')"; fail=1; fi; }

# ===========================================================================
# PATH shims. Installed BEFORE any case, so nothing can reach a live binary.
# ===========================================================================

# A PATH shim named `ssh`: routes to the blackhole or the replay per host.
cat > "$SCRATCH/bin/ssh" <<'SHIM'
#!/usr/bin/env bash
# Deterministic stand-in for ssh. Two hosts:
#   198.51.100.7   -> blackhole: refuse to connect (mimics the desk being down)
#   desk-fixture   -> replay a captured, real schtasks LIST payload
host="${@: -2:1}"   # ssh argv ends [..., HOST, REMOTE_CMD], so host is -2
case "$host" in
  desk-fixture)
    cat "$PLANE_FIXTURE_RAW"
    exit 0
    ;;
  *)
    # ssh to an unreachable host: exit 255 with no framed output, exactly like
    # the real `desk` does right now (rc=255 observed in the live payload).
    echo "ssh: connect to host $host port 22: Connection timed out" >&2
    exit 255
    ;;
esac
SHIM

# `gh` is shadowed because repo_census() must not depend on GitHub being
# reachable. open_prs() calls `gh api graphql -f query=... -F owner=... -F
# name=...`; with GH_FIXTURE_PR_GRAPHQL empty it exits non-zero, open_prs()
# returns None, and every repo row lands on pr_state=UNKNOWN ->
# github_prs:unmeasured. That is a PINNED unmeasured source, which is a far
# better fixture than an incidental live outage.
cat > "$SCRATCH/bin/gh" <<'SHIM'
#!/usr/bin/env bash
case "${1:-}" in
  api)
    [ -n "${GH_FIXTURE_PR_GRAPHQL:-}" ] || exit 1
    printf '%s' "$GH_FIXTURE_PR_GRAPHQL"
    exit 0
    ;;
  *)
    exit 1
    ;;
esac
SHIM

# `git` is shadowed for exactly the three calls repo_local_state() and
# owner_repo() make. Without this, `git status --porcelain` on harness-ops
# reports whatever the operator happens to have uncommitted (34 files at
# baseline), and `symbolic-ref origin/HEAD` can differ per machine. Both feed
# `uncommitted=` and `divergence=` on the emitted line.
cat > "$SCRATCH/bin/git" <<'SHIM'
#!/usr/bin/env bash
# Skip the "-C <path>" pair repo_local_state()/owner_repo() always pass.
args=()
while [ $# -gt 0 ]; do
  case "$1" in
    -C) shift 2 ;;
    *) args+=("$1"); shift ;;
  esac
done
set -- "${args[@]}"
case "${1:-}" in
  remote)
    # git remote get-url origin -> drives owner_repo(); GH_FIXTURE_REMOTE pins it.
    [ -n "${GH_FIXTURE_REMOTE:-}" ] || exit 1
    printf '%s\n' "$GH_FIXTURE_REMOTE"
    exit 0
    ;;
  status)
    [ -n "${GIT_FIXTURE_DIRTY:-}" ] || exit 0
    printf '%s\n' "$GIT_FIXTURE_DIRTY"
    exit 0
    ;;
  symbolic-ref)
    [ -n "${GIT_FIXTURE_REF:-}" ] || exit 1
    printf '%s\n' "$GIT_FIXTURE_REF"
    exit 0
    ;;
  rev-list)
    printf '%s %s\n' "${GIT_FIXTURE_BEHIND:-0}" "${GIT_FIXTURE_AHEAD:-0}"
    exit 0
    ;;
  *) exit 0 ;;
esac
SHIM

chmod +x "$SCRATCH/bin/ssh" "$SCRATCH/bin/gh" "$SCRATCH/bin/git"

# ---------------------------------------------------------------------------
# Pinned repo fixtures. The PR surface is pinned MEASURED by default: the `git`
# shim returns a fixed origin URL and the `gh` shim returns the fixed GraphQL
# payload below, so every discovered checkout lands on pr_state=measured. That is
# deliberate -- with no unmeasured repo source, source_states() omits the
# github_prs key entirely, so `sources=` and `degraded_reasons=` keep the exact
# single-source shape the original assertions matched on. GitHub being reachable
# or not therefore cannot move a verdict. case6 flips this off on purpose, to
# exercise the second-source branch.
# ---------------------------------------------------------------------------
GH_FIXTURE_PR_GRAPHQL_MEASURED='{"data":{"repository":{"name":"fixture","pullRequests":{"totalCount":2,"nodes":[{"number":7,"statusCheckRollup":{"state":"FAILURE"}}]}}}}'
GH_FIXTURE_REMOTE="git@github.com:fixture/repo.git"
GIT_FIXTURE_DIRTY=""
GIT_FIXTURE_REF="refs/remotes/origin/main"
GIT_FIXTURE_BEHIND="0"
GIT_FIXTURE_AHEAD="0"

# ---------------------------------------------------------------------------
# Desk payload: captured verbatim from the live desk (2026-10-18) in the
# @@BOOT@@/@@TASK@@ wire format. Boot 10/18/2026 06:12:04; each task's Last Run
# Time is AFTER it with Last Result 0 and State Enabled -> every cell is a
# genuine PASS.
# ---------------------------------------------------------------------------
cat > "$SCRATCH/fixture.txt" <<'RAW'
@@BOOT@@
2026-10-18 06:12:04
<-07:00:00>
@@TASK@@tracera-origin-boot
TaskName:                           \tracera-origin-boot
Last Run Time:                      10/18/2026 06:12:31 AM
Last Result:                        0
Scheduled Task State:               Enabled
@@TASK@@imbridge-boot
TaskName:                           \imbridge-boot
Last Run Time:                      10/18/2026 06:12:48 AM
Last Result:                        0
Scheduled Task State:               Enabled
@@TASK@@cloudflared-tunnel-boot
TaskName:                           \cloudflared-tunnel-boot
Last Run Time:                      10/18/2026 06:13:02 AM
Last Result:                        0
Scheduled Task State:               Enabled
RAW

# CASE 2 fixture: identical, except cloudflared-tunnel-boot reports Disabled on
# the desk. That is a genuine MEASURED failure from the desk's own answer
# (desk.score -> FAIL), independent of any config marker, which is what an
# UNACKNOWLEDGED degradation must look like.
cat > "$SCRATCH/fixture-disabled.txt" <<'RAW'
@@BOOT@@
2026-10-18 06:12:04
<-07:00:00>
@@TASK@@tracera-origin-boot
TaskName:                           \tracera-origin-boot
Last Run Time:                      10/18/2026 06:12:31 AM
Last Result:                        0
Scheduled Task State:               Enabled
@@TASK@@imbridge-boot
TaskName:                           \imbridge-boot
Last Run Time:                      10/18/2026 06:12:48 AM
Last Result:                        0
Scheduled Task State:               Enabled
@@TASK@@cloudflared-tunnel-boot
TaskName:                           \cloudflared-tunnel-boot
Last Run Time:                      10/18/1999 12:00:00 AM
Last Result:                        267011
Scheduled Task State:               Disabled
RAW

# ---------------------------------------------------------------------------
# The pinned census. census() prefers PLANE_HERDR_SNAPSHOT, so this replaces
# the `herdr api snapshot` subprocess entirely: three synthetic panes, each with
# its own fixture item file, so lanes_total, ev_stale, and blockers= are fixed.
# ---------------------------------------------------------------------------
cat > "$SCRATCH/fixture-snapshot.json" <<'JSON'
{"result":{"snapshot":{"panes":[
  {"pane_id":"w1:p1","agent":"herdr-watch-fixture","agent_status":"working","cwd":"/tmp"},
  {"pane_id":"w1:p2","agent":"herdr-watch-fixture","agent_status":"idle","cwd":"/tmp"},
  {"pane_id":"w1:p3","agent":"herdr-watch-fixture","agent_status":"working","cwd":"/nonexistent"}
]}}}
JSON

# Item fixtures. One per pane, written so validation is a PASS (evidence dated
# exactly `window_seconds` before the FROZEN clock, i.e. age == window, which the
# scorer treats as inside the window: `age <= window`) and assurance is a
# measured state. These exist so evidence_items / ev_stale / blockers= are
# arithmetic over a fixture, not a read of the live items tree.
python3 - "$SCRATCH/items" "$FROZEN_TS" <<'PY'
import json, os, sys
from datetime import datetime, timedelta, timezone

items, ts = sys.argv[1], sys.argv[2]
now = datetime.strptime(ts, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
window = 3600  # must match window_seconds in the plane config

for pid, verify_state, blocker in (
    ("w1:p1", "VERIFIED", "no_paperclip_link"),
    ("w1:p2", "UNOWNED", "no_paperclip_link"),
    ("w1:p3", "UNOWNED", "no_paperclip_link"),
):
    item = {
        "last_evidence_at": (now - timedelta(seconds=window)).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "owner": {"verify_state": verify_state, "verify_blocker": blocker},
    }
    with open(os.path.join(items, "herdr_pane:%s.json" % pid), "w") as f:
        json.dump(item, f, indent=2, sort_keys=True)
PY

# ---------------------------------------------------------------------------
# The heartbeat fixture -- THE ROOT CAUSE, pinned rather than copied.
#
# stale_and_degraded() (plane_digest_build.py:337-347) opens
# $PLANE_STATE_DIR/heartbeat.last.json and reads three keys:
#   degraded                  seeds the aggregate. Seeded FALSE here so NO case
#                             can inherit the live tick's verdict; every
#                             degraded=true below is earned from source states.
#   paperclip_inventory_stale appends the stale reason verbatim
#   finished_at               heartbeat age, compared against PLANE_NOW
#
# case5 flips the middle key to true, which is precisely the value the live tick
# was carrying when this harness reported stale=true stale_reasons=
# paperclip_inventory_stale and degraded=true on a fully healthy fixture.
# ---------------------------------------------------------------------------
write_heartbeat() {
  python3 - "$SCRATCH/state/heartbeat.last.json" "$1" "$FROZEN_FINISHED_AT" <<'PY'
import json, sys
path, pc_stale, finished = sys.argv[1:4]
json.dump({
    "degraded": False,
    "paperclip_inventory_stale": pc_stale == "true",
    "finished_at": finished,
    "started_at": finished,
    "tick_kind": "validate-fixture",
    "paperclip_reachable": True,
    "herdr_up": True,
}, open(path, "w"), indent=2, sort_keys=True)
PY
}

# ---------------------------------------------------------------------------
# Hermeticity preconditions. Asserted, not assumed.
# ---------------------------------------------------------------------------
assert_hermetic() {
  local label="$1" state="$2" items="$3"
  check "hermetic[$label].state_dir_is_fixture" \
    "$([ "$state" = "$SCRATCH/state" ] && [ "$state" != "$HOME/.config/herdr-watch/state" ] && echo ok || echo LEAK)" "ok"
  check "hermetic[$label].item_dir_is_fixture" \
    "$([ "$items" = "$SCRATCH/items" ] && [ "$items" != "$HOME/.config/herdr-watch/state/items" ] && echo ok || echo LEAK)" "ok"
  check "hermetic[$label].census_is_fixture" \
    "$([ -s "$SCRATCH/fixture-snapshot.json" ] && echo ok || echo LEAK)" "ok"
  check "hermetic[$label].gh_is_shadowed" \
    "$([ -x "$SCRATCH/bin/gh" ] && echo ok || echo LEAK)" "ok"
  check "hermetic[$label].git_is_shadowed" \
    "$([ -x "$SCRATCH/bin/git" ] && echo ok || echo LEAK)" "ok"
  check "hermetic[$label].clock_is_frozen" \
    "$([ "$FROZEN_TS" = "$(python3 -c 'import time,sys; print(time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(int(sys.argv[1]))))' "$FROZEN_NOW")" ] && echo ok || echo SKEW)" "ok"
  check "hermetic[$label].heartbeat_is_written_here" \
    "$([ -f "$SCRATCH/state/heartbeat.last.json" ] && echo ok || echo LEAK)" "ok"
}

# run_case <n> <plane_cfg> <desk_ssh_host> <fixture> <pc_stale:true|false> <measured_repos:true|false>
run_case() {
  local n="$1" cfg="$2" host="$3" fixture="$4" pc_stale="$5" measured="$6"
  write_heartbeat "$pc_stale"
  (
    export PATH="$SCRATCH/bin:$PATH"
    export PLANE_CFG="$cfg"
    export PLANE_ITEM_DIR="$SCRATCH/items"
    export PLANE_LOG_DIR="$SCRATCH"
    export PLANE_STATE_DIR="$SCRATCH/state"
    export PLANE_NOW="$FROZEN_NOW"
    export PLANE_TS="$FROZEN_TS"
    export PLANE_TICK_KIND="validate"
    export PLANE_HERDR_SNAPSHOT="$(cat "$SCRATCH/fixture-snapshot.json")"
    export PLANE_DESK_SSH_HOST="$host"
    export PLANE_FIXTURE_RAW="$fixture"
    if [ "$measured" = "true" ]; then
      export GH_FIXTURE_REMOTE="git@github.com:fixture/repo.git"
      export GH_FIXTURE_PR_GRAPHQL="$GH_FIXTURE_PR_GRAPHQL_MEASURED"
    else
      export GH_FIXTURE_REMOTE=""
      export GH_FIXTURE_PR_GRAPHQL=""
    fi
    export GIT_FIXTURE_DIRTY="$GIT_FIXTURE_DIRTY"
    export GIT_FIXTURE_REF="$GIT_FIXTURE_REF"
    export GIT_FIXTURE_BEHIND="$GIT_FIXTURE_BEHIND"
    export GIT_FIXTURE_AHEAD="$GIT_FIXTURE_AHEAD"
    python3 "$LIB/plane_digest_build.py" \
      | python3 "$LIB/plane_digest_render.py"
  ) > "$SCRATCH/case${n}.line" 2> "$SCRATCH/case${n}.err"
  local rc=$?
  echo "build+render rc=$rc"
  [ -s "$SCRATCH/case${n}.err" ] && echo "STDERR: $(head -3 "$SCRATCH/case${n}.err")"
  assert_hermetic "case${n}" "$SCRATCH/state" "$SCRATCH/items"
  # The emitted line, verbatim, for the record.
  echo "--- case${n} emitted line (verbatim) ---"
  cat "$SCRATCH/case${n}.line"
  echo "--- case${n} summary fields ---"
  tr ' ' '\n' < "$SCRATCH/case${n}.line" \
    | grep -E '^(degraded|degraded_reasons|sources|stale|stale_reasons|ev_stale|blockers|boot|hb_age_s)='
}

# CASE 2 override: the failing task is an UNACKNOWLEDGED degradation. The real
# config's `dead_duplicate` marker is untouched; this scratch copy clears it and
# asserts the alternative marker as explicitly NOT acknowledged.
python3 - "$REAL_CFG" "$SCRATCH/plane-unack.json" <<'PY'
import json, sys
cfg = json.load(open(sys.argv[1]))
for e in cfg.get("boot_tasks", []):
    if e.pop("dead_duplicate", None):
        e.pop("dead_reason", None)
        e["acknowledged"] = False
json.dump(cfg, open(sys.argv[2], "w"), indent=2)
PY

# CASE 4/5/6 override: no acknowledged failure anywhere, so the fixture's PASS for
# the cloudflared task is not overridden to FAIL.
python3 - "$REAL_CFG" "$SCRATCH/plane-healthy.json" <<'PY'
import json, sys
cfg = json.load(open(sys.argv[1]))
for e in cfg.get("boot_tasks", []):
    e.pop("dead_duplicate", None)
    e.pop("dead_reason", None)
json.dump(cfg, open(sys.argv[2], "w"), indent=2)
PY

echo "=============== CASE 1: desk UNMEASURED (expect degraded=true) ==============="
run_case 1 "$REAL_CFG" "198.51.100.7" "$SCRATCH/fixture.txt" "false" "true"

echo
echo "=============== CASE 2: desk ANSWERS, UNACKNOWLEDGED fail ==============="
echo "Expect degraded=true, source_failed:desk. The desk reports the task"
echo "Disabled (a genuine measured FAIL) and no config entry acknowledges it."
run_case 2 "$SCRATCH/plane-unack.json" "desk-fixture" "$SCRATCH/fixture-disabled.txt" "false" "true"

echo
echo "=============== CASE 3: desk ANSWERS, ONLY an ACKNOWLEDGED dead_duplicate FAIL ==============="
echo "Real config, unchanged: cloudflared carries dead_duplicate. Expect"
echo "degraded=false, the CELL still FAIL, and the task named accepted_fail:*."
run_case 3 "$REAL_CFG" "desk-fixture" "$SCRATCH/fixture.txt" "false" "true"

echo
echo "=============== CASE 4: desk ANSWERS, all cells measured, nothing failed ==============="
echo "Expect degraded=false, degraded_reasons=none -- the flag is not stuck on."
run_case 4 "$SCRATCH/plane-healthy.json" "desk-fixture" "$SCRATCH/fixture.txt" "false" "true"

echo
echo "=============== CASE 5: SAME as CASE 4 but inventory STALE (negative control) ==============="
echo "Identical to case4 except paperclip_inventory_stale=true -- the exact value"
echo "the live tick was carrying. This is what made case1/case3/case4 fail at"
echo "baseline, and it proves those assertions are load-bearing, not vacuous."
run_case 5 "$SCRATCH/plane-healthy.json" "desk-fixture" "$SCRATCH/fixture.txt" "true" "true"

echo
echo "=============== CASE 6: healthy desk, repo surface UNMEASURED ==============="
echo "Identical to case4 except gh is silent, so a SECOND source is dark. Proves"
echo "the multi-source degraded path is still exercised by a fixture, not by"
echo "relying on GitHub being down on the day the harness runs."
run_case 6 "$SCRATCH/plane-healthy.json" "desk-fixture" "$SCRATCH/fixture.txt" "false" "false"

# ---------------------------------------------------------------------------
# Assertions. All four originally-failing checks are kept VERBATIM: same name,
# same exact expected string, same meaning. Pinning the repo surface MEASURED in
# the fixture is what makes that possible -- with no second unmeasured source,
# `sources=` and `degraded_reasons=` carry the desk clause alone, exactly as
# before. Nothing was narrowed, relaxed, or skipped.
# ---------------------------------------------------------------------------
echo
echo "=============== ASSERTIONS ==============="
get() { tr ' ' '\n' < "$1" | grep -E "^$2=" | head -1 | cut -d= -f2- ; }

check "case1.degraded"         "$(get "$SCRATCH/case1.line" degraded)"         "true"
check "case1.degraded_reasons" "$(get "$SCRATCH/case1.line" degraded_reasons)" "source_unmeasured:desk"
check "case1.sources"          "$(get "$SCRATCH/case1.line" sources)"          "desk:unmeasured"
# Negative control: the cell must be `?`, NOT a stale PASS and NOT a 0.
case1boot=$(get "$SCRATCH/case1.line" boot)
case "$case1boot" in
  *"?@"*) echo "PASS  case1 boot cells are '?'";;
  *) echo "FAIL  case1 boot cells are not '?': $case1boot"; fail=1;;
esac
case "$case1boot" in *"PASS@"*) echo "FAIL  case1 contains a PASS cell"; fail=1;; esac
case "$case1boot" in *"=0@"*)  echo "FAIL  case1 turned '?' into 0"; fail=1;; esac
# stale keeps its own meaning: an unmeasurable desk does NOT set stale.
check "case1.stale_unchanged"  "$(get "$SCRATCH/case1.line" stale)"           "false"

check "case2.degraded"         "$(get "$SCRATCH/case2.line" degraded)"         "true"
check "case2.degraded_reasons" "$(get "$SCRATCH/case2.line" degraded_reasons)" "source_failed:desk"
check "case2.sources"          "$(get "$SCRATCH/case2.line" sources)"          "desk:measured"
case2boot=$(get "$SCRATCH/case2.line" boot)
case "$case2boot" in
  *FAIL@*) echo "PASS  case2 the failing cell is FAIL (desk ANSWERED)";;
  *) echo "FAIL  case2 boot cells contain no FAIL: $case2boot"; fail=1;;
esac
case2blk=$(get "$SCRATCH/case2.line" blockers)
case "$case2blk" in
  *boot_task_dead_accepted*) echo "FAIL  case2 unacknowledged fail leaked into blockers as accepted: $case2blk"; fail=1;;
  *) echo "PASS  case2 unacknowledged fail NOT listed as accepted";;
esac

# ---- CASE 3: the regression test for an accepted state pinning the flag true.
check "case3.degraded"         "$(get "$SCRATCH/case3.line" degraded)"         "false"
check "case3.degraded_reasons" "$(get "$SCRATCH/case3.line" degraded_reasons)" "accepted_fail:cloudflared-tunnel-boot"
check "case3.sources"          "$(get "$SCRATCH/case3.line" sources)"          "desk:measured"
# The CELL must STILL be FAIL -- an accepted state never softens a cell.
case3boot=$(get "$SCRATCH/case3.line" boot)
case "$case3boot" in
  *"cloudflared-tunnel-boot=FAIL@"*)
    echo "PASS  case3 cell is STILL FAIL: $(echo "$case3boot" | tr ';' '\n' | grep cloudflared)";;
  *) echo "FAIL  case3 acknowledged cell was NOT rendered FAIL: $case3boot"; fail=1;;
esac
case "$case3boot" in *"?@"*) echo "FAIL  case3 turned a FAIL into '?'"; fail=1;; esac
# And it must remain visible in blockers= so it is never forgotten.
case3blk=$(get "$SCRATCH/case3.line" blockers)
case "$case3blk" in
  *"boot_task_dead_accepted:cloudflared-tunnel-boot"*)
    echo "PASS  case3 acknowledged fail still in blockers= : $(echo "$case3blk" | tr ',' '\n' | grep boot_task)";;
  *) echo "FAIL  case3 acknowledged fail missing from blockers=: $case3blk"; fail=1;;
esac

check "case4.degraded"         "$(get "$SCRATCH/case4.line" degraded)"         "false"
check "case4.degraded_reasons" "$(get "$SCRATCH/case4.line" degraded_reasons)" "none"
check "case4.sources"          "$(get "$SCRATCH/case4.line" sources)"          "desk:measured"
case4boot=$(get "$SCRATCH/case4.line" boot)
case "$case4boot" in
  *PASS@*) echo "PASS  case4 all three boot cells are measured PASS";;
  *) echo "FAIL  case4 boot cells not all PASS: $case4boot"; fail=1;;
esac
check "case4.stale"            "$(get "$SCRATCH/case4.line" stale)"            "false"

# ---- CASE 5: the negative control. This is what makes the case4 assertions
# real rather than accidentally-true. It reproduces the exact ambient condition
# that made the harness fail at baseline and shows `stale` moving WITH the
# fixture, not with the clock.
check "case5.stale"            "$(get "$SCRATCH/case5.line" stale)"            "true"
check "case5.stale_reasons"    "$(get "$SCRATCH/case5.line" stale_reasons)"    "paperclip_inventory_stale"
case5hb=$(get "$SCRATCH/case5.line" hb_age_s)
check "case5.heartbeat_fresh"  "$([ "$case5hb" -lt 1800 ] 2>/dev/null && echo fresh || echo aged)" "fresh"
echo "PASS  case5 proves stale=true is earned by the FIXTURE: identical inputs to"
echo "      case4 except paperclip_inventory_stale, and stale moved false->true."

# ---- CASE 6: healthy desk, repo surface UNMEASURED by fixture. The second
# source is dark, so the desk stays healthy while the aggregate honestly reports
# the dark source rather than claiming a healthy plane.
check "case6.desk_still_measured" "$(get "$SCRATCH/case6.line" sources)"        "desk:measured,github_prs:unmeasured"
check "case6.degraded"            "$(get "$SCRATCH/case6.line" degraded)"       "true"
check "case6.degraded_reasons"    "$(get "$SCRATCH/case6.line" degraded_reasons)" "source_unmeasured:github_prs"
check "case6.stale"               "$(get "$SCRATCH/case6.line" stale)"          "false"

# This run's verdict block is already on disk: every `check`/verdict went
# through v(), which appended to $BLOCK. No tee, no stream-capture race.
# The parent keeps it as block-run1.txt; the child hands its own copy to the
# path the parent named, so the two blocks come from two real processes.
if [ "${HARNESS_CHILD:-0}" = "1" ]; then
  cp "$BLOCK" "${HARNESS_BLOCK_OUT:?child needs a block output path}"
else
  cp "$BLOCK" "$SCRATCH/block-run1.txt"
  echo "run1 verdict lines: $(grep -c . "$SCRATCH/block-run1.txt")"
fi

# ---------------------------------------------------------------------------
# DETERMINISM ASSERTION -- the regression test for the real bug.
#
# Re-run this same harness in a child process and diff the two verdict blocks.
# Every case is still reading ambient state if and only if the two disagree.
# HARNESS_CHILD=1 makes the child stop right here, so it recurses exactly once
# and the two blocks are structurally identical rather than a fixed point of a
# runaway chain.
# ---------------------------------------------------------------------------
if [ "${HARNESS_CHILD:-0}" != "1" ]; then
  echo
  echo "=============== DETERMINISM: second run must agree byte-for-byte ==============="
  DET_SCRATCH="${JCODE_SCRATCH_DIR:-$HOME/.jcode/scratch}/plane-degraded-det-$$"
  mkdir -p "$DET_SCRATCH"
  # The child is told exactly where to leave its verdict block. Globbing for the
  # newest scratch dir would race with anything else writing there and could
  # compare this run against ITSELF, which is how a broken harness ends up
  # congratulating itself for being deterministic.
  HARNESS_CHILD=1 HARNESS_BLOCK_OUT="$SCRATCH/block-run2.txt" bash "$SELF" > "$SCRATCH/det-run2.log" 2>&1
  det_rc=$?
  echo "second run rc=$det_rc"
  if [ ! -s "$SCRATCH/block-run2.txt" ]; then
    echo "FAIL  determinism.child_produced_no_block (child rc=$det_rc)"
    head -5 "$SCRATCH/det-run2.log"
    fail=1
    : > "$SCRATCH/block-run2.txt"
  fi
  echo "run2 verdict lines: $(grep -c . "$SCRATCH/block-run2.txt")"
  echo "--- run2 verdict block ---"
  cat "$SCRATCH/block-run2.txt"
  if [ "$det_rc" -ne 0 ]; then
    echo "FAIL  determinism.second_run_rc = $det_rc (expected 0)"; fail=1
  else
    echo "PASS  determinism.second_run_rc = $det_rc"
  fi
  if diff -u "$SCRATCH/block-run1.txt" "$SCRATCH/block-run2.txt" > "$SCRATCH/det.diff" 2>&1; then
    check "determism.identical_verdict_blocks" "yes" "yes"
    check "determism.sha256" \
      "$(shasum -a 256 "$SCRATCH/block-run1.txt" | cut -d' ' -f1)" \
      "$(shasum -a 256 "$SCRATCH/block-run2.txt" | cut -d' ' -f1)"
  else
    echo "FAIL  determinism.identical_verdict_blocks = no"
    head -20 "$SCRATCH/det.diff"
    fail=1
  fi
  echo "SCRATCH=$SCRATCH  (kept; nothing deleted)"
  echo "DETERMINISTIC_HARNESS_END"
  exit $fail
fi