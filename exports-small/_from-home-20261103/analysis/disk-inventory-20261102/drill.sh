#!/bin/bash
# Read-only: scratch + trash + library + codeprojects drill-down.
O=/Users/kooshapari/Exports/analysis/disk-inventory-20261102
H=/Users/kooshapari
exec >> "$O/drill.log" 2>&1
echo "DRILL START $(date -u +%FT%TZ)"

echo "--- scratch depth1"
du -sxm "$H/.jcode/scratch"/*/ 2>/dev/null | sort -rn > "$O/scratch-d1.tsv"
echo "scratch d1 done $(wc -l < "$O/scratch-d1.tsv")"

echo "--- scratch depth1 (all entries incl files)"
du -sxm "$H/.jcode/scratch"/* 2>/dev/null | sort -rn > "$O/scratch-d1-all.tsv"

echo "--- scratch non-dir files"
find "$H/.jcode/scratch" -maxdepth 1 -type f -print0 2>/dev/null | xargs -0 du -sxm 2>/dev/null | sort -rn | head -20 > "$O/scratch-files.tsv"

echo "--- sessions: count + size + age"
find "$H/.jcode/sessions" -maxdepth 1 -type f 2>/dev/null | wc -l > "$O/sessions-count.txt"
find "$H/.jcode/sessions" -maxdepth 1 -type f -mtime +7 2>/dev/null | wc -l >> "$O/sessions-count.txt"
find "$H/.jcode/sessions" -maxdepth 1 -type f -mtime +30 2>/dev/null | wc -l >> "$O/sessions-count.txt"
echo "sessions done $(date -u +%FT%TZ)"

echo "--- logs age buckets (MB)"
for n in 1 7 30 90; do
  s=$(find "$H/.jcode/logs" -maxdepth 2 -type f -mtime +$n -print0 2>/dev/null | xargs -0 du -skm 2>/dev/null | awk '{s+=$1} END {print s+0}')
  echo "older_than_${n}d_MB $s"
done > "$O/logs-age.tsv"
cat "$O/logs-age.tsv"

echo "--- trash depth1"
du -sxm "$H/.Trash"/* 2>/dev/null | sort -rn | head -25 > "$O/trash-d1.tsv"
echo "trash done $(date -u +%FT%TZ)"

echo "--- library depth1"
du -sxm "$H/Library"/*/ 2>/dev/null | sort -rn | head -25 > "$O/library-d1.tsv"
echo "library done $(date -u +%FT%TZ)"

echo "--- codeprojects total + depth1"
du -sxm "$H/CodeProjects" 2>/dev/null > "$O/codeprojects-total.tsv"
cat "$O/codeprojects-total.tsv"
du -sxm "$H/CodeProjects"/*/ 2>/dev/null | sort -rn | head -25 > "$O/codeprojects-d1.tsv"
echo "codeprojects done $(date -u +%FT%TZ)"

echo "DRILL ALL DONE $(date -u +%FT%TZ)"
