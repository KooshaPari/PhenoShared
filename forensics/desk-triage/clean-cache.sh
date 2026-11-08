#!/bin/bash
L=/root/clean-cache.log
: > "$L"
df -h / | tail -1 | sed 's/^/BEFORE /' >> "$L"
C=/home/kooshapari/.cache
if [ -d "$C" ]; then
  echo "clearing $C" >> "$L"
  # keep the directory itself, drop contents
  find "$C" -mindepth 1 -maxdepth 1 -exec rm -rf {} + 2>>"$L"
else
  echo "no .cache" >> "$L"
fi
df -h / | tail -1 | sed 's/^/AFTER  /' >> "$L"
echo DONE >> "$L"
