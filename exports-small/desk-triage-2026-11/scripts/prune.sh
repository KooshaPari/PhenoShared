#!/bin/bash
L=/root/prune.log
: > "$L"
df -h / | tail -1 | sed 's/^/BEFORE   /' >> "$L"
echo "== podman system prune -a -f ==" >> "$L"
timeout 1500 podman system prune -a -f >> "$L" 2>&1
echo "podman_exit=$?" >> "$L"
df -h / | tail -1 | sed 's/^/AFTER    /' >> "$L"
echo "== docker system prune -a -f ==" >> "$L"
timeout 900 docker system prune -a -f >> "$L" 2>&1
echo "docker_exit=$?" >> "$L"
df -h / | tail -1 | sed 's/^/AFTERDKR /' >> "$L"
echo DONE >> "$L"
