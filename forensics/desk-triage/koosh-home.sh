#!/bin/bash
out=/root/koosh-home.txt
: > "$out"
cd /home/kooshapari || exit 1
for v in * .[!.]*; do
  [ -e "$v" ] || continue
  s=$(timeout 60 du -sx -m "$v" 2>/dev/null | cut -f1)
  [ -n "$s" ] && echo "$s MB  $v" >> "$out"
done
sort -rn "$out" -o "$out"
echo DONE >> "$out"
