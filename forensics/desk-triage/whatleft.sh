#!/bin/bash
out=/root/whatleft.txt
: > "$out"
for p in /root /home /var /srv /usr /opt; do
  s=$(timeout 120 du -sx -m "$p" 2>/dev/null | cut -f1)
  echo "${s:-TIMEOUT} MB  $p" >> "$out"
done
for p in /root/builds /root/tracera-fw /root/.hermes /root/work /root/jcode /root/sc941-main; do
  [ -e "$p" ] || continue
  s=$(timeout 90 du -sx -m "$p" 2>/dev/null | cut -f1)
  echo "${s:-TIMEOUT} MB  $p" >> "$out"
done
for d in /home/kooshapari/*/; do
  s=$(timeout 45 du -sx -m "$d" 2>/dev/null | cut -f1)
  [ -n "$s" ] && [ "$s" -gt 300 ] && echo "$s MB  $d" >> "$out"
done
sort -rn "$out" -o "$out"
echo DONE >> "$out"
