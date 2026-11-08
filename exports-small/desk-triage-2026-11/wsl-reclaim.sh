#!/usr/bin/env bash
# Reclaim ~169 GB on D: by compacting the WSL vhdx via export/import.
#
# WHY THIS IS NEEDED: the vhdx is already SPARSE, so no in-place compaction works
# on this host. Verified failures: Optimize-VHD ("must not be sparse"),
# wsl --manage --set-sparse true (reports success, no-op), fstrim (returns nothing
# to the host). Guest deletions do NOT free D:. Export/import is the only path.
#
# MEASURED BASELINE (2026-11-07):
#   D: 48.8 GB free   E: 1.2 TB free   WSL guest used 578 GB of 1007 GB
#   Projected after:  D: ~218 GB free  (net gain ~169 GB)
#
# RISK: moves 578 GB across two DEGRADED HDDs (D: 257 reallocated/3 pending;
# E: 20,616 reallocated/360 pending). Duration: hours.
# Failure costs a REBUILD, not unique data: E: was verified to hold no unique
# source, and the only unpushed commit (Authvault 5c2f238) is preserved in
# preserved/Authvault-backup.bundle AND already on origin under
# rescue/e-drive-2026-10-29/stabilize/av-bench-import-fix.
#
# RUN FROM THE MAC. Usage:  bash wsl-reclaim.sh [--execute]
# Without --execute it only prints the plan (dry run).

set -uo pipefail
EXECUTE=0
[ "${1:-}" = "--execute" ] && EXECUTE=1

ssh -o ConnectTimeout=10 desk 'echo SSH_OK' >/dev/null || { echo "desk unreachable"; exit 1; }

echo "== preflight =="
ssh desk 'fsutil volume diskfree D:' | grep -E 'Total free'
ssh desk 'fsutil volume diskfree E:' | grep -E 'Total free'
ssh desk 'wsl -u root -e bash -lc "df -h / | tail -1"'

G=$(ssh desk 'wsl -u root -e bash -lc "df --output=used -BG / | tail -1"' | tr -d 'G \r')
echo "guest_used_GB=$G"

FREE_E=$(ssh desk 'powershell -NoProfile -Command "[math]::Round((Get-Volume -DriveLetter E).SizeRemaining/1GB,0)"' | tr -d '\r')
if [ "${FREE_E:-0}" -lt "${G:-578}" ]; then echo "ABORT: E: free ${FREE_E}GB < needed ${G}GB"; exit 1; fi

echo
echo "== planned steps =="
echo " 1. wsl --export FedoraLinux-44 E:\\wsl-export.tar            (~${G} GB)"
echo " 2. wsl --unregister FedoraLinux-44                          (frees 747 GB on D:)"
echo " 3. wsl --import FedoraLinux-44 D:\\WSL\\FedoraLinux-44-new E:\\wsl-export.tar"
echo " 4. verify boot + nproc==12, then delete E:\\wsl-export.tar"
echo
[ "$EXECUTE" -eq 0 ] && { echo "DRY RUN. Re-run with --execute to proceed."; exit 0; }

echo "== STOPPING WSL (note: WSL-Fedora-KeepAlive must be disabled or it respawns) =="
ssh desk 'powershell -NoProfile -Command "Disable-ScheduledTask -TaskName WSL-Fedora-KeepAlive -ErrorAction SilentlyContinue | Out-Null; wsl --terminate FedoraLinux-44; Start-Sleep 3; wsl --shutdown"' 
sleep 8

echo "== 1/4 export =="
ssh desk 'wsl --export FedoraLinux-44 E:\wsl-export.tar' || { echo "EXPORT FAILED - nothing changed, distro intact"; exit 1; }

echo "== 2/4 unregister (destructive: deletes old vhdx) =="
ssh desk 'wsl --unregister FedoraLinux-44' || { echo "UNREGISTER FAILED - export tar is still on E:"; exit 1; }

echo "== 3/4 import =="
ssh desk 'wsl --import FedoraLinux-44 D:\WSL\FedoraLinux-44-new E:\wsl-export.tar' || {
  echo "IMPORT FAILED - recover with: wsl --import FedoraLinux-44 D:\\WSL\\FedoraLinux-44-active E:\\wsl-export.tar"; exit 1; }

echo "== 4/4 verify =="
ssh desk 'wsl -d FedoraLinux-44 -u root --exec /bin/true'
sleep 4
ssh desk 'wsl -u root -e bash -lc "nproc; df -h / | tail -1"'
ssh desk 'fsutil volume diskfree D:' | grep -E 'Total free'

echo "== re-enable keepalive =="
ssh desk 'powershell -NoProfile -Command "Enable-ScheduledTask -TaskName WSL-Fedora-KeepAlive -ErrorAction SilentlyContinue | Out-Null"'

echo "== cleanup (manual, after you confirm the new distro is healthy) =="
echo "  ssh desk 'del E:\\wsl-export.tar'"
