#!/usr/bin/env bash
# Real-kit controls for scripts/verify_kit_manifest.py (O01), corrected.
# Runs against an isolated COPY so the live kit is never mutated.
#
# The earlier attempt's "wrong content" control appended bytes, so the verifier
# correctly reported a SIZE mismatch before it ever compared a digest. That does
# not exercise the digest check at all. Control 4 here flips ONE byte in place,
# preserving length, which is the actual tampered-artifact case.
set -u
SRC=/home/kooshapari/browser-qualification/20261028-enabled-kit
PY=$SRC/.venv-runner/bin/python3
VER=$SRC/scripts/verify_kit_manifest.py
MAN=kit-input-manifest-20261029.tsv

T=$(mktemp -d /tmp/kitctl.XXXXXX) || exit 2
cp -a "$SRC"/. "$T"/ || exit 2
cd "$T" || exit 2

report() {
  "$PY" "$VER" . "$MAN" --allow-extra 2>&1 \
    | grep -E 'digest mismatch|size mismatch|missing|kind mismatch|DRIFT|MATCH' \
    | tr -s ' ' | tr '\n' ' '
  echo
}

echo "c1 baseline copy          : $(report)"

printf 'x' >> README.md
echo "c2 appended byte (size up): $(report)"

rm -f VALIDATION.md
echo "c3 deleted file           : $(report)"

# Restore the copy for the final control so it isolates one variable.
rm -rf "$T" && cp -a "$SRC"/. "$T"/ && cd "$T" || exit 2

# Flip one byte in place: same length, different content -> digest mismatch only.
SIZE=$(stat -c%s bench.py)
printf 'Z' | dd of=bench.py bs=1 seek=100 conv=notrunc status=none
NEWSIZE=$(stat -c%s bench.py)
echo "c4 same-size byte flip    : size $SIZE -> $NEWSIZE ; $(report)"

echo "tmpdir: $T"
