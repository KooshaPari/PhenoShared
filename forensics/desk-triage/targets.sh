#!/bin/bash
out=/root/targets.txt
: > "$out"
find /home /root -maxdepth 4 -type d \( -name target -o -name 'cargo-target*' -o -name node_modules \) -prune 2>/dev/null | while read -r d; do
  s=$(timeout 60 du -sx -m "$d" 2>/dev/null | cut -f1)
  [ -n "$s" ] && echo "$s MB  $d" >> "$out"
done
sort -rn "$out" -o "$out"
echo DONE >> "$out"
