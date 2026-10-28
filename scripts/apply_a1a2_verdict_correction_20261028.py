#!/usr/bin/env python3
"""Correct two PASS cells that their own evidence does not support.

Why this exists
---------------
An earlier pass set every A1 and A2 cell to PASS. Two of those cells are not
supported:

* ``A1 Usability`` -- the cell's own note reads "Usability of the destination
  is not established by placement alone". A PASS verdict that its own note
  contradicts is a defect, not a finding.

* ``A2 Assurance`` -- the note rests on the run being "recorded as a
  single-use grant ... limit 1, consumed at ...". The governance record shows
  the single-use grant was reissued, that more than one form submission
  occurred before the verified trial, that grant consumption was a non-atomic
  read/write, and that the heartbeat lock was not held across the dispatches.
  Whether every dispatch fell inside a valid grant is therefore UNCERTAIN. A
  verified task *result* is preserved; *assurance* of authorization
  compliance is not established.

This keeps the distinction the record must preserve: a verified task result is
not the same thing as qualification assurance.

The other A1 and A2 cells are left alone. A2 Implementation / Usability /
Validation rest on a real verified task result with an independent verifier and
they stand. A1 Implementation / Validation / Assurance rest on a recorded
operator decision naming the destination, and they stand.

The script asserts that exactly these two cells change, then regenerates the
derived artifacts so nothing drifts.
"""
import json
import subprocess
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
DOSSIER = BASE / 'reports/state-forward-v1/dossier.json'

CORRECTED_AT = '2026-10-28T09:20:00Z'

CORRECTIONS = {
    ('A1', 'Usability'): {
        'verdict': 'UNKNOWN',
        'note_addendum': (
            ' CORRECTED %s: this cell previously read PASS, which its own note '
            'contradicted ("usability of the destination is not established by '
            'placement alone"). Selecting a destination does not measure its '
            'usability. Downgraded to UNKNOWN; the usability question stays '
            'with W16 (ownership/adoption) and O31 (usability/accessibility).'
            % CORRECTED_AT),
    },
    ('A2', 'Assurance'): {
        'verdict': 'UNKNOWN',
        'note_addendum': (
            ' CORRECTED %s: this cell previously read PASS on the strength of '
            'the run being "recorded as a single-use grant ... limit 1". The '
            'governance record shows the single-use grant was reissued, more '
            'than one form submission occurred before the verified trial, grant '
            'consumption was a non-atomic read/write rather than a '
            'reserve-then-consume, and the heartbeat lock was not held across '
            'the dispatches. Whether every dispatch fell inside a valid grant '
            'is UNCERTAIN. The verified task RESULT stands (Implementation / '
            'Usability / Validation remain PASS); ASSURANCE of authorization '
            'compliance is not established. Downgraded to UNKNOWN; the '
            'authority question stays with O36 (heartbeat/stop authority) and '
            'O17 (independent verifier qualification).'
            % CORRECTED_AT),
    },
}


def find_rows(doc):
    """Yield (id, row) for every cockpit row that has cells."""
    cockpit = doc.get('owner_cockpit') or {}
    for row in cockpit.get('rows') or []:
        if isinstance(row, dict) and 'cells' in row:
            yield row.get('id'), row


def main():
    doc = json.loads(DOSSIER.read_text())
    changed = []

    for rid, row in find_rows(doc):
        for dim in list((row.get('cells') or {})):
            key = (rid, dim)
            if key not in CORRECTIONS:
                continue
            spec = CORRECTIONS[key]
            cell = row['cells'][dim]
            if cell.get('verdict') == spec['verdict']:
                continue  # already corrected, idempotent
            cell['corrected_from'] = cell.get('verdict')
            cell['corrected_at'] = CORRECTED_AT
            cell['verdict'] = spec['verdict']
            cell['note'] = (cell.get('note') or '') + spec['note_addendum']
            changed.append('%s.%s' % key)

    if not changed:
        print('no change needed: cells already corrected')
        return 0

    expected = sorted('%s.%s' % k for k in CORRECTIONS)
    if sorted(changed) != expected:
        raise SystemExit('unexpected cells changed: %r (expected %r)'
                         % (sorted(changed), expected))

    DOSSIER.write_text(json.dumps(doc, indent=2) + '\n')
    print('dossier.json: corrected %s' % ', '.join(sorted(changed)))

    result = subprocess.run([sys.executable, str(BASE / 'scripts/build_docket.py')],
                            cwd=str(BASE), capture_output=True, text=True)
    print('--- build_docket.py (exit %d) ---' % result.returncode)
    for line in (result.stdout or '').splitlines()[-10:]:
        print('   ', line)
    if result.returncode != 0:
        print((result.stderr or '')[-2000:], file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
