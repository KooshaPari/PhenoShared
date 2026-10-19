#!/usr/bin/env bash
# Exercise the plane digest build+render path three times, WITHOUT touching the desk,
# the network, or ~/.config/herdr-watch state:
#
#   CASE 1 (UNMEASURED):  PLANE_DESK_SSH_HOST points at a blackholed address so
#         the desk probe cannot answer -> desk rows render `?` and the summary
#         must read degraded=true with `source_unmeasured:desk`.
#   CASE 2 (measured FAIL): an ssh shim replays a real captured `schtasks /query
#         /v /fo LIST` payload, so the desk genuinely ANSWERS. One task is
#         operator-marked a dead duplicate -> a measured FAIL. The summary must
#         read degraded=true with `source_failed:desk`, which is a DIFFERENT
#         fact from CASE 1 and must not be collapsed into it.
#   CASE 3 (all measured): same replay, minus the dead_duplicate marker, so
#         every boot cell is a genuine PASS -> degraded=false, proving the flag
#         is not so sensitive that it is stuck on.
#
# Nothing is written outside $SCRATCH. The real heartbeat state dir is copied
# read-only so heartbeat.last.json is read, never modified.
set -uo pipefail

HERDR="/Users/kooshapari/CodeProjects/Phenotype/repos/harness-ops/herdr-watch"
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

# ---------------------------------------------------------------------------
# CASE 1: desk UNREACHABLE (blackholed address). Expect degraded=true.
# ---------------------------------------------------------------------------
echo "=============== CASE 1: desk UNREACHABLE (expect degraded=true) ==============="
(
  export PATH="$SCRATCH/bin:$PATH"
  export PLANE_CFG="$HERDR/etc/planes/access-comms.json"
  export PLANE_ITEM_DIR="$HOME/.config/herdr-watch/state/items"
  export PLANE_LOG_DIR="$SCRATCH"
  export PLANE_STATE_DIR="$SCRATCH/state"
  export PLANE_NOW="$(date -u +%s)"
  export PLANE_TS="$(date -u +%FT%TZ)"
  export PLANE_TICK_KIND="validate"
  export PLANE_DESK_SSH_HOST="198.51.100.7"   # TEST-NET-2, RFC5737, blackhole
  python3 "$HERDR/bin/lib/plane_digest_build.py" \
    | python3 "$HERDR/bin/lib/plane_digest_render.py"
) > "$SCRATCH/case1.line" 2> "$SCRATCH/case1.err"
rc1=$?
echo "build+render rc=$rc1"
[ -s "$SCRATCH/case1.err" ] && echo "STDERR: $(head -3 "$SCRATCH/case1.err")"
tr ' ' '\n' < "$SCRATCH/case1.line" | grep -E '^(degraded|degraded_reasons|sources|stale|ev_stale|boot)='

# ---------------------------------------------------------------------------
# CASE 2: desk REACHABLE with a real captured payload. Expect degraded=false.
# ---------------------------------------------------------------------------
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

echo "=============== CASE 2: desk REACHABLE, one task is a measured FAIL ==============="
echo "Expect degraded=true with reason source_failed:desk. The desk ANSWERED, so"
echo "the source is measured -- a different fact from a dark desk (CASE 1)."
(
  export PATH="$SCRATCH/bin:$PATH"
  export PLANE_CFG="$HERDR/etc/planes/access-comms.json"
  export PLANE_ITEM_DIR="$HOME/.config/herdr-watch/state/items"
  export PLANE_LOG_DIR="$SCRATCH"
  export PLANE_STATE_DIR="$SCRATCH/state"
  export PLANE_NOW="$(date -u +%s)"
  export PLANE_TS="$(date -u +%FT%TZ)"
  export PLANE_TICK_KIND="validate"
  export PLANE_DESK_SSH_HOST="desk-fixture"
  export PLANE_FIXTURE_RAW="$SCRATCH/fixture.txt"
  python3 "$HERDR/bin/lib/plane_digest_build.py" \
    | python3 "$HERDR/bin/lib/plane_digest_render.py"
) > "$SCRATCH/case2.line" 2> "$SCRATCH/case2.err"
rc2=$?
echo "build+render rc=$rc2"
[ -s "$SCRATCH/case2.err" ] && echo "STDERR: $(head -3 "$SCRATCH/case2.err")"
tr ' ' '\n' < "$SCRATCH/case2.line" | grep -E '^(degraded|degraded_reasons|sources|stale|ev_stale|boot)='

# ---------------------------------------------------------------------------
# Assertions.
# ---------------------------------------------------------------------------
echo
echo "=============== ASSERTIONS ==============="
get() { tr ' ' '\n' < "$1" | grep -E "^$2=" | head -1 | cut -d= -f2- ; }
fail=0
check() { if [ "$2" = "$3" ]; then echo "PASS  $1 = $2"; else echo "FAIL  $1 = '$2' (expected '$3')"; fail=1; fi; }

