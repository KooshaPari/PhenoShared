#!/bin/bash
out=/root/vols.txt
: > "$out"
cd /var/lib/containers/storage/volumes || exit 1
for v in *; do
  [ -d "$v/_data" ] || continue
  s=$(timeout 90 du -sx -m "$v/_data" 2>/dev/null | cut -f1)
  echo "${s:-TIMEOUT} MB  $v" >> "$out"
done
sort -rn "$out" -o "$out"
echo DONE >> "$out"
