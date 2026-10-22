#!/usr/bin/env python3
"""Apply the post-merge packaging correction to the canonical dossier.

Scope: correct every CURRENT-FACING statement that still describes PR 694 as
OPEN and main as defective. Historical receipts are NOT touched: this script
only edits reports/state-forward-v1/dossier.json, and it only adds a new
observation event rather than rewriting the pre-merge event E8.

The edits are deliberately explicit (exact old-string -> exact new-string) so
that a reviewer can read the diff of intent without executing anything.
"""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
DOSSIER = ROOT / 'reports/state-forward-v1/dossier.json'
NOW = '2026-10-22T03:05:00+00:00'

NEW_RECEIPT = 'reports/registry-kit-packaging-merge-20261021.json'
OLD_RECEIPT = 'reports/registry-kit-packaging-repair-20261021.json'
REPRO = 'reports/state-forward-v1/registry-kit-acceptance-reproduction.json'

d = json.loads(DOSSIER.read_text())
changes = []

# Fail loudly if the canonical document ever shifts under this script.
assert d['sections'][16]['id'] == '16', d['sections'][16]['id']
assert d['unfinished_obligations'][29]['id'] == 'O30', d['unfinished_obligations'][29]['id']
assert d['unfinished_obligations'][32]['id'] == 'O33', d['unfinished_obligations'][32]['id']
assert d['events'][-1]['event_id'] == 'browser-sfd-20261021T0145Z-E8', d['events'][-1]['event_id']
assert len(d['events']) == 17, len(d['events'])
assert d['owner_cockpit']['rows'][20]['id'] == 'D5', d['owner_cockpit']['rows'][20]['id']
assert len(d['owner_cockpit']['rows']) == 25, len(d['owner_cockpit']['rows'])
assert len(d['claims']) == 26, len(d['claims'])


def sub(container, key, old, new, label):
    """Replace `old` with `new` inside container[key], requiring uniqueness.

    `container[key]` may be a string or a list of strings. For a list, the
    replacement must occur exactly once across the whole list, and only that
    one element is rewritten.
    """
    value = container[key]
    if isinstance(value, str):
        count = value.count(old)
        if count != 1:
            raise SystemExit(f'FAIL[{label}]: expected 1 occurrence, found {count}')
        container[key] = value.replace(old, new)
    else:
        total = 0
        for index, item in enumerate(value):
            hits = item.count(old)
            if hits:
                total += hits
                value[index] = item.replace(old, new)
        if total != 1:
            raise SystemExit(f'FAIL[{label}]: expected 1 occurrence, found {total}')
    changes.append(label)


def set_note(cell, new_note, label):
    cell['note'] = new_note
    changes.append(label)


# ---------------------------------------------------------------- section 16
sec16 = d['sections'][16]
old16 = (
    'The packaging defect has since been repaired on pushed branch '
    'fix/kit-self-contained-pkg-20261021 at eaa8d9c0928f560ffe07a547c7cbb3ae120ce1b0 '
    'with PR 694 OPEN, and on that branch both validators pass on a clean archive '
    '(core exit 0 PASS 183 files, parent exit 0 CONSISTENT 567 files, '
    'signature_status UNSIGNED) with the tamper controls still discriminating. '
    'main is unchanged and still defective pending an authority-gated merge; '
    'remote CI never evaluated the repair because GitHub Actions refused to start '
    'the jobs for account billing / spending limit.'
)
new16 = (
    'The packaging defect has been repaired and the repair is MERGED: PR 694 was '
    'squash-merged into PhenoRegistry main at 2026-10-21T23:10:57Z as commit '
    '9c0015c4af274479c5e863a34f83f64a4e80d7ff, whose tree is byte-identical to the '
    'graded branch head eaa8d9c0928f560ffe07a547c7cbb3ae120ce1b0. Re-verified '
    'after the merge from a fresh clone of main and from a clean git archive of '
    'main: core validator exit 0 PASS 183 files, parent validator exit 0 '
    'CONSISTENT 567 files, signature_status UNSIGNED, with the tamper controls '
    'still discriminating (one byte appended yields core exit 2 manifest size '
    'mismatch and parent exit 2 package digest mismatch). The manifest-declared '
    'log is now tracked at 7405 bytes with sha256 '
    '3f0c6ff521e7d735c8f6aa1ed5267ec8d7985e72e1120fc7e79542f59f20efe1. The defect '
    'is therefore closed for a consumer who obtains the kit from the repository at '
    'main. The latest PUBLISHED RELEASE v1.2.8 (2026-10-04T22:06:48Z) remains '
    'defective on both validators (exit 2, missing regular file), and no published '
    'tag or release contains the repair, because no new release was cut. Remote CI '
    'still never evaluated the repair: on the merged commit 24 of 30 check runs '
    'report failure with 0 executed steps, including ci / test, ci / lint and '
    'ci / coverage, because GitHub Actions refused to start the jobs for account '
    'billing / spending limit. That block is external, not a code failure and not a '
    'CI pass.'
)
sub(sec16, 'paragraphs', old16, new16, 'section16.paragraphs.packaging')

