#!/usr/bin/env bash
# herdr-fleet install: apply the desk's Herdr setup to a macOS or NixOS/Linux host.
#
# ---------------------------------------------------------------------------
# RETIRED (2026-11-26T07:26:46Z). Legacy Herdr (the `herdr` TUI, versioned 0.9.x)
# was retired by operator directive: "kill all legacy herdr or dupl hc" /
# "uninstall legacy herdr from all devices". Do not reinstall, restart,
# re-register, or fall back to it on any device.
#
# HC (`herdr-core` / `herdr-app`, `hc` CLI, versioned 0.1.x) is the only live
# herdr runtime. This script is kept only as a historical record and as the
# HC-install path; every legacy-TUI action is refused unless ALLOW_LEGACY_HERDR=1
# is set explicitly for a documented forensics purpose.
#
# Record of the retirement: hosts/desk/legacy-migration-input/ on branch
# chore/legacy-preservation-20261126 (OPERATOR-DIRECTIVE-legacy-herdr-retired.md,
# RETIREMENT-REPORT-20261128.md).
# ---------------------------------------------------------------------------
# Design rules:
#  - idempotent: safe to re-run; never overwrites a file it did not create without a backup
#  - non-interactive: no prompts, so it can be driven over hc exec / ssh
#  - honest: prints what it skips and why, and exits non-zero only for hard failures
#
# Usage: ./install.sh [--tui-only] [--with-app] [--dry-run]
set -uo pipefail

# Every path this script writes is under $HOME, and `set -u` would otherwise abort
# at the first expansion with the opaque message "HOME: unbound variable".
if [ -z "${HOME:-}" ]; then
  printf 'ERROR: HOME is unset; this installer writes only under $HOME and cannot continue.\n' >&2
  exit 2
fi

# Refuse legacy-TUI installation unless explicitly overridden.
ALLOW_LEGACY_HERDR="${ALLOW_LEGACY_HERDR:-0}"
LEGACY_REFUSALS=0
legacy_refused() {
  LEGACY_REFUSALS=$((LEGACY_REFUSALS + 1))
  printf '\nREFUSED: %s\n' "$*"
  printf 'Legacy Herdr was retired by operator directive 2026-11-26. HC is the live runtime.\n' >&2
  printf 'Set ALLOW_LEGACY_HERDR=1 only for a documented forensics purpose.\n' >&2
}
legacy_action() {
  if [ "$ALLOW_LEGACY_HERDR" = "1" ]; then
    run "$@"
  else
    legacy_refused "$*"
  fi
}


LOG="${HOME}/herdr-fleet-install.log"
exec > >(tee -a "$LOG") 2>&1
DRY=0
WITH_APP=0
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY=1 ;;
    --with-app) WITH_APP=1 ;;
    --tui-only) WITH_APP=0 ;;
  esac
done

say()  { printf '\n== %s\n' "$*"; }
run()  {
  if [ "$DRY" -eq 1 ]; then printf '[dry] %s\n' "$*"; else printf '+ %s\n' "$*"; eval "$@"; fi
}
have() { command -v "$1" >/dev/null 2>&1; }

OS="$(uname -s)"
ARCH="$(uname -m)"
say "host: ${OS}/${ARCH}  dry-run=${DRY}  log=${LOG}"

# ---------------------------------------------------------------- herdr TUI (RETIRED)
# Legacy Herdr TUI is retired. These actions are refused by default.
if [ "$OS" = "Darwin" ]; then
  if have brew; then
    say "herdr TUI via Homebrew (RETIRED - refused unless ALLOW_LEGACY_HERDR=1)"
    legacy_action "brew list herdr >/dev/null 2>&1 || brew install herdr"
  else
    say "herdr TUI via install.sh (RETIRED - refused unless ALLOW_LEGACY_HERDR=1)"
    legacy_action "curl -fsSL https://herdr.dev/install.sh | sh"
  fi
else
  if have nix; then
    say "herdr TUI via nix profile (RETIRED - refused unless ALLOW_LEGACY_HERDR=1)"
    legacy_action "nix profile install github:herdrdev/herdr/v0.9.5 || true"
  else
    say "herdr TUI via install.sh (RETIRED - refused unless ALLOW_LEGACY_HERDR=1)"
    legacy_action "curl -fsSL https://herdr.dev/install.sh | sh"
  fi
  if have loginctl; then
    say "enable user linger so hc machines survive logout"
    run "sudo -n loginctl enable-linger \"$USER\" || echo 'SKIP linger (needs sudo)'"
  fi
fi

say "herdr-core (hc)"
if have hc; then
  echo "already present: $(hc -V 2>/dev/null || true)"
else
  run "curl -fsSL https://releases.herdr.dev/core/install.sh | sh"
fi