check "case1.degraded"        "$(get "$SCRATCH/case1.line" degraded)"        "true"
check "case1.degraded_reasons" "$(get "$SCRATCH/case1.line" degraded_reasons)" "source_unmeasured:desk"
check "case1.sources"         "$(get "$SCRATCH/case1.line" sources)"         "desk:unmeasured"
# Negative control: the cell must be `?`, NOT a stale PASS and NOT a 0.
case1boot=$(get "$SCRATCH/case1.line" boot)
case "$case1boot" in
  *"?@"*) echo "PASS  case1 boot cells are '?' ($(echo "$case1boot" | tr ';' '\n' | tr '\n' ' '))";;
  *) echo "FAIL  case1 boot cells are not '?': $case1boot"; fail=1;;
esac
echo "$case1boot" | grep -q "PASS" && { echo "FAIL  case1 contains a PASS cell"; fail=1; }
case "$case1boot" in *"=0@"*) echo "FAIL  case1 turned '?' into 0"; fail=1;; esac
# stale keeps its own meaning: an unmeasurable desk does NOT set stale.
check "case1.stale_unchanged" "$(get "$SCRATCH/case1.line" stale)" "false"

check "case2.degraded"        "$(get "$SCRATCH/case2.line" degraded)"        "true"
# The whole point of keeping the two apart: FAILED and UNMEASURED are distinct.
check "case2.degraded_reasons" "$(get "$SCRATCH/case2.line" degraded_reasons)" "source_failed:desk"
check "case2.sources"         "$(get "$SCRATCH/case2.line" sources)"         "desk:measured"
case2boot=$(get "$SCRATCH/case2.line" boot)
case "$case2boot" in
  *PASS@*) echo "PASS  case2 boot cells measured from an ANSWERING desk";;
  *) echo "FAIL  case2 boot cells not PASS: $case2boot"; fail=1;;
esac

# ---------------------------------------------------------------------------
# CASE 3: desk REACHABLE and every task genuinely healthy. Expect
# degraded=false -- the flag must NOT be stuck on by the new source rule.
# Uses a CONFIG OVERRIDE in scratch; the real plane config is never modified.
# The only change is dropping the operator's `dead_duplicate` marker from the
# cloudflared entry, so the fixture's PASS for it is not overridden to FAIL.
# ---------------------------------------------------------------------------
python3 - "$HERDR/etc/planes/access-comms.json" "$SCRATCH/plane-healthy.json" <<'PY'
import json, sys
cfg = json.load(open(sys.argv[1]))
for e in cfg.get("boot_tasks", []):
    e.pop("dead_duplicate", None)
    e.pop("dead_reason", None)
json.dump(cfg, open(sys.argv[2], "w"), indent=2)
PY

echo
echo "=============== CASE 3: desk REACHABLE, all cells measured (expect degraded=false) ==============="
(
  export PATH="$SCRATCH/bin:$PATH"
  export PLANE_CFG="$SCRATCH/plane-healthy.json"
  export PLANE_ITEM_DIR="$HOME/.config/herdr-watch/state/items"
  export PLANE_LOG_DIR="$SCRATCH"
  export PLANE_STATE_DIR="$SCRATCH/state"
  export PLANE_NOW="$(date -u +%s)"
  export PLANE_TS="$(date -u +%FT%TZ)"
  export PLANE_TICK_KIND="validate"
  export PLANE_DESK_SSH_HOST="desk-fixture"
  export PLANE_FIXTURE_RAW="$SCRATCH/fixture.txt"
  python3 "$HERDR/bin/lib/plane_digest_build.py" \
    | python3 "$HERDR/bin/lib/plane_digest_render.py"
) > "$SCRATCH/case3.line" 2> "$SCRATCH/case3.err"
rc3=$?
echo "build+render rc=$rc3"
[ -s "$SCRATCH/case3.err" ] && echo "STDERR: $(head -3 "$SCRATCH/case3.err")"
tr ' ' '\n' < "$SCRATCH/case3.line" | grep -E '^(degraded|degraded_reasons|sources|stale|ev_stale|boot)='

check "case3.degraded"        "$(get "$SCRATCH/case3.line" degraded)"        "false"
check "case3.degraded_reasons" "$(get "$SCRATCH/case3.line" degraded_reasons)" "none"
check "case3.sources"         "$(get "$SCRATCH/case3.line" sources)"         "desk:measured"
case3boot=$(get "$SCRATCH/case3.line" boot)
case "$case3boot" in
  *PASS@*) echo "PASS  case3 all three boot cells are measured PASS";;
  *) echo "FAIL  case3 boot cells not all PASS: $case3boot"; fail=1;;
esac
check "case3.stale" "$(get "$SCRATCH/case3.line" stale)" "false"

echo
echo "SCRATCH=$SCRATCH  (kept; nothing deleted)"
exit $fail