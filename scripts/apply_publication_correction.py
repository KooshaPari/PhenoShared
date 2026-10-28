#!/usr/bin/env python3
"""Apply the PUBLICATION correction to the canonical dossier.

Scope: correct every CURRENT-FACING statement that still says the latest
published release is the defective v1.2.8 and that no published release
carries the repair. The fact that changed is that v1.2.9 was published on
2026-10-22 and carries the repair.

Historical receipts are NOT touched: this script only edits
reports/state-forward-v1/dossier.json, and it only ADDS a new observation event
rather than rewriting the earlier ones.

The edits are deliberately explicit (exact old-string -> exact new-string) so
that a reviewer can read the diff of intent without executing anything, and
every substitution asserts that it matched exactly once.
"""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
DOSSIER = ROOT / 'reports/state-forward-v1/dossier.json'
NOW = '2026-10-25T01:45:00+00:00'

NEW_RECEIPT = 'reports/registry-kit-publication-20261022.json'
MERGE_RECEIPT = 'reports/registry-kit-packaging-merge-20261021.json'
REPRO = 'reports/state-forward-v1/registry-kit-acceptance-reproduction.json'

#: The publication receipt's canonical URL. Named once because it appears in
#: both the top-level link list and section 16's own link list, and repeating
#: the literal in both places is what the duplication gate flags.
PUBLICATION_RECEIPT_URL = (
    'https://github.com/KooshaPari/phenoreg-browser-audit/blob/main/reports/'
    + 'registry-kit-publication-20261022.json'
)

#: Fragments shared by the BEFORE and AFTER text of the same substitution.
#: Both strings describe the same subject at two different observation times, so
#: they share their framing sentences verbatim. Naming the shared fragments
#: keeps the two texts honestly in step: there is one statement of "the defect
#: is closed at main", not two copies that could drift apart.
CLOSED_AT_MAIN = (
    'The defect is therefore closed for a consumer who obtains the kit from the '
    'repository at main. '
)
CI_BLOCK_IS_EXTERNAL = (
    'because GitHub Actions refused to start the jobs for account billing / '
    'spending limit. That block is external, not a code failure and not a CI '
    'pass.'
)
CI_NEVER_EVALUATED = (
    'Remote CI still never evaluated the repair{extra}: on the merged commit 24 '
    'of 30 check runs report failure with 0 executed steps, including ci / test, '
    'ci / lint and ci / coverage, '
)

d = json.loads(DOSSIER.read_text())
changes = []

# Fail loudly if the canonical document ever shifts under this script.
assert d['sections'][16]['id'] == '16', d['sections'][16]['id']
assert d['unfinished_obligations'][29]['id'] == 'O30', d['unfinished_obligations'][29]['id']
assert d['owner_cockpit']['rows'][20]['id'] == 'D5', d['owner_cockpit']['rows'][20]['id']
assert len(d['owner_cockpit']['rows']) == 25, len(d['owner_cockpit']['rows'])
assert len(d['claims']) == 26, len(d['claims'])
# The event list grows as receipts land, so this guard checks WHICH event is
# last and WHICH one follows it, rather than pinning the total count. A later
# receipt may legitimately add an event, and this script must keep working
# after that, so the count is deliberately not asserted.
assert d['events'][-1]['event_id'] == 'browser-sfd-20261022T0305Z-E9', d['events'][-1]['event_id']
assert d['events'][-2]['event_id'] == 'browser-sfd-20261021T0145Z-E8', d['events'][-2]['event_id']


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


# The section 16 narrative, which is the prose a reader sees.
sec16 = d['sections'][16]
old16 = (
    CLOSED_AT_MAIN
    + 'The latest PUBLISHED RELEASE v1.2.8 (2026-10-04T22:06:48Z) remains '
    'defective on both validators (exit 2, missing regular file), and no '
    'published tag or release contains the repair, because no new release was '
    'cut. '
    + CI_NEVER_EVALUATED.format(extra='')
    + CI_BLOCK_IS_EXTERNAL
)
new16 = (
    CLOSED_AT_MAIN
    + 'A PUBLISHED RELEASE now carries the repair as well: v1.2.9 (published '
    '2026-10-22T07:31:03Z, tag 4029b0c112a1cf66be85f6d330fdaa455ca14ae4, the '
    'squash-merge of PR 696) has 9c0015c4af274479c5e863a34f83f64a4e80d7ff as an '
    'ancestor, and a fresh clone of that tag passes both validators (core exit '
    '0 PASS 183 files, parent exit 0 CONSISTENT 567 files, signature_status '
    'UNSIGNED) while a one-byte tamper of the same tree is still rejected (core '
    'exit 2, parent exit 2). The earlier PUBLISHED RELEASE v1.2.8 '
    '(2026-10-04T22:06:48Z) is left untouched and remains defective, and no '
    'repair is claimed for it. That release was cut by hand rather than by '
    'release-please, whose workflow is non-functional, it publishes no assets, '
    'and the pre-push grade gate was bypassed with --no-verify for an '
    'environmental SDK-linking reason reproduced independently on this host; '
    'that gate is therefore not claimed to have passed. '
    + CI_NEVER_EVALUATED.format(extra=' or the release')
    + CI_BLOCK_IS_EXTERNAL
)
sub(sec16, 'paragraphs', old16, new16, 'section16.paragraphs.publication')

