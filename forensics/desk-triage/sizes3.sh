#!/bin/bash
out=/root/sizes3.txt
: > "$out"
for p in /var/lib/containers/storage/overlay /var/lib/containers/storage/overlay-images /var/lib/containers/storage/overlay-layers /var/lib/containers/storage/overlay-containers /var/lib/containers/storage/volumes /var/lib/containers/storage/libpod /var/lib/containers/cache /home/kcode-run /home/kcode-run2 /home/ghrunner /srv/omni-test /root/builds /var/log /var/cache; do
  [ -e "$p" ] || { echo "MISSING  $p" >> "$out"; continue; }
  s=$(timeout 240 du -sx -m "$p" 2>/dev/null | cut -f1)
  echo "${s:-TIMEOUT} MB  $p" >> "$out"
done
echo "--- hidden dirs in /home/kooshapari ---" >> "$out"
for d in /home/kooshapari/.*; do
  case "$d" in */.|*/..) continue;; esac
  [ -d "$d" ] || continue
  s=$(timeout 120 du -sx -m "$d" 2>/dev/null | cut -f1)
  [ "${s:-0}" -gt 200 ] && echo "${s} MB  $d" >> "$out"
done
echo DONE >> "$out"
