#!/usr/bin/env bash
# O01 rebuild closure: mint a content-bearing archive of the kit, then prove
# that extracting it reproduces the recorded manifest.
#
# WHY THE VENV IS INCLUDED
# 1,082 of the kit's 1,120 manifest entries (96.6%) are .venv-runner/**. An
# archive that excluded the venv would "rebuild" only 38 entries and could be
# reported as a MATCH covering 3.4% of the content. That would be a technically
# true, deeply misleading result. The venv is ~150 MB, which is trivially
# archivable, so there is no reason to accept a weaker test.
#
# SAFETY: read-only against the live kit. The only write into it is the new
# archive file. All extraction happens in mktemp -d. Nothing is deleted.
set -u
KIT=/home/kooshapari/browser-qualification/20261028-enabled-kit
PY=$KIT/.venv-runner/bin/python3
VER=$KIT/scripts/verify_kit_manifest.py
MAN=$KIT/kit-input-manifest-20261029.tsv
ARC=$KIT/kit-content-20261030.tar.gz

for f in "$PY" "$VER" "$MAN"; do
  [ -e "$f" ] || { echo "MISSING PREREQUISITE: $f"; exit 2; }
done

echo "=== 1. create archive ==="
cd "$KIT" || exit 2
# Exclude only the archive itself and bytecode caches. The verifier ignores
# __pycache__ on both sides, so excluding it cannot mask a real difference.
tar czf "$ARC" --exclude='./kit-content-20261030.tar.gz' --exclude='__pycache__' . || {
  echo "TAR FAILED"; exit 2; }
echo "archive: $ARC"
echo "sha256 : $(sha256sum "$ARC" | cut -d' ' -f1)"
echo "bytes  : $(stat -c%s "$ARC")"
echo "entries: $(tar tzf "$ARC" | wc -l)"

echo
echo "=== 2. clean extract and verify ==="
CLEAN=$(mktemp -d /tmp/o01clean.XXXXXX) || exit 2
tar xzf "$ARC" -C "$CLEAN" || { echo "EXTRACT FAILED"; exit 2; }
"$PY" "$VER" "$CLEAN" "$MAN"
echo "clean exit=$?"

echo
echo "=== 3. negative control: same-size single-byte tamper ==="
TAMPER=$(mktemp -d /tmp/o01tamper.XXXXXX) || exit 2
tar xzf "$ARC" -C "$TAMPER" || exit 2
# bench.py is a real recorded entry. Flip one byte in place, keeping size.
TARGET=$TAMPER/bench.py
if [ -f "$TARGET" ]; then
  BEFORE=$(stat -c%s "$TARGET")
  printf 'Z' | dd of="$TARGET" bs=1 seek=100 conv=notrunc status=none
  AFTER=$(stat -c%s "$TARGET")
  echo "tampered bench.py: size $BEFORE -> $AFTER (must be equal)"
else
  echo "bench.py absent; falling back to README.md"
  TARGET=$TAMPER/README.md
  printf 'Z' | dd of="$TARGET" bs=1 seek=50 conv=notrunc status=none
fi
"$PY" "$VER" "$TAMPER" "$MAN"
echo "tampered exit=$?"

echo
echo "clean_dir=$CLEAN"
echo "tamper_dir=$TAMPER"
