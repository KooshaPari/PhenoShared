#!/bin/sh
# restore zz-archive-AgilePlus-recovery-evidence
set -e
dir=$(dirname "$0")
out="$1"; mkdir -p "$out"
cat "$dir/zz-archive-AgilePlus-recovery-evidence.bundle.part"* > "$dir/zz-archive-AgilePlus-recovery-evidence.bundle.tmp"
md5 -q "$dir/zz-archive-AgilePlus-recovery-evidence.bundle.tmp" | grep -q "$(cat "$dir/zz-archive-AgilePlus-recovery-evidence.bundle.md5")" || { echo "MD5 MISMATCH"; exit 2; }
git clone "$dir/zz-archive-AgilePlus-recovery-evidence.bundle.tmp" "$out"
rm -f "$dir/zz-archive-AgilePlus-recovery-evidence.bundle.tmp"
