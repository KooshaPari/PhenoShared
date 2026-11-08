#!/bin/bash
out=/root/mamba.txt
: > "$out"
for p in /home/kooshapari/mambaforge /home/kooshapari/.cache /home/kooshapari/.local /home/kooshapari/.cargo /home/kooshapari/.rustup /home/kooshapari/.nv /home/kooshapari/models /home/ghrunner/_work /home/tracera-run; do
  [ -e "$p" ] || { echo "MISSING $p" >> "$out"; continue; }
  s=$(timeout 300 du -sx -m "$p" 2>/dev/null | cut -f1)
  echo "${s:-TIMEOUT} MB  $p" >> "$out"
done
echo DONE >> "$out"
