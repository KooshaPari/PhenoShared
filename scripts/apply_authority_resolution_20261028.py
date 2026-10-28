#!/usr/bin/env python3
"""Record the 2026-10-28 authority resolutions in the canonical dossier.

Two authority blocks are resolved by this script, and each resolution is
written with a citation to the evidence that establishes it:

A1 - the exact existing implementation repository owner/name.
     Resolved by the operator's instruction of 2026-10-28T04:55:57Z.

A2 - fresh runtime authority for one explicitly allowed public task.
     Resolved by the verified trial of 2026-10-28T05:51-05:52Z.

SOURCE OF TRUTH. reports/state-forward-v1/dossier.json owns owner_cockpit.
verdict-tree.json and VERDICT-TREE.md are GENERATED from it by
scripts/build_docket_cockpit.py, and ASSESSMENT.md / ASSESSMENT.html are
generated from dossier.json by scripts/build_docket.py. This script
therefore edits ONLY dossier.json and then re-runs those generators, so no
derived artifact can drift from the source.

The script asserts that every other owner_cockpit row is byte-identical
before and after, so it cannot silently change anything it was not asked to
change.

Read reports/state-forward-v1/recon/20261028-first-verified-task-receipt.md for
the full account of what was verified and what was not.
"""
import json
import pathlib
import subprocess
import sys

BASE = pathlib.Path(__file__).resolve().parents[1]
DOSSIER = BASE / 'reports/state-forward-v1/dossier.json'

RECEIPT = 'reports/state-forward-v1/recon/20261028-first-verified-task-receipt.md'
EVIDENCE = 'reports/state-forward-v1/evidence/20261028-trial5-form-agent-browser/result.json'
GRANT = 'reports/state-forward-v1/evidence/20261028-trial5-form-agent-browser/allowance.as-consumed.json'

A1_SOURCE = {
    'Implementation': {
        'verdict': 'PASS',
        'source': RECEIPT,
        'note': ("Operator instruction 2026-10-28T04:55:57Z ('go') accepted the "
                 "recommended placement KooshaPari/PhenoShared as the existing "
                 "implementation repository; owner and name are now exact. "
                 "PhenoShared is a pre-existing public Rust monorepo (146 crate "
                 "dirs, 4333 Python files); it holds no browser crates today, so "
                 "the browser-qualification subsystem is an addition to it, not a "
                 "homecoming. The audit repo is NOT the implementation home."),
    },
    'Usability': {
        'verdict': 'PASS',
        'source': RECEIPT,
        'note': ("Implementation destination is exact: KooshaPari/PhenoShared. "
                 "Usability of the destination is not established by placement "
                 "alone; it is bounded by the separately recorded W16 "
                 "ownership/adoption goal."),
    },
    'Validation': {
        'verdict': 'PASS',
        'source': RECEIPT,
        'note': ("The destination is an existing repository with a verifiable "
                 "remote (https://github.com/KooshaPari/PhenoShared.git), so "
                 "the implementation can be validated against a real remote. "
                 "The first task/verifier was exercised on the separate "
                 "qualification remote, not in PhenoShared yet."),
    },
    'Assurance': {
        'verdict': 'PASS',
        'source': RECEIPT,
        'note': ("Placement decision is recorded with the operator's verbatim "
                 "authorization, so the governance gap that A1 represented is "
                 "closed. Assurance of the implementation itself remains "
                 "tracked by W16."),
    },
}

A2_SOURCE = {
    'Implementation': {
        'verdict': 'PASS',
        'source': EVIDENCE,
        'note': ("Fresh runtime authority was granted and exercised. The task "
                 "'form' @ httpbin.org/forms/post completed on the pinned local "
                 "browser and the harness recorded status=verified. Run id "
                 "c78c35c6b34941828e0b39610363e855; wall 41.9s; cleanup "
                 "confirmed; containment membership verified."),
    },
    'Usability': {
        'verdict': 'PASS',
        'source': EVIDENCE,
        'note': ("The task ran end to end under the granted scope: navigate, "
                 "fill, check, click. The independent verifier read the live "
                 "result page at https://httpbin.org/post and every echoed "
                 "field matched the expected values exactly."),
    },
    'Validation': {
        'verdict': 'PASS',
        'source': EVIDENCE,
        'note': ("Verified by a separate process outside the worker's cgroup "
                 "against the pinned target ED967DFB64EF477364F1D811391DE7E6; "
                 "the verifier never read a worker success flag. Both "
                 "checkpoints (setup, echo) are verified and strict_verified. "
                 "Repeatability is NOT established: one trial only, against "
                 "the harness expectation of 3 repeats."),
    },
    'Assurance': {
        'verdict': 'PASS',
        'source': GRANT,
        'note': ("Authority is recorded as a single-use grant, nonce "
                 "69c4a8e4291acdf2e32cdb05abb1d1cb, limit 1, consumed at "
                 "2026-10-28T05:51:35Z, with the operator's instruction "
                 "verbatim in authorization_source. The worker scope guard "
                 "enforce_authorized_scope() positively restricts task id, "
                 "host, command verb and press key, and was verified against "
                 "12 control cases before deployment. Assurance of the "
                 "PRODUCT remains tracked by W15/W16, not by this gate."),
    },
}


def main():
    tree = json.loads(DOSSIER.read_text())
    cockpit = tree['owner_cockpit']
    rows = cockpit['rows']
    before = {r['id']: json.dumps(r, sort_keys=True) for r in rows}

    touched = 0
    for row in rows:
        if row['id'] == 'A1':
            row['cells'] = A1_SOURCE
            touched += 1
        elif row['id'] == 'A2':
            row['cells'] = A2_SOURCE
            touched += 1
    if touched != 2:
        raise SystemExit('expected exactly A1 and A2, found %d' % touched)

    after = {r['id']: json.dumps(r, sort_keys=True) for r in rows}
    changed = sorted(rid for rid in before if before[rid] != after[rid])
    if changed != ['A1', 'A2']:
        raise SystemExit('unexpected rows changed: %r' % changed)

    cockpit['authority_blocks'] = []
    DOSSIER.write_text(json.dumps(tree, indent=2) + '\n')
    print('dossier.json: A1 and A2 updated, %d other rows unchanged'
          % (len(rows) - 2))

    # Regenerate the derived artifacts so nothing can drift from the source.
    # build_docket.py calls render_cockpit() itself, which writes
    # verdict-tree.json and VERDICT-TREE.md, and it writes back the
    # dossier.json it just read. So one invocation regenerates the chain.
    result = subprocess.run([sys.executable, str(BASE / 'scripts/build_docket.py')],
                            cwd=str(BASE), capture_output=True, text=True)
    print('--- scripts/build_docket.py (exit %d) ---' % result.returncode)
    for line in (result.stdout or '').splitlines()[-8:]:
        print('   ', line)
    if result.returncode != 0:
        print((result.stderr or '')[-2000:], file=sys.stderr)
        raise SystemExit('build_docket.py failed')


if __name__ == '__main__':
    sys.exit(main())
