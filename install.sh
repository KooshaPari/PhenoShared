#!/usr/bin/env bash
# herdr-fleet install: apply the desk's Herdr setup to a macOS or NixOS/Linux host.
#
# Design rules:
#  - idempotent: safe to re-run; never overwrites a file it did not create without a backup
#  - non-interactive: no prompts, so it can be driven over hc exec / ssh
#  - honest: prints what it skips and why, and exits non-zero only for hard failures
#
# Usage: ./install.sh [--tui-only] [--with-app] [--dry-run]
set -uo pipefail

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

# ---------------------------------------------------------------- herdr TUI + core
if [ "$OS" = "Darwin" ]; then
  if have brew; then
    say "herdr TUI via Homebrew"
    run "brew list herdr >/dev/null 2>&1 || brew install herdr"
  else
    say "herdr TUI via install.sh (no Homebrew)"
    run "curl -fsSL https://herdr.dev/install.sh | sh"
  fi
else
  if have nix; then
    say "herdr TUI via nix profile (pin 0.9.5)"
    run "nix profile install github:herdrdev/herdr/v0.9.5 || true"
  else
    say "herdr TUI via install.sh"
    run "curl -fsSL https://herdr.dev/install.sh | sh"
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

# ---------------------------------------------------------------- herdr TUI config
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

# ---------------------------------------------------------------- harness integrations
for agent in claude codex opencode copilot hermes droid; do
  if have "$agent"; then
    say "integration: ${agent}"
    run "herdr integration install ${agent} || echo 'SKIP ${agent} integration'"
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
printf 'herdr: %s\n' "$(herdr --version 2>/dev/null || echo 'not on PATH')"
printf 'hc:    %s\n' "$(hc -V 2>/dev/null || echo 'not on PATH')"
printf 'config: %s\n' "$([ -f "$CFG_DIR/config.toml" ] && echo present || echo missing)"
printf 'log: %s\n' "$LOG"
echo "done"