# The opening sentence of the same paragraph still says both commands fail on main.
old16b = (
    'Both distribution check-package commands still fail on missing '
    'qualification/unit-tests.log in the tracked distribution at main; no logs or '
    'manifests were fabricated.'
)
new16b = (
    'At the pre-merge observation both distribution check-package commands failed '
    'on missing qualification/unit-tests.log in the tracked distribution at main; '
    'after the merge they pass on main and on a clean archive of main. No logs or '
    'manifests were fabricated.'
)
sub(sec16, 'paragraphs', old16b, new16b, 'section16.paragraphs.lead')

# ------------------------------------------------------------------- O30
ob30 = d['unfinished_obligations'][29]
old_o30_frontier = (
    'Packaging repair additionally inspected in KooshaPari/PhenoRegistry at '
    'eaa8d9c0928f560ffe07a547c7cbb3ae120ce1b0 (branch, PR 694 OPEN); the packaged '
    'artifact still has no installed browser-product entrypoint.'
)
new_o30_frontier = (
    'Packaging repair additionally inspected in KooshaPari/PhenoRegistry; the '
    'repair merged to main as 9c0015c4af274479c5e863a34f83f64a4e80d7ff at '
    '2026-10-21T23:10:57Z and both package validators pass on main and on a clean '
    'archive of main. The packaged artifact still has no installed '
    'browser-product entrypoint.'
)
sub(ob30['source'], 'frontier', old_o30_frontier, new_o30_frontier, 'O30.source.frontier')

old_o30_present = (
    'The kit distribution defect (one manifest-required log excluded by '
    '.gitignore) is repaired on pushed branch fix/kit-self-contained-pkg-20261021 '
    'at eaa8d9c0928f560ffe07a547c7cbb3ae120ce1b0 with PR 694 OPEN; main remains '
    'defective until merge.'
)
new_o30_present = (
    'The kit distribution defect (one manifest-required log excluded by '
    '.gitignore) is repaired and merged: PR 694 landed on main as '
    '9c0015c4af274479c5e863a34f83f64a4e80d7ff at 2026-10-21T23:10:57Z and both '
    'package validators pass on main and on a clean archive of main. The published '
    'release v1.2.8 remains defective and no new release was cut, so a consumer '
    'must take the kit from the repository at main.'
)
sub(ob30, 'present_behavior', old_o30_present, new_o30_present, 'O30.present_behavior')

# ------------------------------------------------------------------- O33
ob33 = d['unfinished_obligations'][32]
old_o33 = (
    'Remote receipt lineage for the packaging repair is recorded in this audit, '
    'but GitHub Actions CI on the repair was externally blocked by account billing '
    '/ spending limit, so no CI snapshot exists for it.'
)
new_o33 = (
    'Remote receipt lineage for the packaging repair is recorded in this audit, '
    'including a post-merge receipt for the merged main tree, but GitHub Actions CI '
    'on the repair was externally blocked by account billing / spending limit both '
    'before and after the merge, so no CI snapshot exists for it.'
)
sub(ob33, 'present_behavior', old_o33, new_o33, 'O33.present_behavior')

# ----------------------------------------------------------- closeout checks
checks = d['closeout_checks']

