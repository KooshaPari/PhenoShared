#!/bin/bash
# LANE A: read-only top-level size measurement of $HOME.
# Per-entry du (incremental append = checkpointing). Never writes/deletes anything.
set -u
OUT=/Users/kooshapari/Exports/analysis/disk-inventory-2026-11-02
DOUT=$OUT/A-raw-dot-KB.txt
NOUT=$OUT/A-raw-nondot-KB.txt
HOME_DIR=/Users/kooshapari

cd "$HOME_DIR" || exit 1
: > "$DOUT"
: > "$NOUT"

n=0
total=0
for e in .[!.]*; do total=$((total+1)); done
for e in [!.]*; do total=$((total+1)); done
echo "JCODE_PROGRESS {\"current\":0,\"total\":$total,\"message\":\"starting\"}"

for e in .[!.]*; do
  case "$e" in
    "Google Drive") printf '%s\tNOT_MEASURED\t%s\n' 0 "$e" >> "$DOUT";;
    *)
      kb=$(du -skx "$e" 2>/dev/null | awk 'NR==1{print $1}')
      if [ -z "${kb:-}" ]; then kb=0; flag="UNREADABLE"; else flag="OK"; fi
      printf '%s\t%s\t%s\n' "$kb" "$flag" "$e" >> "$DOUT"
      ;;
  esac
  n=$((n+1))
  if [ $((n % 10)) -eq 0 ]; then echo "JCODE_PROGRESS {\"current\":$n,\"total\":$total,\"message\":\"dot entries\"}"; fi
done

for e in [!.]*; do
  case "$e" in
    "Google Drive") printf '%s\tNOT_MEASURED\t%s\n' 0 "$e" >> "$NOUT";;
    *)
      kb=$(du -skx "$e" 2>/dev/null | awk 'NR==1{print $1}')
      if [ -z "${kb:-}" ]; then kb=0; flag="UNREADABLE"; else flag="OK"; fi
      printf '%s\t%s\t%s\n' "$kb" "$flag" "$e" >> "$NOUT"
      ;;
  esac
  n=$((n+1))
  if [ $((n % 10)) -eq 0 ]; then echo "JCODE_PROGRESS {\"current\":$n,\"total\":$total,\"message\":\"non-dot entries\"}"; fi
done

echo "JCODE_CHECKPOINT {\"message\":\"du pass complete\"}"
echo "DOT_ROWS=$(wc -l < "$DOUT")"
echo "NONDOT_ROWS=$(wc -l < "$NOUT")"
