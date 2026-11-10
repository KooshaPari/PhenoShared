#!/usr/bin/env bash
# Restore the PhenoShared local-only branch tips archived on 2026-11-10.
#
# The bundle was split into 90 MB parts because GitHub rejects files over
# 100 MB. This script reassembles it, verifies the checksum, and clones it.
#
# Usage: ./PhenoShared-local-tips-20261110.RESTORE.sh <target-directory>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
target="${1:?usage: RESTORE.sh <target-directory>}"
name="PhenoShared-local-tips-20261110.bundle"
expected_md5="35b1529120680b24437ad2a9c4617448"

tmp="$(mktemp -d "${TMPDIR:-/tmp}/phenoshared-restore.XXXXXX")"
trap 'rm -rf "$tmp"' EXIT

cat "$here/$name".part* > "$tmp/$name"
actual="$(md5 -q "$tmp/$name")"
if [ "$actual" != "$expected_md5" ]; then
  echo "CHECKSUM FAIL: expected $expected_md5 got $actual" >&2
  exit 1
fi
echo "checksum OK ($actual)"

git clone --quiet "$tmp/$name" "$target"
echo "cloned into $target"
echo
echo "Branches arrive as refs/remotes/origin/<branch>. To use one as a local branch:"
echo "  git -C $target switch -c <branch> origin/<branch>"
echo
echo "NOTE: on a case-insensitive filesystem git will warn about"
echo "  .github/PULL_REQUEST_TEMPLATE.md vs .github/pull_request_template.md."
echo "  Both exist in the history; a checkout keeps one of them. The history is"
echo "  intact either way - this is a filesystem artifact, not data loss."
