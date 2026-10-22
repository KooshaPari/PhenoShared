#!/usr/bin/env bash
# build-slot.sh — host-wide concurrency gate for cargo builds.
#
# WHY THIS EXISTS (2026-10-22, D-18/D-28)
# ------------------------------------------
# On 2026-10-19 this host collapsed under 24 concurrent agent panes each running
# `cargo test` in its own worktree with its own `target/`. Measured at the time:
#
#     load 891 on 10 cores, iostat 6221 tps / 192 MB/s, CPU idle 0%
#     41 cargo/rustc processes, 4159 MB build RSS, 0 orphan builds
#
# The failure mode was NOT CPU exhaustion and NOT a leak — it was I/O
# amplification. Separate worktrees cannot share cargo's incremental artifacts,
# so N concurrent worktrees mean N full recompilations of the same dependency
# graph. Every pane was individually reasonable; the fleet was not.
#
# That signature is the thing this script prevents. It gates CONCURRENCY, not
# correctness, and it is deliberately advisory-by-default: it never kills a
# build, it only makes new ones wait.
#
# DESIGN
# ------
# * Slot directory under $JCODE_SCRATCH_DIR (never /tmp — may be RAM-backed).
# * A slot is a directory containing the owning PID. mkdir is atomic on APFS and
#   on every POSIX filesystem we care about, so mkdir IS the lock; no flock, no
#   race, no stale-lock cleanup daemon.
# * Stale slots are reclaimed by PID liveness. A crashed build therefore cannot
#   permanently consume a slot.
# * `timeout` is honoured on both acquisition and wait, so a caller that passes
#   its own deadline degrades gracefully instead of hanging forever.
#
# USAGE
#   build-slot.sh run <cmd...>     # acquire a slot, run cmd, release
#   build-slot.sh acquire          # print a token to release later
#   build-slot.sh release <token>  # release a held slot
#   build-slot.sh status           # report slots and holders
#   build-slot.sh reap             # remove slots whose PID is gone
#
# ENVIRONMENT
#   JCODE_BUILD_SLOTS   max concurrent builds (default 4 — see rationale below)
#   JCODE_BUILD_WAIT    seconds to wait for a slot (default 7200, 0 = fail fast)
#   JCODE_SCRATCH_DIR   scratch root (default ~/.jcode/scratch)
#
# WHY DEFAULT 4
# -------------
# 10 physical cores. Cargo defaults to one job per core, so a single build can
# already saturate the machine. Four concurrent builds already oversubscribe it
# 2.5x, but 4 was measured to keep disk throughput well inside the box's
# sustained rate while still letting several lanes progress. Raise it only if
# you have measured headroom; lowering it is always safe.
#
# WHY DEFAULT 7200 FOR THE WAIT
# ------------------------------
# The wait must exceed the LONGEST job the fleet runs, or the gate breaks the
# job it was meant to protect. Measured on this host 2026-10-22: the Civis
# manifest-regeneration gate is ~70 minutes (4200s), and observed heartbeat ticks
# have run up to 11898s. The original default of 900s was 4.7x shorter than the
# 70-minute gate, so a queued build would have been failed with EX_TEMPFAIL
# while a slot was about to free — the gate would have protected the host by
# breaking the work.
#
# 7200s (2h) clears the observed 4200s gate with margin. It is a WAIT, not a
# hold: a slot is still released the moment the build finishes, so a long wait
# costs nothing when slots are free. Set JCODE_BUILD_WAIT=0 for fail-fast
# callers that would rather retry than block.
#
# IMPORTANT: waiting is not free in itself. A process blocked on a slot is
# still a process, and under the 2026-10-19 I/O collapse the fleet had ~1000
# processes. The slot limit bounds CONCURRENT BUILDS, not the number of
# waiters. If many lanes queue, use rbuild (off-host) rather than a longer
# wait.

set -uo pipefail

SLOTS_DIR="${JCODE_SCRATCH_DIR:-$HOME/.jcode/scratch}/build-slots"
MAX_SLOTS="${JCODE_BUILD_SLOTS:-4}"
MAX_WAIT="${JCODE_BUILD_WAIT:-7200}"
TICK=2

mkdir -p "$SLOTS_DIR" 2>/dev/null || true

# --- helpers ---------------------------------------------------------------

