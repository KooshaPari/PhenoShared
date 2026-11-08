#!/bin/bash
# Gap-fill: per-subdir parallel du for the big trees. Read-only.
O=/Users/kooshapari/Exports/analysis/disk-inventory-20261102
H=/Users/kooshapari
exec >> "$O/gap.log" 2>&1

echo "GAP START $(date -u +%FT%TZ)"

meas () { # $1 = dir, $2 = outfile
  d="$1"; out="$2"
  [ -d "$d" ] || { echo "MISSING $d"; return; }
  ls -1A "$d" 2>/dev/null | while IFS= read -r e; do printf '%s/%s\n' "$d" "$e"; done > "$out.paths"
  xargs -P 8 -I{} bash -c 's=$(du -sxm "{}" 2>/dev/null | awk "{print \$1}"); printf "%s\t%s\n" "${s:-ERR}" "{}"' < "$out.paths" 2>/dev/null | sort -rn > "$out"
  rm -f "$out.paths"
  echo "MEASURED $d -> $(wc -l < "$out") entries"
}

echo "PHASE 1 jcode d1"
meas "$H/.jcode" "$O/jcode-d1-par.tsv"

echo "PHASE 2 jcode d2 for big subdirs"
: > "$O/jcode-d2-par.tsv"
head -8 "$O/jcode-d1-par.tsv" | awk -F'\t' '{print $2}' | while IFS= read -r sub; do
  [ -d "$sub" ] || continue
  ls -1A "$sub" 2>/dev/null | while IFS= read -r e; do printf '%s/%s\n' "$sub" "$e"; done
done > "$O/jcode-d2.paths"
xargs -P 8 -I{} bash -c 's=$(du -sxm "{}" 2>/dev/null | awk "{print \$1}"); printf "%s\t%s\n" "${s:-ERR}" "{}"' < "$O/jcode-d2.paths" 2>/dev/null | sort -rn > "$O/jcode-d2-par.tsv"
echo "PHASE 2 done $(wc -l < "$O/jcode-d2-par.tsv")"

echo "PHASE 3 trash"
meas "$H/.Trash" "$O/trash-d1.tsv"

echo "PHASE 4 Library"
meas "$H/Library" "$O/library-d1.tsv"

echo "PHASE 5 CodeProjects total"
du -sxm "$H/CodeProjects" 2>/dev/null > "$O/codeprojects-total.tsv"
cat "$O/codeprojects-total.tsv"

echo "PHASE 6 CodeProjects d1"
meas "$H/CodeProjects" "$O/codeprojects-d1.tsv"

echo "PHASE 7 Applications + Documents + Pictures top"
meas "$H/Applications" "$O/applications-d1.tsv"
meas "$H/Documents" "$O/documents-d1.tsv"

echo "GAP ALL DONE $(date -u +%FT%TZ)"
