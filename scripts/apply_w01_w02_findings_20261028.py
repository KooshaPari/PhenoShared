#!/usr/bin/env python3
"""Record the 2026-10-28 W01/W02 partial findings in the canonical dossier.

The W01/W02 static inventory produced a complete, reproducible component and
licence inventory of the qualification harness. It did NOT close W01 or W02,
and this script does not claim it did.

Why it does not close them: W01 and W02 are COMPLETE goals, not bounded
witnesses. Their closure oracles are

  O01  "Resolve selected tree and immutable input manifest; preserve
        searched-source exhaustion and uncertainty."
  O02  "Recreate pinned environment with artifact/license/BOM and explicit
        local/cloud configuration."

The inventory establishes the CURRENT state and names the gaps, but it does
not produce an immutable input manifest, and it does not produce a
reproducible environment with an artifact/license/BOM. The negative oracle
for O02 also asks for a control that rejects modified binaries and
unsupported dependencies; no such control exists yet.

So the honest movement is: W01 and W02 stay UNKNOWN as complete goals, but
the cheapest-unknown action for each changes, because the next step is now
precisely specified rather than unknown. The cell notes carry that.

This script edits ONLY the W01 and W02 rows of owner_cockpit in
dossier.json, asserts that every other row is byte-identical before and
after, and then re-runs the generators so no derived artifact drifts.

Read reports/state-forward-v1/recon/20261028-w01-w02-inventory.md for the
full inventory, and reports/state-forward-v1/recon/20261028-first-verified-task-receipt.md
for the verified trial.
"""
import json
import pathlib
import subprocess
import sys

BASE = pathlib.Path(__file__).resolve().parents[1]
DOSSIER = BASE / 'reports/state-forward-v1/dossier.json'

INVENTORY = 'reports/state-forward-v1/recon/20261028-w01-w02-inventory.md'

W01_NOTE = (
    "Partial. A reproducible component inventory of the qualification "
    "harness now exists (every digest with a reproduce command and an "
    "observed value). It establishes the CURRENT state and names the gaps, "
    "but it does not produce the immutable input manifest that O01's "
    "positive oracle requires, so the goal stays UNKNOWN. Gaps found: the "
    "kit's SHA256SUMS.json and MANIFEST.sha256.json both record run.py, "
    "worker.py and verifier.py at their 2026-10-09 canonical-archive "
    "digests while the live files are the 2026-10-13 hardened versions; the "
    "kit has no VCS metadata or changelog, so those edits cannot be "
    "attributed; the installed browser is Chrome for Testing 145.0.7632.6 "
    "while the qualification record claims 155.0.8059.39, and every sha256 "
    "field in chrome-versions.json is null, so the browser is pinned only "
    "transitively by byte-equivalence to Playwright 1.58.0's chromium-1208 "
    "(305/305 identical files); six kit files including config.json are "
    "covered by neither manifest. Next action: produce the immutable input "
    "manifest and resolve the browser-version discrepancy with a recorded "
    "digest.")

W02_NOTE = (
    "Partial. The transitive dependency and licence posture is now "
    "documented with reproduce commands, but the goal stays UNKNOWN because "
    "O02's positive oracle requires a RECREATED pinned environment with an "
    "artifact/licence/BOM, and no such environment or recorded freeze "
    "exists. Findings: requirements-runner.txt is top-level only, so 3 of "
    "the 5 installed non-pip packages (greenlet, pyee, typing_extensions) "
    "are unconstrained transitive deps; pip freeze resolves exactly the 5 "
    "installed distributions but is live-only, and the dependency-records/ "
    "freeze artifact setup.sh would have written was never created; the venv "
    "is not hermetic, inheriting a root-owned system interpreter with no "
    "recorded digest; the pins are version pins, not artifact pins, so "
    "nothing binds a package to a wheel hash; neither Chrome nor "
    "agent-browser ships a licence file and chrome-wrapper references a "
    "LICENSE file that is absent, so both licences are UNDETERMINED from "
    "local evidence; .venv-browser-use and .venv-skyvern do not exist, so "
    "the two disabled candidates have no package to audit. Next action: "
    "build the recorded resolved lock with wheel hashes, add the missing "
    "BOM, and obtain the upstream licence texts.")

W01_W02 = {
    'Implementation': W01_NOTE,
    'Usability': W01_NOTE,
    'Validation': W01_NOTE,
    'Assurance': W01_NOTE,
}


def main():
    tree = json.loads(DOSSIER.read_text())
    cockpit = tree['owner_cockpit']
    rows = cockpit['rows']
    before = {r['id']: json.dumps(r, sort_keys=True) for r in rows}

    touched = 0
    for row in rows:
        if row['id'] in ('W01', 'W02'):
            for dim, cell in row['cells'].items():
                cell['note'] = W01_W02[dim]
                cell['source'] = INVENTORY
            touched += 1
    if touched != 2:
        raise SystemExit('expected exactly W01 and W02, found %d' % touched)

    after = {r['id']: json.dumps(r, sort_keys=True) for r in rows}
    changed = sorted(rid for rid in before if before[rid] != after[rid])
    if changed != ['W01', 'W02']:
        raise SystemExit('unexpected rows changed: %r' % changed)

    # The verdicts stay UNKNOWN: these are complete goals and the oracle is
    # not met. Only the note and citation change.
    for row in rows:
        if row['id'] in ('W01', 'W02'):
            for dim, cell in row['cells'].items():
                if cell['verdict'] != 'UNKNOWN':
                    raise SystemExit('%s:%s verdict changed unexpectedly' % (row['id'], dim))

    DOSSIER.write_text(json.dumps(tree, indent=2) + '\n')
    print('dossier.json: W01 and W02 notes and citations updated '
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