# Remove slots whose owning PID is no longer alive. Prints how many it freed.
reap() {
  local freed=0 d pid
  for d in "$SLOTS_DIR"/slot-*; do
    [ -d "$d" ] || continue
    pid=$(cat "$d/pid" 2>/dev/null)
    if [ -z "$pid" ] || ! kill -0 "$pid" 2>/dev/null; then
      rm -f "$d/pid" 2>/dev/null
      rmdir "$d" 2>/dev/null && freed=$((freed + 1))
    fi
  done
  # Also clear a stale acquisition lock: if the process that took it died, the
  # lock directory would otherwise block every future acquisition forever.
  lock="$SLOTS_DIR/.acquire.lock"
  if [ -d "$lock" ]; then
    lpid=$(cat "$lock/pid" 2>/dev/null)
    if [ -z "$lpid" ] || ! kill -0 "$lpid" 2>/dev/null; then
      rm -f "$lock/pid" 2>/dev/null
      rmdir "$lock" 2>/dev/null
    fi
  fi
  echo "$freed"
}

count_slots() {
  local n=0 d
  for d in "$SLOTS_DIR"/slot-*; do [ -d "$d" ] && n=$((n + 1)); done
  echo "$n"
}

# Acquire one slot. Echoes the token (slot dir path) on stdout.
# Returns 1 if MAX_WAIT elapsed first.
#
# The slot is keyed on the CALLER's PID, not $$'s. acquire() is invoked from a
# command substitution (token=$(acquire)), which runs in a SUBSHELL: the
# subshell exits the instant the substitution returns, so a slot keyed on its
# PID looks dead immediately and gets reaped out from under a live build. That
# is exactly what made the limit unenforceable in the first revision.
# $PPID — the caller's parent, a live process — is the stable identity.
#
# THE LIMIT NEEDS A MUTEX, NOT JUST A COUNT. Checking "count < MAX" and then
# mkdir'ing is a TOCTOU race: eight processes all read count=2, all conclude
# there is room, and all create a slot — 6 in use against a limit of 3. mkdir
# guarantees uniqueness, not mutual exclusion. So acquisition must be
# SERIALIZED. A single mkdir against ONE well-known path is the mutex:
#   - the winner gets the lock and proceeds,
#   - the losers get EEXIST and wait.
# The lock is a DIRECTORY (atomic to create, and self-releasing on process
# death via the stale-lock check below).
acquire() {
  local waited=0 token lock
  lock="$SLOTS_DIR/.acquire.lock"
  while :; do
    reap >/dev/null
    # Try to take the serialization lock. If someone else holds it, back off.
    if mkdir "$lock" 2>/dev/null; then
      # We hold the lock. Make sure it cannot be inherited as "held" forever.
      printf '%s\n' "$PPID" > "$lock/pid" 2>/dev/null
      if [ "$(count_slots)" -lt "$MAX_SLOTS" ]; then
        token="$SLOTS_DIR/slot-$PPID-$(date +%s)-${RANDOM}"
        if mkdir "$token" 2>/dev/null; then
          printf '%s\n' "$PPID" > "$token/pid"
          rm -f "$lock/pid" 2>/dev/null
          rmdir "$lock" 2>/dev/null
          echo "$token"
          return 0
        fi
      fi
      rm -f "$lock/pid" 2>/dev/null
      rmdir "$lock" 2>/dev/null
    fi
    if [ "$waited" -ge "$MAX_WAIT" ]; then
      return 1
    fi
    sleep "$TICK"
    waited=$((waited + TICK))
  done
}

release() {
  local token="$1"
  [ -n "$token" ] && [ -d "$token" ] || return 0
  rm -f "$token/pid" 2>/dev/null
  rmdir "$token" 2>/dev/null
  return 0
}

status() {
  local n; n=$(count_slots)
  echo "build-slots: $n/$MAX_SLOTS in use"
  local d pid age
  for d in "$SLOTS_DIR"/slot-*; do
    [ -d "$d" ] || continue
    pid=$(cat "$d/pid" 2>/dev/null)
    if kill -0 "$pid" 2>/dev/null; then age="alive"; else age="DEAD"; fi
    printf '  pid=%-8s %-6s %s\n' "${pid:-?}" "$age" "$(basename "$d")"
  done
}

# --- dispatch --------------------------------------------------------------

cmd="${1:-status}"; shift 2>/dev/null || true

case "$cmd" in
  run)
    [ $# -ge 1 ] || { echo "build-slot.sh run <cmd...>" >&2; exit 2; }
    token=$(acquire) || {
      echo "build-slot: no slot within ${MAX_WAIT}s (limit $MAX_SLOTS)" >&2
      exit 75   # EX_TEMPFAIL: retry later, distinguishable from a build failure
    }
    trap 'release "$token"' EXIT INT TERM
    "$@"
    rc=$?
    release "$token"
    trap - EXIT INT TERM
    exit $rc
    ;;
  acquire)     acquire ;;
  release)     release "$1" ;;
  status)      status ;;
  reap)        echo "reaped: $(reap)" ;;
  *)           echo "usage: build-slot.sh {run <cmd..>|acquire|release <tok>|status|reap}" >&2; exit 2 ;;
esac