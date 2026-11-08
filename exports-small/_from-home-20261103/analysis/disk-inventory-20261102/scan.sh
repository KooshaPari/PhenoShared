#!/bin/bash
# Read-only disk inventory. No deletions, no moves.
OUT=/Users/kooshapari/Exports/analysis/disk-inventory-20261102
H=/Users/kooshapari
mkdir -p "$OUT"

echo "START $(date -u +%FT%TZ)" > "$OUT/progress.log"
df -h / /System/Volumes/Data > "$OUT/df.txt" 2>&1

# ---------- LANE A: home depth-1 ----------
ls -1A "$H" 2>/dev/null | while IFS= read -r e; do printf '%s\n' "$H/$e"; done > "$OUT/entries.txt"
echo "A entries=$(wc -l < "$OUT/entries.txt") $(date -u +%FT%TZ)" >> "$OUT/progress.log"

xargs -P 6 -I{} bash -c '
  p="{}"
  s=$(du -sxm "$p" 2>/dev/null | awk "{print \$1}")
  printf "%s\t%s\n" "${s:-ERR}" "$p"
' < "$OUT/entries.txt" >> "$OUT/laneA.tsv" 2>/dev/null
echo "A done $(date -u +%FT%TZ)" >> "$OUT/progress.log"

# ---------- LANE B: ~/.jcode ----------
du -sxm "$H/.jcode" 2>/dev/null > "$OUT/jcode-total.tsv"
du -x -d 1 -m "$H/.jcode" 2>/dev/null | sort -rn > "$OUT/jcode-d1.tsv"
echo "B depth1 done $(date -u +%FT%TZ)" >> "$OUT/progress.log"
du -x -d 2 -m "$H/.jcode" 2>/dev/null | sort -rn > "$OUT/jcode-d2.tsv"
echo "B depth2 done $(date -u +%FT%TZ)" >> "$OUT/progress.log"
if [ -d "$H/.jcode/scratch" ]; then
  du -x -d 3 -m "$H/.jcode/scratch" 2>/dev/null | sort -rn > "$OUT/jcode-scratch-d3.tsv"
  echo "B scratch done $(date -u +%FT%TZ)" >> "$OUT/progress.log"
fi

# ---------- LANE C: other harness state dirs ----------
: > "$OUT/harness-dirs.tsv"
for d in .kcode .helioslite .forge .codex .hermes .claude .cursor .gemini .opencode .kiro .chirp .paperclip .ollama .cache .npm .cargo .rustup .bun .deno .gradle .m2 .nuget .docker .orbstack Library/Caches; do
  p="$H/$d"
  [ -e "$p" ] || continue
  s=$(du -sxm "$p" 2>/dev/null | awk '{print $1}')
  printf "%s\t%s\n" "${s:-ERR}" "$p" >> "$OUT/harness-dirs.tsv"
done
sort -rn "$OUT/harness-dirs.tsv" -o "$OUT/harness-dirs.tsv"
echo "C done $(date -u +%FT%TZ)" >> "$OUT/progress.log"

# depth-2 for the harness dirs that exist
for d in .kcode .codex .claude .hermes .kiro; do
  [ -d "$H/$d" ] || continue
  du -x -d 2 -m "$H/$d" 2>/dev/null | sort -rn > "$OUT/d2$d.tsv"
done
echo "C depth2 done $(date -u +%FT%TZ)" >> "$OUT/progress.log"

# ---------- LANE D: reclaimable-class scanner (bounded, repo-scoped) ----------
# Bounded to CodeProjects only. Counts by category, no deletion.
if [ -d "$H/CodeProjects" ]; then
  find "$H/CodeProjects" -maxdepth 6 \
    \( -name node_modules -o -name target -o -name .venv -o -name venv \
       -o -name __pycache__ -o -name .pytest_cache -o -name .mypy_cache \
       -o -name .ruff_cache -o -name .next -o -name dist -o -name build \
       -o -name .turbo -o -name .gradle \) -prune -type d 2>/dev/null \
    | wc -l > "$OUT/reclaim-dir-count.txt"
fi
echo "D done $(date -u +%FT%TZ)" >> "$OUT/progress.log"

# Downloads / stray installers
du -sxm "$H/Downloads" 2>/dev/null > "$OUT/downloads.tsv"
echo "ALL DONE $(date -u +%FT%TZ)" >> "$OUT/progress.log"