# Replace in place by index. Building a {name: check} dict and assigning into
# it would silently drop the replacement, because the dict holds references
# to the same dicts, not the list itself.
def check_index(name):
    for index, entry in enumerate(checks):
        if entry['name'] == name:
            return index
    raise SystemExit(f'FAIL: closeout check {name!r} not found')


idx = check_index('packaging_repair_merge_effect')
checks[idx] = {
    'name': 'packaging_repair_merge_effect',
    'status': 'PASS',
    'note': (
        'PR 694 was squash-merged into PhenoRegistry main at '
        '2026-10-21T23:10:57Z as 9c0015c4af274479c5e863a34f83f64a4e80d7ff, whose '
        'tree is byte-identical to the graded branch head. Re-verified after the '
        'merge from a fresh clone of main and from a clean git archive of main: '
        'core check-package exit 0 PASS 183 files, parent check-package exit 0 '
        'CONSISTENT 567 files, signature_status UNSIGNED; the manifest-declared log '
        'is tracked at 7405 bytes with the declared sha256; the tamper control '
        'still rejects a one-byte change with core exit 2 and parent exit 2; and '
        'the repository\'s own \'just grade\' gate returns GRADE: A+ with exit 0 and '
        'all 11 stages PASS. '
        'Recorded in reports/registry-kit-packaging-merge-20261021.json. This '
        'closes the merge effect only. It is not a CI pass, not manifest '
        'authenticity (the manifest is UNSIGNED), not product completion and not '
        'user acceptance.'
    ),
}
changes.append('closeout_checks.packaging_repair_merge_effect -> PASS')

idx = check_index('packaging_repair_ci_evaluation')
checks[idx] = {
    'name': 'packaging_repair_ci_evaluation',
    'status': 'EXTERNALLY_BLOCKED',
    'reason': (
        'On the merged commit 9c0015c4af274479c5e863a34f83f64a4e80d7ff, 24 of 30 '
        'check runs report failure with 0 executed steps, including ci / test, '
        'ci / lint and ci / coverage; GitHub Actions refused to start the jobs for '
        'account billing / spending limit. The jobs never ran, so the repair was '
        'never evaluated by CI. This is not a code failure and not a CI pass. The '
        'same signature was recorded pre-merge, so the block is not caused by the '
        'repair.'
    ),
}
changes.append('closeout_checks.packaging_repair_ci_evaluation -> EXTERNALLY_BLOCKED (post-merge)')

idx = check_index('packaging_repair_is_not_product_completion')
checks[idx]['reason'] = (
    'Package integrity relative to an UNSIGNED manifest is not independent '
    'authenticity, product completion, or user acceptance; the merge does not '
    'change that, and the published release v1.2.8 remains defective'
)
changes.append('closeout_checks.packaging_repair_is_not_product_completion.reason')

idx = check_index('registry_acceptance_path_reproduced')
checks[idx]['note'] = (
    'The repair\'s acceptance path was re-executed against the real public '
    'interfaces of KooshaPari/PhenoRegistry (core and parent check-package '
    'validators, core self-test, and the repository\'s own \'just grade\' gate) at '
    'branch scope and at origin/main as control, and then again after the merge at '
    'main scope in reports/registry-kit-packaging-merge-20261021.json. All ten '
    'checks recorded in registry-kit-packaging-repair-20261021.json reproduced '
    'their recorded exit codes and messages exactly, with no discrepancy. The '
    'branch-scope limitation recorded pre-merge no longer applies: PR 694 is '
    'merged and origin/main now passes both validators.'
)
changes.append('closeout_checks.registry_acceptance_path_reproduced.note')

# ------------------------------------------------------------------- links
links = d['links']
for link in links:
    if link['label'] == 'Registry kit packaging repair PR 694 (OPEN, not merged at observation)':
        link['label'] = 'Registry kit packaging repair PR 694 (MERGED at observation)'
        changes.append('links[PR694].label')
        break
else:
    raise SystemExit('FAIL: PR 694 link label not found')

for link in links:
    if link['label'] == 'Registry packaging repair branch commit eaa8d9c0928f560ffe07a547c7cbb3ae120ce1b0':
        link['label'] = 'Registry packaging repair merge commit 9c0015c4af274479c5e863a34f83f64a4e80d7ff'
        link['url'] = (
            'https://github.com/KooshaPari/PhenoRegistry/commit/'
            '9c0015c4af274479c5e863a34f83f64a4e80d7ff'
        )
        changes.append('links[merge commit]')
        break