# ---------------------------------------------------------------- HC config (LIVE)
# The legacy herdr TUI config directory (~/.config/herdr) is written only under the
# same explicit override, because it belongs to the retired product. HC keeps its own
# state under ~/.local/state/herdr-core and does not use this directory.
if [ "$ALLOW_LEGACY_HERDR" != "1" ]; then
  say "SKIP legacy herdr TUI config (retired; set ALLOW_LEGACY_HERDR=1 to write it)"
else
  CFG_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/herdr"
  run "mkdir -p '$CFG_DIR'"
  if [ -f "$CFG_DIR/config.toml" ]; then
    say "config.toml exists: backing up and keeping user keys"
    run "cp '$CFG_DIR/config.toml' '$CFG_DIR/config.toml.bak-fleet-$(date +%Y%m%d-%H%M%S)'"
  fi
  if [ -f "$(dirname "$0")/share/config.toml" ]; then
    say "writing fleet config.toml"
    run "cp '$(dirname "$0")/share/config.toml' '$CFG_DIR/config.toml'"
  fi
fi

# ---------------------------------------------------------------- harness integrations (RETIRED)
for agent in claude codex opencode copilot hermes droid; do
  if have "$agent"; then
    say "integration: ${agent} (legacy herdr TUI - refused unless ALLOW_LEGACY_HERDR=1)"
    legacy_action "herdr integration install ${agent} || echo 'SKIP ${agent} integration'"
  fi
done

# ---------------------------------------------------------------- jcode hook (display metadata only)
if [ -d "$HOME/.jcode" ]; then
  say "jcode metadata hook"
  run "mkdir -p '$HOME/.jcode/hooks'"
  if [ -f "$(dirname "$0")/share/herdr-jcode-meta.sh" ]; then
    run "cp '$(dirname "$0")/share/herdr-jcode-meta.sh' '$HOME/.jcode/hooks/herdr-jcode-meta.sh'"
    run "chmod +x '$HOME/.jcode/hooks/herdr-jcode-meta.sh'"
    say "add [hooks] entries manually if absent, see share/jcode-hooks.toml"
  fi
else
  say "SKIP jcode (no ~/.jcode on this host)"
fi

# ---------------------------------------------------------------- herdr app (mac only, optional)
if [ "$WITH_APP" -eq 1 ] && [ "$OS" = "Darwin" ]; then
  say "herdr app (GUI)"
  if [ -d "/Applications/Herdr.app" ] || [ -d "${HOME}/.config/herdr-app" ]; then
    say "app already installed: skipping the installer"
  else
    run "curl -fsSL https://releases.herdr.dev/app/install.sh | sh"
  fi
  APP="${HOME}/.config/herdr-app"
  run "mkdir -p '$APP/mods'"
  for m in herdr-agent-usage auto-tabs scopes-sidebar scopes-tabs pane-labels; do
    if [ -d "$(dirname "$0")/share/mods/$m" ]; then
      if [ -d "$APP/mods/$m" ] && [ "$m" != "herdr-agent-usage" ]; then
        say "mod $m already present: keeping the host copy"
      else
        if [ -d "$APP/mods/$m" ]; then
          run "cp -R '$APP/mods/$m' '$APP/mods/$m.bak-fleet-$(date +%Y%m%d-%H%M%S)'"
        fi
        run "cp -R '$(dirname "$0")/share/mods/$m' '$APP/mods/'"
      fi
    fi
  done
  if [ -f "$(dirname "$0")/share/layouts/scopes.json" ]; then
    run "mkdir -p '$APP/layouts'"
    if [ -f "$APP/layouts/scopes.json" ]; then
      say "existing scopes layout: backing up"
      run "cp '$APP/layouts/scopes.json' '$APP/layouts/scopes.json.bak-fleet-$(date +%Y%m%d-%H%M%S)'"
    fi
    run "cp '$(dirname "$0")/share/layouts/scopes.json' '$APP/layouts/'"
  fi
fi

# ---------------------------------------------------------------- verify
say "summary"
printf 'herdr: %s\n' "$(herdr --version 2>/dev/null || echo 'not on PATH (retired)')"
printf 'hc:    %s\n' "$(hc -V 2>/dev/null || echo 'not on PATH')"
printf 'legacy config: %s\n' "$([ -f "${XDG_CONFIG_HOME:-$HOME/.config}/herdr/config.toml" ] && echo present || echo 'absent (expected)')"
if [ "$LEGACY_REFUSALS" -gt 0 ]; then
  printf 'legacy actions refused: %s (retired; ALLOW_LEGACY_HERDR=1 to override)\n' "$LEGACY_REFUSALS"
else
  printf 'legacy actions refused: 0\n'
fi
printf 'log: %s\n' "$LOG"
echo "done"

# A run that refused every legacy action is a SUCCESS for the HC install and a
# no-op for legacy. Keep exit 0 so callers are not broken, but make the count
# impossible to miss in CI logs (the summary line above).
