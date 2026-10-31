#!/usr/bin/env bash
set -u
cd /home/kooshapari/browser-qualification/20261028-enabled-kit
echo "=== does verifier.py consume a worker success flag? ==="
grep -n "success" public_suite/verifier.py || echo "NO occurrence of 'success'"
echo "--- other candidate truth-words ---"
grep -nE "worker_ok|passed|exit_code|\bok\b" public_suite/verifier.py | head -20
echo
echo "=== tasks.json shape ==="
python3 - <<'PY'
import json
d = json.load(open('public_suite/tasks.json'))
print('type:', type(d).__name__)
if isinstance(d, dict):
    print('keys:', list(d)[:8])
    tasks = d.get('tasks') or []
else:
    tasks = d
print('task count:', len(tasks))
for t in tasks[:3]:
    print(' ', json.dumps(t)[:180])
PY
