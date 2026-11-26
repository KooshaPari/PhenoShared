#!/usr/bin/env bash
# Push the current build to the Mac and run the installer there. Run this from the workstation.
#
#   ./scripts/sync-mac.sh [ssh-host] [installer-args...]   # default host: kooshas-laptop-ts
#
# Maintenance model: this repository is the single source of truth. Edit, `scripts/dist.sh`,
# then `scripts/sync-mac.sh` - the Mac always runs the same binary version as the workstation.
#
# Verification: the script compares the sha256 of the installed Mac binary against the sha256
# of the locally built artifact and exits non-zero on mismatch. A sync that cannot prove the
# Mac is running this build is a failed sync, not a successful one. Set SKIP_BUILD=1 to reuse
# dist/ocgo-darwin-arm64 without rebuilding.
set -euo pipefail

HOST="${1:-kooshas-laptop-ts}"
if [ $# -gt 0 ]; then shift; fi
INSTALLER_ARGS=("$@")
cd "$(dirname "$0")/.."

ARTIFACT=dist/ocgo-darwin-arm64

if [ "${SKIP_BUILD:-0}" != "1" ]; then
  echo "sync: building $ARTIFACT"
  ./scripts/dist.sh >/dev/null
elif [ ! -f "$ARTIFACT" ]; then
  echo "sync: SKIP_BUILD=1 but $ARTIFACT is missing; run scripts/dist.sh" >&2
  exit 1
fi

if [ ! -f "$ARTIFACT" ]; then
  echo "sync: build produced no $ARTIFACT" >&2
  exit 1
fi

sha256_of() {
  # macOS has shasum, Linux/WSL has sha256sum. Read one file, print the bare digest.
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | awk '{print $1}'
  else
    shasum -a 256 "$1" | awk '{print $1}'
  fi
}

LOCAL_SHA=$(sha256_of "$ARTIFACT")
echo "sync: local $ARTIFACT sha256 $LOCAL_SHA"

echo "sync: $HOST -> ~/ocgo-install"
ssh "$HOST" 'mkdir -p ~/ocgo-install'
scp -q "$ARTIFACT" "$HOST":~/ocgo-install/ocgo-darwin-arm64
scp -q scripts/install-mac.sh "$HOST":~/ocgo-install/install-mac.sh

REMOTE_STAGED_SHA=$(ssh "$HOST" 'sh -c "command -v sha256sum >/dev/null 2>&1 && sha256sum ~/ocgo-install/ocgo-darwin-arm64 || shasum -a 256 ~/ocgo-install/ocgo-darwin-arm64"' | awk '{print $1}')
if [ "$REMOTE_STAGED_SHA" != "$LOCAL_SHA" ]; then
  echo "sync: FAILED - staged file on $HOST has sha256 $REMOTE_STAGED_SHA, expected $LOCAL_SHA" >&2
  echo "sync: the transfer was corrupted or truncated; nothing was installed" >&2
  exit 1
fi
echo "sync: transfer verified, $HOST staged file matches"

QUOTED_ARGS=""
if [ "${#INSTALLER_ARGS[@]}" -gt 0 ]; then
  QUOTED_ARGS=$(printf ' %q' "${INSTALLER_ARGS[@]}")
fi
ssh "$HOST" "chmod +x ~/ocgo-install/install-mac.sh && ~/ocgo-install/install-mac.sh${QUOTED_ARGS} ~/ocgo-install/ocgo-darwin-arm64"

DEPLOYED_SHA=$(ssh "$HOST" 'sh -c "command -v sha256sum >/dev/null 2>&1 && sha256sum ~/.local/bin/ocgo || shasum -a 256 ~/.local/bin/ocgo"' | awk '{print $1}')
if [ "$DEPLOYED_SHA" != "$LOCAL_SHA" ]; then
  echo "sync: FAILED - deployed ~/.local/bin/ocgo on $HOST has sha256 $DEPLOYED_SHA, expected $LOCAL_SHA" >&2
  echo "sync: the Mac is NOT running this build; investigate before trusting its responses" >&2
  exit 1
fi
echo "sync: OK - $HOST ~/.local/bin/ocgo sha256 $DEPLOYED_SHA matches the local build"
