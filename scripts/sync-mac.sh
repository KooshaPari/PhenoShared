#!/usr/bin/env bash
# Push the current build to the Mac and run the installer there. Run this from the workstation.
#
#   ./scripts/sync-mac.sh [ssh-host]      # default host: kooshas-laptop-ts
#
# Maintenance model: this repository is the single source of truth. Edit, `scripts/dist.sh`,
# then `scripts/sync-mac.sh` — the Mac always runs the same binary version as the workstation.
set -euo pipefail

HOST="${1:-kooshas-laptop-ts}"
cd "$(dirname "$0")/.."

if [ ! -f dist/ocgo-darwin-arm64 ]; then
  echo "sync: building first"
  ./scripts/dist.sh
fi

echo "sync: $HOST -> ~/ocgo-install"
ssh "$HOST" 'mkdir -p ~/ocgo-install'
scp -q dist/ocgo-darwin-arm64 "$HOST":~/ocgo-install/ocgo-darwin-arm64
scp -q scripts/install-mac.sh "$HOST":~/ocgo-install/install-mac.sh
ssh "$HOST" 'chmod +x ~/ocgo-install/install-mac.sh && ~/ocgo-install/install-mac.sh ~/ocgo-install/ocgo-darwin-arm64'
