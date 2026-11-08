#!/bin/bash
L=/root/root-clean.log
: > "$L"
used() { df -BG / | tail -1 | awk '{print $3}' | tr -d 'G'; }
log() { echo "$(date +%H:%M:%S) $*" >> "$L"; }
systemctl stop wl 2>/dev/null
log "START used=$(used)G"
for p in /root/builds /root/tracera-fw /root/work /root/.hermes /root/sc941-main /root/sharecli-baseline-linux /root/jcode /root/PhenoBot /root/hstest /root/jck; do
  [ -e "$p" ] || { log "  absent $p"; continue; }
  log "  removing $p"
  rm -rf "$p" 2>>"$L"
  log "  -> used=$(used)G"
done
log "FINAL used=$(used)G"
echo DONE >> "$L"
