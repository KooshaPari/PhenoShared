#!/bin/sh
# restore zz-aa-dep-PhenoUnslothStudio
set -e
dir=$(dirname "$0")
out="$1"; mkdir -p "$out"
cat "$dir/zz-aa-dep-PhenoUnslothStudio.bundle.part"* > "$dir/zz-aa-dep-PhenoUnslothStudio.bundle.tmp"
md5 -q "$dir/zz-aa-dep-PhenoUnslothStudio.bundle.tmp" | grep -q "$(cat "$dir/zz-aa-dep-PhenoUnslothStudio.bundle.md5")" || { echo "MD5 MISMATCH"; exit 2; }
git clone "$dir/zz-aa-dep-PhenoUnslothStudio.bundle.tmp" "$out"
rm -f "$dir/zz-aa-dep-PhenoUnslothStudio.bundle.tmp"
