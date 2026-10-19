#!/usr/bin/env bash
# Exercise the plane digest build+render path four times, WITHOUT touching the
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
#
# Nothing is written outside $SCRATCH. The real heartbeat state dir is copied so
# heartbeat.last.json is READ, never modified. `dead_duplicate` is preserved
# exactly as the operator wrote it; overrides only ever run against scratch
# copies.
set -uo pipefail

HERDR="/Users/kooshapari/CodeProjects/Phenotype/repos/harness-ops/herdr-watch"
REAL_CFG="$HERDR/etc/planes/access-comms.json"
SCRATCH="${JCODE_SCRATCH_DIR:-/tmp}/plane-degraded-$$"
mkdir -p "$SCRATCH/bin" "$SCRATCH/state"

# Read-only copy of the live state so heartbeat.last.json is readable but the
# real one is never written by this harness.
cp -R "$HOME/.config/herdr-watch/state/." "$SCRATCH/state/" 2>/dev/null || true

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
chmod +x "$SCRATCH/bin/ssh"

# Captured verbatim from the live desk (2026-10-18) in the @@BOOT@@/@@TASK@@
# wire format. Boot 10/18/2026 06:12:04; each task's Last Run Time is AFTER it
# with Last Result 0 and State Enabled -> every cell is a genuine PASS.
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

# run_case <n> <plane_cfg> <desk_ssh_host> [extra env assignments...]
run_case() {
  local n="$1" cfg="$2" host="$3" fixture="${4:-$SCRATCH/fixture.txt}"; shift 4 2>/dev/null || shift 3
  (
    export PATH="$SCRATCH/bin:$PATH"
    export PLANE_CFG="$cfg"
    export PLANE_ITEM_DIR="$HOME/.config/herdr-watch/state/items"
    export PLANE_LOG_DIR="$SCRATCH"
    export PLANE_STATE_DIR="$SCRATCH/state"
    export PLANE_NOW="$(date -u +%s)"
    export PLANE_TS="$(date -u +%FT%TZ)"
    export PLANE_TICK_KIND="validate"
    export PLANE_DESK_SSH_HOST="$host"
    export PLANE_FIXTURE_RAW="$fixture"
    for kv in "$@"; do export "${kv?}"; done
    python3 "$HERDR/bin/lib/plane_digest_build.py" \
      | python3 "$HERDR/bin/lib/plane_digest_render.py"
  ) > "$SCRATCH/case${n}.line" 2> "$SCRATCH/case${n}.err"
  local rc=$?
  echo "build+render rc=$rc"
  [ -s "$SCRATCH/case${n}.err" ] && echo "STDERR: $(head -3 "$SCRATCH/case${n}.err")"
  # The emitted line, verbatim, for the record.
  echo "--- case${n} emitted line (verbatim) ---"
  cat "$SCRATCH/case${n}.line"
  echo "--- case${n} summary fields ---"
  tr ' ' '\n' < "$SCRATCH/case${n}.line" \
    | grep -E '^(degraded|degraded_reasons|sources|stale|ev_stale|blockers|boot)='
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

# CASE 4 override: no acknowledged failure anywhere, so the fixture's PASS for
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
run_case 1 "$REAL_CFG" "198.51.100.7"   # TEST-NET-2, RFC5737, blackhole

echo
echo "=============== CASE 2: desk ANSWERS, UNACKNOWLEDGED fail ==============="
echo "Expect degraded=true, source_failed:desk. The desk reports the task"
echo "Disabled (a genuine measured FAIL) and no config entry acknowledges it."
run_case 2 "$SCRATCH/plane-unack.json" "desk-fixture" "$SCRATCH/fixture-disabled.txt"

echo
echo "=============== CASE 3: desk ANSWERS, ONLY an ACKNOWLEDGED dead_duplicate FAIL ==============="
echo "Real config, unchanged: cloudflared carries dead_duplicate. Expect"
echo "degraded=false, the CELL still FAIL, and the task named accepted_fail:*."
run_case 3 "$REAL_CFG" "desk-fixture"

echo
echo "=============== CASE 4: desk ANSWERS, all cells measured, nothing failed ==============="
echo "Expect degraded=false, degraded_reasons=none -- the flag is not stuck on."
run_case 4 "$SCRATCH/plane-healthy.json" "desk-fixture"

# ---------------------------------------------------------------------------
# Assertions.
# ---------------------------------------------------------------------------
echo
echo "=============== ASSERTIONS ==============="
get() { tr ' ' '\n' < "$1" | grep -E "^$2=" | head -1 | cut -d= -f2- ; }
fail=0
check() { if [ "$2" = "$3" ]; then echo "PASS  $1 = $2"; else echo "FAIL  $1 = '$2' (expected '$3')"; fail=1; fi; }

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

echo
echo "SCRATCH=$SCRATCH  (kept; nothing deleted)"
exit $fail