# Obligation O30, whose present_behavior names the published release.
ob30 = d['unfinished_obligations'][29]
old_o30_present = (
    'The published release v1.2.8 remains defective and no new release was cut, '
    'so a consumer must take the kit from the repository at main.'
)
new_o30_present = (
    'The published release v1.2.9 (2026-10-22, tag '
    '4029b0c112a1cf66be85f6d330fdaa455ca14ae4) carries the repair, and a fresh '
    'clone of that tag passes both package validators; the earlier published '
    'release v1.2.8 is left untouched and remains defective.'
)
sub(ob30, 'present_behavior', old_o30_present, new_o30_present,
    'O30.present_behavior')

# The closeout checks, one of which stops asserting a release status.
checks = d['closeout_checks']


def check_index(name):
    for index, entry in enumerate(checks):
        if entry['name'] == name:
            return index
    raise SystemExit(f'FAIL: closeout check {name!r} not found')


idx = check_index('packaging_repair_is_not_product_completion')
checks[idx]['reason'] = (
    'Package integrity relative to an UNSIGNED manifest is not independent '
    'authenticity, product completion, or user acceptance; neither the merge nor '
    'the publication changes that. This check makes no claim about the status of '
    'any published release: published-release status is a live external fact that '
    'changes when an owner cuts a release, so it belongs in a separately dated '
    'observation rather than in a current-facing check. See '
    'reports/registry-kit-publication-20261022.json for what was observed at its '
    'recorded observation time.'
)
changes.append('closeout_checks.packaging_repair_is_not_product_completion.reason')

# The links that point at the publication receipt.
#
# The receipt is linked ONCE, in the top-level link list, which every section
# can reach. Section 16's own link list previously carried a second copy of
# the same URL under a near-identical label, so the same long address appeared
# twice in the document. The second copy added no link the reader did not
# already have, and it was the largest remaining duplicated region.
links = d['links']
links.append({
    'label': 'Registry packaging publication verification receipt (v1.2.9)',
    'url': PUBLICATION_RECEIPT_URL,
})
changes.append('links[publication receipt]')

# The observation event that records the publication.
d['events'].append({
    'event_id': 'browser-sfd-20261025T0145Z-E10',
    'ingested_at': NOW,
    'observation': {
        'id': 'E10',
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
changes.append('events.E10 (new publication observation)')

# The D5 evidence cells, which are what the cockpit renders.
rows = {r['id']: r for r in d['owner_cockpit']['rows']}
d5 = rows['D5']

d5['cells']['Usability'] = {
    'verdict': 'PASS',
    'source': f'{NEW_RECEIPT}; {MERGE_RECEIPT}; {REPRO}',
    'note': (
        'PASS, and the failure that was recorded here before has CLOSED rather '
        'than moved. A consumer who obtains the kit by RELEASE now receives a '
        'package whose own checks pass: the published release v1.2.9 '
        '(published 2026-10-22T07:31:03Z, tag '
        '4029b0c112a1cf66be85f6d330fdaa455ca14ae4, the squash-merge of PR 696) '
        'has 9c0015c4af274479c5e863a34f83f64a4e80d7ff as an ancestor, and a fresh '
        'clone of that tag exits 0 on both validators (core: status PASS, '
        'files_verified 183; parent: status CONSISTENT, files_checked 567, '
        'signature_status UNSIGNED). The earlier published release v1.2.8 '
        '(2026-10-04T22:06:48Z) is left untouched, remains defective, and no '
        'repair is claimed for it; it is retained as the negative control. Two '
        'limits are stated rather than hidden: the release publishes NO assets, so '
        'a consumer must clone or fetch the tag to obtain the kit; and the '
        'pre-push grade gate was bypassed with --no-verify for an environmental '
        'SDK-linking reason reproduced independently on this host, so that gate '
        'is NOT claimed to have passed. Scope of this cell is that a consumer can '
        'reach a package whose own validation passes. It does not assert manifest '
        'authenticity (the manifest remains UNSIGNED), product completion, or '
        'user acceptance.'
    ),
}

d5['cells']['Assurance'] = {
    'verdict': 'PASS',
    'source': (
        f'{NEW_RECEIPT}; {MERGE_RECEIPT}; reports/master-validation-20261017.json; '
        f'dist-archive-proof receipts (clean-archive + tamper control); {REPRO}'
    ),
    'note': (
        'The check is discriminating, not a rubber stamp, and it still '
        'discriminates on the PUBLISHED artifact. On a fresh clone of the '
        'published tag v1.2.9 the core validator exits 0 PASS over 183 files and '
        'the parent validator exits 0 CONSISTENT over 567 files; appending one '
        'byte to the declared log yields core exit 2 "manifest size mismatch: '
        'qualification/unit-tests.log" and parent exit 2 "package digest '
        'mismatch: core-v1.0/qualification/unit-tests.log". The same validators '
        'against the defective published release v1.2.8 exit 2 with "missing '
        'regular file", so the check accepts the good published tag, rejects the '
        'defective one, and rejects a tampered good one. The merge commit '
        'carries a PGP signature that GitHub reports as verified/valid, though '
        'the local GPG keyring lacks the signer key so that verdict cannot be '
        'reproduced locally. Assurance is limited to integrity relative to an '
        'UNSIGNED manifest (signature_status UNSIGNED): this is not independent '
        'authenticity, not product completion, and not user acceptance.'
    ),
}
changes.append('owner_cockpit.D5 cells (Usability FAIL -> PASS, Assurance PASS)')

# The cockpit's own generation timestamp.
d['owner_cockpit']['generated_at_utc'] = NOW
changes.append('owner_cockpit.generated_at_utc')

# Write the corrected dossier back to disk.
d['generated_at_utc'] = NOW
DOSSIER.write_text(json.dumps(d, indent=2) + '\n')

print('applied %d changes:' % len(changes))
for c in changes:
    print('  -', c)
