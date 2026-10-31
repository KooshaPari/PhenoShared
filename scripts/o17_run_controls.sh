#!/usr/bin/env bash
set -u
KIT=/home/kooshapari/browser-qualification/20261028-enabled-kit
cd /tmp/audit-tests || exit 2
export KIT_ROOT=$KIT
"$KIT/.venv-runner/bin/python3" -m pytest -q --no-header -p no:cacheprovider \
  test_task_verifier_controls.py > /tmp/audit-tests/out.txt 2>&1
echo "exit=$?"
tail -30 /tmp/audit-tests/out.txt
