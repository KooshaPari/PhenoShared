#!/usr/bin/env bash
# install-launchd.sh — Install the launchd plist for the agentcom-inbox daemon
#
# This makes the daemon survive sleep/wake by registering with launchd. If the
# daemon ever dies (OOM, sleep-induced network death, manual kill), launchd
# will restart it within ~30s (ThrottleInterval).
#
# Pre-conditions:
#   - The plist file exists at $REPO_DIR/launchd/com.kooshapari.agentcom-inbox.plist
#   - The daemon can start (RESEND_API_KEY in ~/.config/agent-comms/resend.env, paperclip :3180 reachable)
#
# Usage:
#   ./install-launchd.sh install   # copy to ~/Library/LaunchAgents/ and load
#   ./install-launchd.sh uninstall # unload and remove
#   ./install-launchd.sh status    # show launchd state
#
# Run from: $REPO_DIR (harness-ops)

set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PLIST_SRC="${REPO_DIR}/launchd/com.kooshapari.agentcom-inbox.plist"
PLIST_DST="${HOME}/Library/LaunchAgents/com.kooshapari.agentcom-inbox.plist"
LABEL="com.kooshapari.agentcom-inbox"

case "${1:-install}" in
  install)
    if [ ! -f "$PLIST_SRC" ]; then
      echo "ERROR: $PLIST_SRC not found" >&2
      exit 1
    fi
    if [ -f "$PLIST_DST" ]; then
      echo "==> (1/3) Plist already installed at $PLIST_DST (will be replaced)"
    fi
    cp "$PLIST_SRC" "$PLIST_DST"
    chmod 644 "$PLIST_DST"
    echo "==> (1/3) Plist copied to $PLIST_DST"
    echo "==> (2/3) Loading with launchctl"
    launchctl load -w "$PLIST_DST" 2>&1 || true
    echo "==> (3/3) Done. Verify with: launchctl list | grep $LABEL"
    echo ""
    echo "Note: RunAtLoad=false, so the daemon is NOT auto-started now. Start it with:"
    echo "  $REPO_DIR/bin/start-agentcom-inbox.sh start"
    echo "Or kick launchd into action with:"
    echo "  launchctl kickstart -k $LABEL"
    ;;
  uninstall)
    if [ -f "$PLIST_DST" ]; then
      launchctl unload "$PLIST_DST" 2>&1 || true
      rm -f "$PLIST_DST"
      echo "Removed $PLIST_DST"
    else
      echo "Plist not installed at $PLIST_DST; nothing to do"
    fi
    ;;
  status)
    if launchctl list 2>/dev/null | grep -q "$LABEL"; then
      echo "INSTALLED (in launchctl list)"
      launchctl list 2>/dev/null | grep "$LABEL"
    else
      echo "NOT INSTALLED"
    fi
    echo ""
    echo "Daemon status (independent of plist):"
    "$REPO_DIR/bin/start-agentcom-inbox.sh" status
    ;;
  *) echo "usage: $0 [install|uninstall|status]" >&2; exit 1 ;;
esac
