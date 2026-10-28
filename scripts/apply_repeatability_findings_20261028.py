#!/usr/bin/env python3
"""Record the 2026-10-28 repeatability result in the canonical dossier.

The 3-repeat suite for the form task gave 3/3 strict verified, 0 failed,
0 unmet, 0 blocked. Two of the sixteen mature goals have a claim predicate
that this result bears on, and the script records it precisely.

W03 "Supported startup" is backed by O03, whose positive oracle is
  "Current pinned startup performs exact allowed task against retained
   owned endpoint and original target."
and whose negative oracle is
  "Wrong target/browser, second launch, changed contract bytes and missing
   binding rejected."

The POSITIVE side is now evidenced: three repeats performed the exact
allowed task against the worker's own retained browser and the original
pinned target, with reused=true, no second launch, and one browser start
per run. The NEGATIVE side is NOT evidenced: the fault suite (crash,
expired lease, profile fork) was not run, and no test exercises rejection of
a wrong target, a second launch, changed contract bytes, or a missing
binding. W03 therefore stays UNKNOWN as a complete goal, and the cell note
says exactly which half is now met.

W10 "Useful public tasks" is backed by O17, whose positive oracle is
  "Verifier observes task truth outside candidate output and passes
   independent positive/negative controls."
The independent-verification half is now evidenced three times over: a
separate process outside the worker's cgroup read the live site and matched
the expected values, and it never read a worker success flag. The
"passes independent positive AND NEGATIVE controls" half is NOT evidenced:
the verifier's positive control is the live site, but its negative controls
(wrong result, wrong fixture, wrong account, wrong target, forged success,
no-op task) were not exercised. W10 likewise stays UNKNOWN.

Neither goal's verdict moves. What moves is that the next step for each is
now precisely specified rather than unknown, and the cells cite the
evidence. That is the same standard applied to W01/W02 on 2026-10-28.

This script edits ONLY the W03 and W10 rows of owner_cockpit in
dossier.json, asserts that every other row is byte-identical before and
after, asserts that the two verdicts are still UNKNOWN, and then re-runs
the generators so no derived artifact drifts.

Read reports/state-forward-v1/recon/20261028-repeatability-receipt.md for
the full account.
"""
import json
import pathlib
import subprocess
import sys

BASE = pathlib.Path(__file__).resolve().parents[1]
DOSSIER = BASE / 'reports/state-forward-v1/dossier.json'

RECEIPT = 'reports/state-forward-v1/recon/20261028-repeatability-receipt.md'
EVIDENCE = 'reports/state-forward-v1/evidence/20261028-trial6-form-agent-browser-x3/results.csv'

W03_NOTE = (
    "Partial; the goal stays UNKNOWN because it is a complete goal and "
    "O03's NEGATIVE oracle is unmet. The POSITIVE oracle is now evidenced: "
    "3 of 3 repeats performed the exact allowed task against the worker's "
    "own retained browser and the original pinned target, with lifecycle "
    "launched=false relaunched=false reused=true, the CLI's target id equal "
    "to the worker's runtime.json target_id, and exactly one DevTools "
    "listening line in the worker's own chrome.log per run. The attach "
    "PROBE (a bare 'open' with no URL) does start a second browser, so the "
    "probe's lifecycle reading (launched=true relaunched=true reused=false) "
    "must not be read as the task's own; that is a cost and cleanliness "
    "defect, not a correctness defect. NOT evidenced: the negative oracle - "
    "no test exercises rejection of a wrong target, a second launch, changed "
    "contract bytes, or a missing binding, and the fault suite (crash, "
    "expired lease, profile fork) was not run. Next action: run the fault "
    "suite and add the four rejection controls.")

W10_NOTE = (
    "Partial; the goal stays UNKNOWN because it is a complete goal and "
    "O17's NEGATIVE oracle is unmet. The independent-verification half is "
    "now evidenced three times over: a separate process outside the "
    "worker's cgroup read the live site at https://httpbin.org/post and "
    "matched every expected field exactly, in three separate sessions with "
    "three distinct pinned targets, and it never read a worker success flag. "
    "The task is also repeatable: 3 attempts, 3/3 strict verified, 3/3 UI "
    "verified, 0 failed / 0 unmet / 0 blocked, median wall 56.9s, RAM "
    "qualified on all three. NOT evidenced: the independent NEGATIVE "
    "controls - wrong result, wrong fixture, wrong account, wrong target, "
    "forged success, and no-op task were not exercised - and only the form "
    "task was run, while todos, login, dynamic and file_iframe remain "
    "unrun and unqualified. Next action: run the verifier's negative "
    "controls and qualify at least one further task.")

W03_W10 = {
    'W03': W03_NOTE,
    'W10': W10_NOTE,
}


def main():
    tree = json.loads(DOSSIER.read_text())
    cockpit = tree['owner_cockpit']
    rows = cockpit['rows']
    before = {r['id']: json.dumps(r, sort_keys=True) for r in rows}

    touched = 0
    for row in rows:
        if row['id'] in W03_W10:
            for dim, cell in row['cells'].items():
                cell['note'] = W03_W10[row['id']]
                cell['source'] = RECEIPT
            touched += 1
    if touched != 2:
        raise SystemExit('expected exactly W03 and W10, found %d' % touched)

    after = {r['id']: json.dumps(r, sort_keys=True) for r in rows}
    changed = sorted(rid for rid in before if before[rid] != after[rid])
    if changed != ['W03', 'W10']:
        raise SystemExit('unexpected rows changed: %r' % changed)

    for row in rows:
        if row['id'] in W03_W10:
            for dim, cell in row['cells'].items():
                if cell['verdict'] != 'UNKNOWN':
                    raise SystemExit('%s:%s verdict changed unexpectedly' % (row['id'], dim))

    DOSSIER.write_text(json.dumps(tree, indent=2) + '\n')
    print('dossier.json: W03 and W10 notes and citations updated '
          '(verdicts deliberately left UNKNOWN), %d other rows unchanged'
          % (len(rows) - 2))

    result = subprocess.run([sys.executable, str(BASE / 'scripts/build_docket.py')],
                            cwd=str(BASE), capture_output=True, text=True)
    print('--- scripts/build_docket.py (exit %d) ---' % result.returncode)
    for line in (result.stdout or '').splitlines()[-4:]:
        print('   ', line)
    if result.returncode != 0:
        print((result.stderr or '')[-2000:], file=sys.stderr)
        raise SystemExit('build_docket.py failed')


if __name__ == '__main__':
    sys.exit(main())
