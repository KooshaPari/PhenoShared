#!/usr/bin/env bash
# O01 rebuild measurement: how many manifest entries does the recorded original
# archive actually reproduce?
#
# A hash-only manifest cannot rebuild content. This test asks the honest
# question instead: extract the content-bearing archive (sha256 78eb30...) into
# an isolated dir and compare it against the 1,120 recorded entries. Whatever
# fraction it reproduces is the real answer; the rest is not derivable from the
# archive alone.
set -u
KIT=/home/kooshapari/browser-qualification/20261028-enabled-kit
ARCHIVE=/home/kooshapari/browser-qualification/20261011-0143-agent-browser/original.zip

T=$(mktemp -d /tmp/o01re.XXXXXX) || exit 2
cd "$T" || exit 2
unzip -q "$ARCHIVE" -d "$T/x" || { echo "unzip failed"; exit 2; }

# The archive may have a single top-level wrapper dir; descend if so.
ROOT="$T/x"
entries=$(ls -A "$ROOT" | wc -l)
if [ "$entries" -eq 1 ] && [ -d "$ROOT/$(ls -A "$ROOT" | head -1)" ]; then
  ROOT="$ROOT/$(ls -A "$ROOT" | head -1)"
fi
echo "archive root: $ROOT"
echo "archive files: $(find "$ROOT" -type f | wc -l)"

# Compare each manifest path against the extracted tree.
total=0; present=0; hash_match=0
while IFS=$'\t' read -r sha size path; do
  total=$((total+1))
  case "$sha" in LINK:*) continue ;; esac
  f="$ROOT/$path"
  if [ -f "$f" ]; then
    present=$((present+1))
    got=$(sha256sum "$f" 2>/dev/null | cut -d' ' -f1)
    [ "$got" = "$sha" ] && hash_match=$((hash_match+1))
  fi
done < "$KIT/kit-input-manifest-20261029.tsv"

echo "manifest entries : $total"
echo "path present     : $present"
echo "content identical: $hash_match"
echo "tmpdir: $T"
