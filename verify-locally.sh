#!/usr/bin/env bash
# verify-locally.sh — run the evidence-guard checks without GitHub Actions.
#
# WHY THIS EXISTS
# ===============
# .github/workflows/evidence-guard.yml is the control of record, but on this account
# GitHub Actions cannot start any job:
#
#   "The job was not started because recent account payments have failed or your
#    spending limit needs to be increased."
#
# A workflow that exists and never runs is not a passing check. This script runs the
# SAME three checks, in the same order, with the same assertions, so the invariants
# are still enforced by hand until billing is restored. When Actions works again this
# becomes the pre-push convenience, not the only line of defence.
#
# Usage: ./verify-locally.sh   (run from the repository root)
# Exit:  0 = all invariants hold, 1 = a violation, 2 = wrong directory
set -uo pipefail

cd "$(git rev-parse --show-toplevel 2>/dev/null)" || {
  echo "ERROR: not inside a git repository" >&2
  exit 2
}

fails=0

echo "=== STEP 1: No tracked binary payloads ==="
bad_ext=$(git ls-files | grep -Ei '\.(exe|dll|node|so|dylib|tar\.gz|tgz|bundle|zip|7z|vhd|vhdx|pyc)$' || true)
if [ -n "${bad_ext}" ]; then
  echo "FAIL: tracked binary payloads:"
  echo "${bad_ext}"
  fails=$((fails + 1))
else
  echo "PASS: no forbidden extensions tracked"
fi

echo "== tracked files with binary magic bytes =="
magic_fail=0
while IFS= read -r f; do
  case "$f" in .git/*) continue ;; esac
  [ -f "$f" ] || continue
  magic=$(head -c 4 "$f" | od -An -tx1 | tr -d ' \n')
  case "$magic" in
    7f454c46) echo "FAIL: ELF magic in $f"; magic_fail=$((magic_fail + 1)) ;;
    fefeedfa|cefaedfe|feedface|cffaedfe) echo "FAIL: Mach-O magic in $f"; magic_fail=$((magic_fail + 1)) ;;
    4d5a9000|4d5a0000) echo "FAIL: PE/MZ magic in $f"; magic_fail=$((magic_fail + 1)) ;;
    1f8b08*) echo "FAIL: gzip magic in $f"; magic_fail=$((magic_fail + 1)) ;;
  esac
done < <(git ls-files)
if [ "$magic_fail" -eq 0 ]; then
  echo "PASS: no binary magic in tracked files"
else
  fails=$((fails + magic_fail))
fi

echo
echo "=== STEP 2: Residue manifest is unmodified ==="
manifest="hosts/desk/legacy-migration-input/residue-tree-manifest.json"
expected="03756206fe2101eff7dae51df68b567867fcaa84c57a20e3a1915f2b0fb0416a"
if [ ! -f "${manifest}" ]; then
  echo "FAIL: manifest missing: ${manifest}"
  fails=$((fails + 1))
else
  actual=$(sha256sum "${manifest}" | awk '{print $1}')
  echo "expected=${expected}"
  echo "actual  =${actual}"
  if [ "${actual}" = "${expected}" ]; then
    echo "PASS: manifest matches the pinned SHA-256"
  else
    echo "FAIL: residue-tree manifest has been modified"
    fails=$((fails + 1))
  fi
fi

echo
echo "=== STEP 3: Retired-task definitions preserved as text evidence ==="
for f in \
  "hosts/desk/legacy-migration-input/task-backups/herdr-facade-20261114-0708.xml" \
  "hosts/desk/legacy-migration-input/task-backups/HerdrServerMedium-20261114-0708.xml"; do
  if [ ! -f "$f" ]; then
    echo "FAIL: preserved definition missing: $f"
    fails=$((fails + 1))
  fi
done
if [ "$fails" -eq 0 ]; then
  echo "PASS: both retired task definitions are still present"
  echo "NOTE: presence is required; importing them onto any host is prohibited."
fi

echo
if [ "$fails" -eq 0 ]; then
  echo "RESULT=PASS (0 violations)"
  exit 0
fi
echo "RESULT=FAIL (${fails} violation(s))"
exit 1
