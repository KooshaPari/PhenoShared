#!/usr/bin/env bash
set -u
cd /home/kooshapari/browser-qualification/20261028-enabled-kit || exit 2
python3 - <<'PY'
import json
d = json.load(open('public_suite/tasks.json'))
for t in d:
    if t['id'] in ('form', 'dynamic'):
        print(t['id'], 'EXPECTED =', json.dumps(t.get('expected')))
        print('   stages =', [s.get('id') for s in t.get('stages', [])])
PY
