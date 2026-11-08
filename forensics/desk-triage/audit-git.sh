#!/bin/bash
for p in /home/kooshapari/khostty-gtk-verify /home/kooshapari/khostty-baseline /home/kcode-run/kcode-check; do
  [ -d "$p/.git" ] || continue
  echo "=== $p ==="
  echo -n "branch: "; git -C "$p" rev-parse --abbrev-ref HEAD 2>/dev/null
  n=$(git -C "$p" status --porcelain 2>/dev/null | wc -l)
  m=$(git -C "$p" status --porcelain 2>/dev/null | grep -cE '^( M|M |MM|A |D |R )')
  echo "dirty_total=$n modified_tracked=$m"
  echo -n "upstream: "; git -C "$p" rev-parse --abbrev-ref --symbolic-full-name '@{u}' 2>/dev/null || echo none
  echo -n "unpushed: "; git -C "$p" rev-list --count '@{u}..HEAD' 2>/dev/null || echo unknown
  git -C "$p" status --porcelain 2>/dev/null | grep -E '^( M|M |MM|A |D |R )' | head -5
done