else:
    raise SystemExit('FAIL: branch commit link not found')

links.append({
    'label': 'Registry packaging post-merge verification receipt',
    'url': (
        'https://github.com/KooshaPari/phenoreg-browser-audit/blob/main/reports/'
        'registry-kit-packaging-merge-20261021.json'
    ),
})
changes.append('links[post-merge receipt]')

# Section 16 carries its OWN link list, separate from the top-level links.
# It must be corrected too, or the generated section still says "OPEN".
sec16_links = d['sections'][16].get('links', [])
for link in sec16_links:
    if link.get('label') == 'Registry packaging repair PR 694 (OPEN, not merged at observation)':
        link['label'] = 'Registry packaging repair PR 694 (MERGED at observation)'
        changes.append('sections[16].links[PR694].label')
        break
else:
    raise SystemExit('FAIL: section 16 PR 694 link label not found')

sec16_links.append({
    'label': 'Registry packaging post-merge verification receipt (this audit)',
    'url': (
        'https://github.com/KooshaPari/phenoreg-browser-audit/blob/main/reports/'
        'registry-kit-packaging-merge-20261021.json'
    ),
})
changes.append('sections[16].links[post-merge receipt]')

# ------------------------------------------------------------------ events
d['events'].append({
    'event_id': 'browser-sfd-20261022T0305Z-E9',
    'ingested_at': NOW,
    'observation': {
        'id': 'E9',
        'kind': 'SOURCE_REPORT',
        'subject_id': 'browser-local-qualification-and-mature-intent',
        'observed_at': NOW,
        'valid_until': None,
        'locator': str(ROOT / NEW_RECEIPT),
        'sha256': __import__('hashlib').sha256(
            (ROOT / NEW_RECEIPT).read_bytes()).hexdigest(),
    },
    'tracking_ingestion': 'PENDING_NOT_SENT',
})
changes.append('events.E9 (new post-merge observation)')

# --------------------------------------------------------- owner cockpit D5
rows = {r['id']: r for r in d['owner_cockpit']['rows']}
d5 = rows['D5']

d5['cells']['Implementation'] = {
    'verdict': 'PASS',
    'source': f'{NEW_RECEIPT}; {REPRO}; reports/master-validation-20261017.json',
    'note': (
        'The repair is implemented and merged: PR 694 was squash-merged into '
        'PhenoRegistry main at 2026-10-21T23:10:57Z as '
        '9c0015c4af274479c5e863a34f83f64a4e80d7ff, whose tree is byte-identical to '
        'the graded branch head eaa8d9c0928f560ffe07a547c7cbb3ae120ce1b0. Two '
        'files only: .gitignore gains a path-precise negation for exactly the one '
        'manifest-required log, and the log itself is added byte-identical to its '
        'manifest declaration (7405 bytes, sha256 '
        '3f0c6ff521e7d735c8f6aa1ed5267ec8d7985e72e1120fc7e79542f59f20efe1). No '
        'manifest was edited and no source manifest was rewritten to fit. The log '
        'is tracked on main and the broad *.log rule still applies to every other '
        'log. Scope of this cell is the repair existing on main; it does not '
        'assert manifest authenticity, product completion, or user acceptance.'
    ),
}

d5['cells']['Usability'] = {
    'verdict': 'FAIL',
    'source': f'{NEW_RECEIPT}; {OLD_RECEIPT}; {REPRO}',
    'note': (
        'FAIL, but for a different reason than before the merge, and the failure '
        'has MOVED. For a consumer who obtains the kit from the repository at '
        'main, the defect is closed: both check-package validators exit 0 on a '
        'fresh clone of main and on a clean git archive of main. The remaining '
        'FAIL is that the LATEST PUBLISHED RELEASE v1.2.8 (published '
        '2026-10-04T22:06:48Z, tag 1a49e92c3c75e40ec5eb12e4da887dfc03ee6f9b) is '
        'still defective, so both validators exit 2 against it (core: missing '
        'regular file qualification/unit-tests.log; parent: missing regular file '
        'core-v1.0/qualification/unit-tests.log). No published tag or release '
        'contains the repair, because no new release was cut after the merge. '
        'This cell does not claim the kit is unusable at main; it records that the '
        'published artifact a consumer can still reach by release is the defective '
        'one, and cutting a release that carries the repair is an outstanding '
        'operator action.'
    ),
}

