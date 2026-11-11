#!/bin/sh
# restore phenotype-registry-rb-archive-20261106
set -e
dir=$(dirname "$0")
out="$1"; mkdir -p "$out"
cat "$dir/phenotype-registry-rb-archive-20261106.bundle.part"* > "$dir/phenotype-registry-rb-archive-20261106.bundle.tmp"
md5 -q "$dir/phenotype-registry-rb-archive-20261106.bundle.tmp" | grep -q "$(cat "$dir/phenotype-registry-rb-archive-20261106.bundle.md5")" || { echo "MD5 MISMATCH"; exit 2; }
git clone "$dir/phenotype-registry-rb-archive-20261106.bundle.tmp" "$out"
rm -f "$dir/phenotype-registry-rb-archive-20261106.bundle.tmp"
