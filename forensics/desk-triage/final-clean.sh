#!/bin/bash
L=/root/final-clean.log
: > "$L"
used() { df -BG / | tail -1 | awk '{print $3}' | tr -d 'G'; }
log() { echo "$(date +%H:%M:%S) $*" >> "$L"; }
log "START used=$(used)G"
for p in /home/kooshapari/omniroute-*-witness-* /home/kooshapari/herdr-pr8-validation-* /home/kooshapari/browser-qualification /home/kooshapari/cdpdiag /home/kooshapari/builds /home/kooshapari/bin /home/kooshapari/go /var/lib/containers/storage/volumes/omniroute-data-test; do
  for g in $p; do
    [ -e "$g" ] || continue
    log "  removing $g"
    rm -rf "$g" 2>>"$L"
  done
done
log "FINAL used=$(used)G"
echo DONE >> "$L"
