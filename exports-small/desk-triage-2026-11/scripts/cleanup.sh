#!/bin/bash
L=/root/cleanup.log
: > "$L"
df -h / | tail -1 | sed 's/^/BEFORE  /' >> "$L"
echo "== podman prune (dangling only) ==" >> "$L"
timeout 900 podman system prune -f >> "$L" 2>&1
df -h / | tail -1 | sed 's/^/AFTER-PODMAN  /' >> "$L"
echo "== removing /root/cov (coverage artifacts) ==" >> "$L"
rm -rf /root/cov >> "$L" 2>&1
df -h / | tail -1 | sed 's/^/AFTER-COV  /' >> "$L"
echo "== /var/tmp entries older than 7d ==" >> "$L"
find /var/tmp -mindepth 1 -maxdepth 1 -mtime +7 -exec rm -rf {} + >> "$L" 2>&1
df -h / | tail -1 | sed 's/^/AFTER-TMP  /' >> "$L"
echo DONE >> "$L"
