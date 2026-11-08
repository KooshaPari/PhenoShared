#!/bin/bash
# LANE A helper: measure a disjoint subset in parallel. Read-only.
set -u
OUT=/Users/kooshapari/Exports/analysis/disk-inventory-2026-11-02
MODE="${1:-}"
cd /Users/kooshapari || exit 1

emit() {
  local f="$1"
  local kb flag
  case "$f" in
    "Google Drive") printf '%s\tNOT_MEASURED\t%s\n' 0 "$f" >> "$OUTF"; return;;
  esac
  kb=$(du -skx "$f" 2>/dev/null | awk 'NR==1{print $1}')
  if [ -z "${kb:-}" ]; then kb=0; flag="UNREADABLE"; else flag="OK"; fi
  printf '%s\t%s\t%s\n' "$kb" "$flag" "$f" >> "$OUTF"
}

n=0
if [ "$MODE" = "dotlate" ]; then
  OUTF=$OUT/A-raw-dotlate-KB.txt
  : > "$OUTF"
  for e in .k* .l* .m* .n* .o* .p* .q* .r* .s* .t* .u* .v* .w* .x* .y* .z*; do
    [ -e "$e" ] || continue
    emit "$e"; n=$((n+1))
    [ $((n % 5)) -eq 0 ] && echo "JCODE_PROGRESS {\"current\":$n,\"message\":\"dotlate\"}"
  done
elif [ "$MODE" = "nondot" ]; then
  OUTF=$OUT/A-raw-nondot2-KB.txt
  : > "$OUTF"
  for e in [!.]*; do
    emit "$e"; n=$((n+1))
    [ $((n % 10)) -eq 0 ] && echo "JCODE_PROGRESS {\"current\":$n,\"message\":\"nondot\"}"
  done
fi
echo "JCODE_CHECKPOINT {\"message\":\"$MODE done rows=$n\"}"
