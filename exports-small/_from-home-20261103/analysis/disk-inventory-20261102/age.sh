#!/bin/bash
# Read-only: age-bucket the scratch dirs and break down Library caches.
O=/Users/kooshapari/Exports/analysis/disk-inventory-20261102
H=/Users/kooshapari
exec >> "$O/age.log" 2>&1
echo "AGE START $(date -u +%FT%TZ)"
NOW=$(date +%s)

# bucket scratch by directory mtime
: > "$O/scratch-ages.tsv"
while IFS=$'\t' read -r sz p; do
  q="${p%/}"
  [ -e "$q" ] || continue
  m=$(stat -f %m "$q" 2>/dev/null) || continue
  printf '%s\t%s\t%s\n' "$sz" "$m" "$q"
done < "$O/scratch-d1-all.tsv" > "$O/scratch-ages-raw.tsv"

awk -F'\t' -v now="$NOW" '
{
  age = int((now - $2) / 86400)
  sz = $1
  tot += sz; cnt++
  if (age >= 1)  {d1 += sz; c1++}
  if (age >= 7)  {d7 += sz; c7++}
  if (age >= 14) {d14 += sz; c14++}
  if (age >= 30) {d30 += sz; c30++}
  if (age >= 60) {d60 += sz; c60++}
}
END {
  printf "bucket\tdirs\tMB\n"
  printf "total\t%d\t%d\n", cnt, tot
  printf ">=1d\t%d\t%d\n", c1, d1
  printf ">=7d\t%d\t%d\n", c7, d7
  printf ">=14d\t%d\t%d\n", c14, d14
  printf ">=30d\t%d\t%d\n", c30, d30
  printf ">=60d\t%d\t%d\n", c60, d60
}' "$O/scratch-ages-raw.tsv" > "$O/scratch-age-buckets.tsv"
cat "$O/scratch-age-buckets.tsv"

echo "--- Library/Caches depth1"
du -sxm "$H/Library/Caches"/*/ 2>/dev/null | sort -rn | head -20 > "$O/libcaches-d1.tsv"
cat "$O/libcaches-d1.tsv"

echo "--- Library/Application Support depth1"
du -sxm "$H/Library/Application Support"/*/ 2>/dev/null | sort -rn | head -20 > "$O/libappsupport-d1.tsv"
cat "$O/libappsupport-d1.tsv"

echo "--- Library/Developer depth1"
du -sxm "$H/Library/Developer"/*/ 2>/dev/null | sort -rn | head -10 > "$O/libdeveloper-d1.tsv"
cat "$O/libdeveloper-d1.tsv"

echo "AGE ALL DONE $(date -u +%FT%TZ)"