d5['cells']['Validation'] = {
    'verdict': 'PASS',
    'source': f'{NEW_RECEIPT}; {REPRO}',
    'note': (
        'PASS for the bounded validation witness, and only for that witness. After '
        'the merge, both real validators were re-executed against the merged tree '
        'from a fresh clone of origin/main and against a clean git archive of '
        'origin/main: core check-package exit 0 PASS 183 files, parent '
        'check-package exit 0 CONSISTENT 567 files, signature_status UNSIGNED. The '
        'manifest-declared log is tracked and byte-identical to its declaration '
        '(7405 bytes, sha256 '
        '3f0c6ff521e7d735c8f6aa1ed5267ec8d7985e72e1120fc7e79542f59f20efe1), and a '
        'one-byte tamper on the merged archive is still rejected (core exit 2 '
        'manifest size mismatch, parent exit 2 package digest mismatch). The '
        'repository\'s own \'just grade\' gate on the same fresh clone returns '
        'GRADE: A+ with exit 0 and all 11 stages PASS (build, test-unit, fmt, '
        'clippy, deny, doc, test-snapshot, test-fuzz, coverage, audit, bench), so '
        'the merged tree is not broken. Hosted CI '
        'remains EXTERNALLY_BLOCKED and did not evaluate the repair: on the merged '
        'commit 24 of 30 check runs report failure with 0 executed steps, including '
        'ci / test, ci / lint and ci / coverage, because GitHub Actions refused to '
        'start the jobs for account billing / spending limit. That is an external '
        'block, not a code failure and not a CI pass. This PASS asserts the bounded '
        'packaging witness only; it is not product qualification, not manifest '
        'authenticity, not offline qualification of a browser product, and not user '
        'acceptance.'
    ),
}

d5['cells']['Assurance'] = {
    'verdict': 'PASS',
    'source': (
        f'{NEW_RECEIPT}; reports/master-validation-20261017.json; '
        f'dist-archive-proof receipts (clean-archive + tamper control); {REPRO}'
    ),
    'note': (
        'The check is discriminating, not a rubber stamp, and it still discriminates '
        'on the MERGED tree. On a clean archive of merged main the core validator '
        'exits 0 PASS over 183 files and the parent validator exits 0 CONSISTENT '
        'over 567 files; appending one byte to the declared log yields core exit 2 '
        '"manifest size mismatch: qualification/unit-tests.log" and parent exit 2 '
        '"package digest mismatch: core-v1.0/qualification/unit-tests.log". The '
        'same validators against the defective published release v1.2.8 exit 2, so '
        'the check is not passing indiscriminately. The merge commit carries a PGP '
        'signature that GitHub reports as verified/valid, though the local GPG '
        'keyring lacks the signer key so that verdict cannot be reproduced locally. '
        'Assurance is limited to integrity relative to an UNSIGNED manifest '
        '(signature_status UNSIGNED): this is not independent authenticity, not '
        'product completion, and not user acceptance.'
    ),
}
changes.append('owner_cockpit.D5 cells (Implementation PASS, Usability FAIL, Validation PASS, Assurance PASS)')

# ------------------------------------------------------- cockpit freshness
d['owner_cockpit']['generated_at_utc'] = NOW
changes.append('owner_cockpit.generated_at_utc')

# ------------------------------------------------------ publication source
pub = d['publication_source']['registry']
pub['state'] = 'OPEN'
pub['scope'] = (
    'Registrypointer/SDKgates only; not browseracceptance. This entry records '
    'PR 664 only and is unaffected by the PR 694 packaging merge.'
)
changes.append('publication_source.registry.scope (clarified, PR664 only)')

# --------------------------------------------------------------- write out
d['generated_at_utc'] = NOW
DOSSIER.write_text(json.dumps(d, indent=2) + '\n')

print('applied %d changes:' % len(changes))
for c in changes:
    print('  -', c)
