#!/usr/bin/env bash
# cargo-guard.sh — advisory wrapper for LOCAL cargo invocations.
#
# WHY (2026-10-22, after D-18 / D-28)
# -----------------------------------
# `rbuild` already solves the D-18 duplication for the lanes that use it: it
# rsyncs to the desk and builds there against a SHARED CARGO_TARGET_DIR
# ($REMOTE_ROOT/_target), so concurrent rbuild invocations reuse one artifact
# graph. The lanes that run cargo LOCALLY are the gap — each worktree compiles
# into its own target/, so N local worktrees mean N full recompilations of the
# same dependency graph, which is what saturated the disk on 2026-10-19.
#
# This wrapper is ADVISORY BY DEFAULT. It does not rewrite your command, does
# not move your build off the machine, and does not fail your build. It gates
# concurrency so a fleet of local builds cannot reproduce the collapse, and it
# prints a one-line hint when the alternative (rbuild) would be better.
#
# USAGE
#   cargo-guard.sh cargo test -p foo        # runs the command through the gate
#   cargo-guard.sh --remote <repo> cargo …  # hints that rbuild is preferable
#
# ENVIRONMENT
#   JCODE_BUILD_SLOTS   max concurrent local builds (default 4)
#   JCODE_BUILD_WAIT    seconds to wait for a slot (default 900)
#   JCODE_SCRATCH_DIR   scratch root (default ~/.jcode/scratch)
#
# To adopt it fleet-wide, point CARGO at this wrapper or have lanes call it
# explicitly. Nothing here is automatic, deliberately: silently rerouting a
# developer's build would be worse than the problem.

set -uo pipefail

SLOT_SCRIPT="${JCODE_BUILD_SLOT_SCRIPT:-$HOME/CodeProjects/Phenotype/repos/harness-ops/bin/build-slot.sh}"

if [ ! -x "$SLOT_SCRIPT" ]; then
  echo "cargo-guard: slot script not found at $SLOT_SCRIPT; running command ungated" >&2
  exec "$@"
fi

hint_remote() {
  local repo="${1:-}"
  [ -n "$repo" ] || return 0
  cat >&2 <<EOF
cargo-guard: this build is running LOCALLY. If it is a Rust workspace build,
  rbuild would run it on the desk against a shared CARGO_TARGET_DIR, which is
  what prevents the 2026-10-19 I/O collapse:
    rbuild $repo ${*:2}
EOF
}

if [ "${1:-}" = "--remote" ]; then
  repo="${2:-}"; shift 2
  hint_remote "$repo" "$@"
fi

exec "$SLOT_SCRIPT" run "$@"
