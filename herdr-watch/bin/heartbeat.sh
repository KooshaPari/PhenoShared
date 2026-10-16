#!/usr/bin/env bash
# heartbeat.sh — 600s inventory heartbeat for herdr/paperclip org + project items
#
# Per operator directive 2026-10-16 00:59Z-01:04Z:
#   - 600s cadence, RunAtLoad=true, recurring (StartInterval), ThrottleInterval=30
#   - Track per item: owner (verified or UNOWNED), state, next_action, last_evidence,
#     blockers, lifecycle (active -> completed -> sunset-pending -> sunset)
#   - Lifecycle transitions are evidence-gated; no destructive closure/deletion
#   - Inventory scope: herdr terminal panes + paperclip agents (when reachable)
#   - Read-only observation tick if ownership ambiguous
#   - Focused-pane / DoNot / cooldown gates before any dispatch
#   - Framework independent of paperclip outage (fail-closed)
#
# State surfaces:
#   ~/.config/herdr-watch/state/items/<item-id>.json     per-item durable state
#   ~/.config/herdr-watch/state/heartbeat.last.json      last-tick machine summary
#   ~/.config/herdr-watch/logs/heartbeat.log             human-readable per-tick log
#
# Per-item id: <kind>:<id>  e.g. herdr_pane:w7:p1K, paperclip_agent:3fcfc012-...
#
# Usage:
#   heartbeat.sh run           # full tick (used by launchd + manual)
#   heartbeat.sh status        # show last-tick summary
#   heartbeat.sh list          # list all per-item state files
#   heartbeat.sh focused       # show currently-focused pane (live)
#
# Architecture (post-refactor 2026-10-16): the script is a small entrypoint
# that sources lib/*.sh in dependency order. The 665-line monolith is split
# into 7 cohesive modules so each file stays well under the 350-line target.
# Behavior is preserved exactly: same env defaults, same lock owner-liveness
# check, same tick-provenance tag, same per-item JSON, same last-tick summary
# shape, same log lines. Launchd plist invokes `./heartbeat.sh run` from
# this directory so the entrypoint MUST stay at bin/heartbeat.sh.

set -uo pipefail

BIN_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LIB_DIR="$BIN_DIR/lib"

# Source order matters: env (vars+dirs+log) -> provenance (TICK_KIND)
# -> lock (acquires singleton; may exit 0) -> API modules -> tick.
# Env.sh's REPO_DIR derivation uses BASH_SOURCE[0] internally; in the original
# monolith that resolved to bin/heartbeat.sh, so REPO_DIR = bin/.. = herdr-watch.
# In the modular layout, env.sh's BASH_SOURCE[0] is itself (lib/env.sh), so we
# set HERDR_WATCH_REPO explicitly to preserve the original REPO_DIR semantics.
export HERDR_WATCH_REPO="${HERDR_WATCH_REPO:-$(cd "$BIN_DIR/.." && pwd)}"
source "$LIB_DIR/env.sh"
source "$LIB_DIR/provenance.sh"
source "$LIB_DIR/lock.sh"
source "$LIB_DIR/herdr_api.sh"
source "$LIB_DIR/paperclip_api.sh"
source "$LIB_DIR/paperclip_inventory.sh"
source "$LIB_DIR/inventory.sh"
source "$LIB_DIR/summary.sh"
source "$LIB_DIR/tick.sh"

cmd="${1:-run}"

case "$cmd" in
  run)    run_tick ;;
  status) cat "$STATE_DIR/heartbeat.last.json" 2>/dev/null || echo "(no heartbeat yet)" ;;
  list)   ls -la "$ITEM_DIR" 2>/dev/null | tail -n +2 ;;
  focused) get_focused ;;
  *) echo "usage: $0 [run|status|list|focused]" >&2; exit 64 ;;
esac