#!/bin/bash
out=/root/final-audit.txt
: > "$out"
df -h / | tail -1 | sed 's/^/DF_BEFORE /' >> "$out"
for h in /home/kcode-run /home/kcode-run2 /home/ghrunner /home/tracera-run; do
  echo "===== $h =====" >> "$out"
  s=$(timeout 90 du -sx -m "$h" 2>/dev/null | cut -f1); echo "size_MB=${s:-TIMEOUT}" >> "$out"
  find "$h" -maxdepth 6 -type d -name .git 2>/dev/null | while read -r g; do
    r=$(dirname "$g")
    d=$(timeout 20 git -C "$r" status --porcelain 2>/dev/null | grep -cE '^( M|M |MM|A |D |R )')
    t=$(timeout 20 git -C "$r" status --porcelain 2>/dev/null | wc -l)
    b=$(timeout 20 git -C "$r" rev-parse --abbrev-ref HEAD 2>/dev/null)
    u=$(timeout 20 git -C "$r" rev-list --count '@{u}..HEAD' 2>/dev/null || echo n/a)
    echo "  $r | branch=$b | dirty_tracked=$d | total=$t | unpushed=$u" >> "$out"
  done
done
echo DONE >> "$out"
