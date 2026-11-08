#!/bin/bash
echo "=== git repos under /home (depth 4) ==="
find /home -maxdepth 4 -type d -name .git 2>/dev/null | head -25
echo
echo "=== top-level sizes of big homes ==="
for d in /home/kooshapari /home/kcode-run /home/kcode-run2 /home/ghrunner /home/tracera-run; do
  [ -d "$d" ] && echo "$d $(du -sx -m "$d" 2>/dev/null | cut -f1) MB"
done
