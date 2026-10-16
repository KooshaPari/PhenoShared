#!/usr/bin/env bash
# install-launchd.sh — Install the launchd plists for the 3 herdr-watch supervisors
#
# Same pattern as agent-comms/bin/install-launchd.sh.
# - Copies the 3 plists from $REPO_DIR/launchd/ to ~/Library/LaunchAgents/
# - Each plist uses the same KeepAlive { SuccessfulExit: false } + ThrottleInterval 30
#   pattern proven in com.kooshapari.agentcom-inbox.plist.
# - Each plist calls a separate per-group supervisor (one for exec, one for
#   staffswe, one for engineers). Per-group lock prevents a second instance.
#
# Usage:
#   ./install-launchd.sh install    # install + load (supervisors start)
#   ./install-launchd.sh uninstall  # unload + remove
#   ./install-launchd.sh status     # show launchd state per group
#   ./install-launchd.sh dry-run    # show what install would do

set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LAUNCHD_SRC_DIR="${REPO_DIR}/launchd"
LAUNCHD_DST_DIR="${HOME}/Library/LaunchAgents"

LABELS=(
  "dev.herdr-watch.exec"
  "dev.herdr-watch.staffswe"
  "dev.herdr-watch.engineers"
)

ensure_dirs() {
  mkdir -p "$HOME/.config/herdr-watch/groups"
  mkdir -p "$HOME/.config/herdr-watch/state"
  mkdir -p "$HOME/.config/herdr-watch/locks"
  mkdir -p "$HOME/.config/herdr-watch/logs"
}

copy_groups() {
  cp "$REPO_DIR/etc/groups/"*.json "$HOME/.config/herdr-watch/groups/"
  echo "==> copied 3 group configs to ~/.config/herdr-watch/groups/"
}

action="${1:-status}"

case "$action" in
  install)
    ensure_dirs
    copy_groups
    for label in "${LABELS[@]}"; do
      src="$LAUNCHD_SRC_DIR/${label}.plist"
      dst="$LAUNCHD_DST_DIR/${label}.plist"
      if [ ! -f "$src" ]; then
        echo "ERROR: missing $src" >&2
        exit 1
      fi
      cp "$src" "$dst"
      chmod 644 "$dst"
      launchctl load -w "$dst" 2>&1 || true
      echo "==> installed $label"
    done
    echo
    echo "Verify with: launchctl list | grep herdr-watch"
    echo "Or:          herdr-watchctl status"
    ;;
  uninstall)
    for label in "${LABELS[@]}"; do
      dst="$LAUNCHD_DST_DIR/${label}.plist"
      if [ -f "$dst" ]; then
        launchctl unload "$dst" 2>&1 || true
        rm -f "$dst"
        echo "==> removed $label"
      else
        echo "==> $label not installed; skip"
      fi
    done
    ;;
  status)
    for label in "${LABELS[@]}"; do
      if launchctl list 2>/dev/null | grep -q "$label"; then
        echo "INSTALLED $label"
        launchctl list 2>/dev/null | grep "$label" | head -1
      else
        echo "NOT INSTALLED $label"
      fi
    done
    ;;
  dry-run)
    echo "Would copy:"
    for label in "${LABELS[@]}"; do
      src="$LAUNCHD_SRC_DIR/${label}.plist"
      dst="$LAUNCHD_DST_DIR/${label}.plist"
      echo "  $src -> $dst"
    done
    echo "Would copy 3 group configs to ~/.config/herdr-watch/groups/"
    echo "Would ensure ~/.config/herdr-watch/{groups,state,locks,logs} exist"
    echo
    echo "No destructive changes performed."
    ;;
  *)
    echo "usage: $0 [install|uninstall|status|dry-run]" >&2
    exit 64
    ;;
esac
