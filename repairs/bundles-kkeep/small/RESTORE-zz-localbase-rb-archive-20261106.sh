#!/bin/sh
# restore zz-localbase-rb-archive-20261106
set -e
dir=$(dirname "$0")
out="$1"; mkdir -p "$out"
cat "$dir/zz-localbase-rb-archive-20261106.bundle.part"* > "$dir/zz-localbase-rb-archive-20261106.bundle.tmp"
md5 -q "$dir/zz-localbase-rb-archive-20261106.bundle.tmp" | grep -q "$(cat "$dir/zz-localbase-rb-archive-20261106.bundle.md5")" || { echo "MD5 MISMATCH"; exit 2; }
git clone "$dir/zz-localbase-rb-archive-20261106.bundle.tmp" "$out"
rm -f "$dir/zz-localbase-rb-archive-20261106.bundle.tmp"
