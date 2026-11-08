#!/bin/bash
out=/root/audit-homes.txt
: > "$out"
for h in /home/kcode-run /home/kcode-run2 /home/ghrunner /home/tracera-run /home/sharecli-run /home/phenoreg-run; do
  [ -d "$h" ] || continue
  echo "=== $h ===" >> "$out"
  n=$(find "$h" -maxdepth 3 -type d -name .git 2>/dev/null | wc -l)
  echo "git_repos_depth3=$n" >> "$out"
  find "$h" -maxdepth 3 -type d -name .git 2>/dev/null | while read -r g; do
    r=$(dirname "$g")
    d=$(timeout 25 git -C "$r" status --porcelain 2>/dev/null | grep -cE '^( M|M |MM|A |D |R )')
    t=$(timeout 25 git -C "$r" status --porcelain 2>/dev/null | wc -l)
    echo "  $r dirty_tracked=$d total=$t" >> "$out"
  done
  s=$(timeout 60 du -sx -m "$h" 2>/dev/null | cut -f1)
  echo "size_MB=${s:-TIMEOUT}" >> "$out"
done
echo DONE >> "$out"
