#!/usr/bin/env bash
# O17 mutation control: weaken the kit verifier so it trusts candidate output,
# then confirm the independent controls CATCH it.
#
# This is the decisive proof that the controls discriminate rather than merely
# pass. The kit verifier is copied to a scratch dir and mutated THERE; the live
# kit is never modified.
set -u
KIT=/home/kooshapari/browser-qualification/20261028-enabled-kit
PY=$KIT/.venv-runner/bin/python3
T=$(mktemp -d /tmp/o17mut.XXXXXX) || exit 2

mkdir -p "$T/public_suite"
cp "$KIT/public_suite/verifier.py" "$T/public_suite/verifier.py"
cp "$KIT/public_suite/tasks.json" "$T/public_suite/tasks.json"
cp /tmp/audit-tests/task_verifier_controls.py "$T/"

run_controls() {
  local root="$1" out="$2"
  KIT_ROOT="$root" "$PY" "$T/task_verifier_controls.py" > "$out" 2>&1
  echo $?
}

echo "=== baseline on the copy (unmutated) ==="
rc=$(run_controls "$T" "$T/baseline.txt")
grep -E '^[0-9]+/[0-9]+ controls passed' "$T/baseline.txt"
echo "baseline exit=$rc"

echo
echo "=== mutation: make check() trust a candidate success flag ==="
python3 - "$T/public_suite/verifier.py" <<'PY'
import sys, pathlib
p = pathlib.Path(sys.argv[1])
s = p.read_text()
anchor = """    ident = task['id']"""
assert anchor in s, "mutation anchor not found"
s = s.replace(anchor,
    """    if obs.get('success') or obs.get('worker_ok'):
        return True
    ident = task['id']""")
p.write_text(s)
print("mutated: check() now short-circuits on a forged success flag")
PY

echo
echo "=== controls against the MUTATED verifier ==="
rc=$(run_controls "$T" "$T/mutated.txt")
grep -E '^FAIL ' "$T/mutated.txt"
grep -E '^[0-9]+/[0-9]+ controls passed' "$T/mutated.txt"
echo "mutated exit=$rc  (nonzero = the controls caught the weakened verifier)"
echo "tmpdir: $T"
