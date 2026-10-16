# lib/env.sh — environment defaults, dir setup, log helper
#
# Source order: first (must run before any other lib/ module).
# Establishes the canonical env-var defaults, creates required dirs,
# and exposes `log` as the per-tick writer. HERDR_UP starts false here
# and is upgraded by lib/herdr_api.sh after a successful snapshot parse.

REPO_DIR="${HERDR_WATCH_REPO:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
CONFIG_DIR="${HERDR_WATCH_CONFIG:-$HOME/.config/herdr-watch/groups}"
STATE_DIR="${HERDR_WATCH_STATE:-$HOME/.config/herdr-watch/state}"
ITEM_DIR="$STATE_DIR/items"
LOG_DIR="${HERDR_WATCH_LOG:-$HOME/.config/herdr-watch/logs}"
LOCK_DIR="${HERDR_WATCH_LOCK:-$HOME/.config/herdr-watch/locks}"
PARENT_COOLDOWN_FILE="${HERDR_WATCH_PARENT_COOLDOWN:-$HOME/.config/herdr-watch/parent-3fcfc012.cooldown}"
# Per-parent cooldown pattern (fix #10): the single PARENT_COOLDOWN_FILE above
# is the canonical one for parent 3fcfc012. For multi-parent orgs, callers
# should set HERDR_WATCH_PARENT_COOLDOWN to `parent-${id}.cooldown` explicitly.
PRIMITIVE="${HERDR_WATCH_PRIMITIVE:-$HOME/bin/herdr-watch.sh}"
PAPERCLIP_BASE="${HERDR_WATCH_PAPERCLIP_BASE:-http://127.0.0.1:3180}"
COMPANY_ID="${HERDR_WATCH_COMPANY_ID:-80f9a008-58f8-46e1-ae2e-c06c3cd06c9b}"
OBSERVE_ONLY_DEFAULT="${HERDR_WATCH_OBSERVE_ONLY:-true}"

# Global herdr-up flag: set false if any herdr API call returns empty. Used
# as a defense-in-depth gate so that even with OBSERVE_ONLY=false, no
# dispatch is ever attempted when herdr is unreachable.
HERDR_UP="false"

mkdir -p "$ITEM_DIR" "$LOG_DIR" "$LOCK_DIR"

# Global state: set by snapshot loader in the parent shell (NOT in a subshell,
# because $(...) would lose any in-subshell HERDR_UP=true write-back).
HERDR_UP="false"
HERDR_SNAPSHOT=""
HERDR_PARSE_ERROR=""
HERDR_SNAPSHOT_TS=""
PAPERCLIP_PARSE_ERROR=""
PAPERCLIP_LAST_HTTP="000"
# Freshness of the inventory rollup. Set by lib/paperclip_inventory.sh: "false"
# after a healthy paginated pass writes the totals; "true" when totals were
# rolled up from on-disk per-item state files because paperclip was
# unreachable. Exposed in heartbeat.last.json as paperclip_inventory_stale.
PAPERCLIP_INVENTORY_STALE="false"

log() {
  printf '%s [heartbeat] %s\n' "$(date -u +%FT%TZ)" "$*" | tee -a "$LOG_DIR/heartbeat.log"
}