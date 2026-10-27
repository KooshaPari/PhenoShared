#!/usr/bin/env python3
"""Regenerate the derived validation receipts and the checksum manifest.

Read-only over the repository, except for the receipts and SHA256SUMS.txt it
rewrites. Every receipt is re-derived from the CURRENT artifacts rather than
carrying stale numbers forward, so a source edit cannot silently leave a
receipt pointing at superseded content.

The receipts are derived, never hand-edited:

  owner-tree-validation.json  one entry per owner-tree cell, plus the check
                               that every non-UNKNOWN cell cites a source file
                               that exists and an anchor that resolves
  link-validation.json        actual HTML hrefs, internal anchors and PDF URI
                               annotations of the generated reading edition
  closeout-validation.json    claim/leaf/obligation closure, plus the checks
                               the canonical dossier declares
  SHA256SUMS.txt              digest manifest over everything in this folder

Every current-facing field in these receipts is computed from the repository at
run time. This revision removed the last of the hardcoded live-state claims that
the earlier generator carried as string and boolean literals: a literal is true
by construction, so it cannot be falsified by a regeneration, and a receipt that
re-asserts an unobserved fact is worse than one that admits it did not check.
Fields that cannot be computed from in-repo evidence are now recorded as null
with a stated reason rather than defaulted to a boolean. The pure derivations
live in scripts/receipt_derivation.py so each one is independently testable in
both polarities.

Usage:
    python3 scripts/refresh_validation_receipts.py [--now ISO8601]

--now overrides the observation timestamp stamped into the receipts. It exists
for deterministic replay and is how the committed receipt set is reproduced
byte-for-byte. The default is the current UTC time at run, not a pinned
constant: a pinned default wrote a stale wall-clock reading into current-facing
receipts on every bare regeneration.
"""
import hashlib
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = ROOT / 'reports/state-forward-v1'
DOSSIER = BASE / 'dossier.json'
VERDICT_TREE = BASE / 'verdict-tree.json'
SOURCE_LOCK = BASE / 'source-lock.json'
SHA256SUMS = BASE / 'SHA256SUMS.txt'
MERGE_RECEIPT = ROOT / 'reports/registry-kit-packaging-merge-20261021.json'

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from receipt_derivation import (  # noqa: E402  (path must be set first)
    digest_comparison,
    leaf_denominator_delta,
    parse_now,
    pr694_head_commit_sentence,
    pr694_merge_facts,
    pr694_state_sentence,
    rendered_digest_verdict,
    repository_visibility_observation,
    repository_visibility_sentence,
    verdict_counts_comparison,
    verdict_delta_sentence,
)

NOW = parse_now(sys.argv[1:])


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load_prior_receipt(path):
    """Load the previous revision of a receipt this run is about to overwrite.

    Several checks are genuine before/after comparisons, so they need the
    committed prior revision. It has to be read before the write. A receipt that
    is absent or unparseable yields None, and the caller then records "no
    baseline" rather than inventing a comparison.
    """
    try:
        return json.loads(path.read_text())
    except (OSError, ValueError):
        return None


def manifest_digests(path):
    """Read recorded digests out of a SHA256SUMS.txt manifest.

    Returns name -> digest. A missing or malformed manifest yields an empty
    mapping, which downstream compares report as not comparable rather than as
    a passing check.
    """
    digests = {}
    try:
        text = path.read_text()
    except OSError:
        return digests
    for line in text.splitlines():
        parts = line.strip().split('  ', 1)
        if len(parts) == 2 and parts[0]:
            digests[parts[1]] = parts[0]
    return digests


def path_like_sources(source):
    """Split a cell source into tokens that name a repository path.

    Some sources carry free-text descriptors alongside paths (for example
    'dist-archive-proof receipts (clean-archive + tamper control)'). Only
    tokens that look like a relative repository path are existence-checked.
    A '#' fragment is an anchor into the file, not part of the path, so it is
    stripped before the file is looked up.
    """
    tokens = []
    for part in (source or '').split(';'):
        part = part.strip()
        if not part:
            continue
        if '/' in part and ' ' not in part:
            tokens.append(part.split('#', 1)[0])
    return tokens


def anchor_targets(source):
    """Return (path, fragment) pairs for sources that name an anchor."""
    pairs = []
    for part in (source or '').split(';'):
        part = part.strip()
        if '#' not in part or ' ' in part:
            continue
        path, fragment = part.split('#', 1)
        if '/' in path:
            pairs.append((path, fragment))
    return pairs


def anchor_resolves(path, fragment):
    """Check that a cited anchor names something that actually exists.

    'sections/13' points at a section id inside a JSON source, so it resolves
    when that source carries a section with that id. Any other fragment must
    appear literally in the file text. An unresolvable anchor is a broken
    citation, not a stylistic nit.
    """
    target = ROOT / path
    if not target.exists():
        return False
    if fragment.startswith('sections/'):
        section_id = fragment.split('/', 1)[1]
        try:
            payload = json.loads(target.read_text())
        except ValueError:
            return False
        for section in payload.get('sections', []):
            if section.get('id') == section_id:
                return True
        return False
    return fragment in target.read_text()


d = json.loads(DOSSIER.read_text())

# --------------------------------------------------------------- owner tree
rows = d['owner_cockpit']['rows']
dims = d['owner_cockpit']['dimensions']
counts = {dim: {} for dim in dims}
ids = [r['id'] for r in rows]
missing_sources = []
missing_paths = []
missing_anchors = []
for r in rows:
    for dim in dims:
        cell = r['cells'][dim]
        v = cell['verdict']
        counts[dim][v] = counts[dim].get(v, 0) + 1
        if v not in ('UNKNOWN', '?'):
            if not cell.get('source'):
                missing_sources.append(r['id'] + ':' + dim)
            for token in path_like_sources(cell.get('source')):
                if not (ROOT / token).exists():
                    missing_paths.append(r['id'] + ':' + dim + '->' + token)
            for path, fragment in anchor_targets(cell.get('source')):
                if not anchor_resolves(path, fragment):
                    missing_anchors.append(r['id'] + ':' + dim + '->' + path + '#' + fragment)

mature = [r for r in rows if 'Complete mature goal' in (r.get('scope') or '')]
bounded = [r for r in rows if r not in mature]

rendered = json.loads(VERDICT_TREE.read_text())
rendered_counts_match = all(
    rendered['verdict_counts'].get(k, {}) == dict(v) for k, v in counts.items()
) and set(rendered['verdict_counts']) == set(counts)

# rendered_hashes_match used to be the literal True. Nothing in the repository
# ever compared a hash, so it was true regardless of what was on disk. Two
# independent in-repo digest expectations do exist and are compared here: the
# GENERATED_ARTIFACT pin that source-lock.json carries for verdict-tree.json,
# and the digest that reports/state-forward-v1/SHA256SUMS.txt records for the
# same file. SHA256SUMS.txt is regenerated at the end of every run, so the
# manifest comparison is against the previous manifest; that is exactly the
# before/after a drift check wants.
prior_owner_tree = load_prior_receipt(BASE / 'owner-tree-validation.json')
prior_manifest = manifest_digests(SHA256SUMS)
lock = json.loads(SOURCE_LOCK.read_text())
locked_verdict_tree = next(
    (f['sha256'] for f in lock['files'] if f['path'].endswith('verdict-tree.json')),
    None,
)
digest_checks = [
    digest_comparison(
        'reports/state-forward-v1/verdict-tree.json',
        sha(VERDICT_TREE),
        locked_verdict_tree,
        'source-lock.json GENERATED_ARTIFACT pin',
    ),
    digest_comparison(
        'reports/state-forward-v1/verdict-tree.json',
        sha(VERDICT_TREE),
        prior_manifest.get('verdict-tree.json'),
        'reports/state-forward-v1/SHA256SUMS.txt recorded digest',
    ),
]
rendered_hashes_match, rendered_digest_detail = rendered_digest_verdict(digest_checks)

cell_total = sum(len(r['cells']) for r in rows)
dimension_count = len(dims)
counts_comparison = verdict_counts_comparison(counts, prior_owner_tree)

owner_tree = {
    'generated_at_utc': NOW,
    'row_count': len(rows),
    'cell_count': cell_total,
    'dimension_count': dimension_count,
    'mature_intents': len(mature),
    'bounded_or_authority_rows': len(bounded),
    'unique_row_ids': len(set(ids)) == len(ids),
    'all_nonunknown_sources_exist': not missing_sources and not missing_paths,
    'nonunknown_cells_without_source': missing_sources,
    'cited_source_paths_missing_on_disk': missing_paths,
    'cited_source_anchors_unresolved': missing_anchors,
    'rendered_hashes_match': rendered_hashes_match,
    'rendered_digest_detail': rendered_digest_detail,
    'counts': {k: dict(sorted(v.items())) for k, v in counts.items()},
    'verdict_counts_identical_to_prior_receipt': counts_comparison['identical_to_prior'],
    'dimensions_differing_from_prior_receipt': counts_comparison.get('changed_dimensions'),
    'formal_sfd_unchanged': d['owner_cockpit']['formal_sfd_schema_unchanged'],
    'refresh_note': (
        verdict_delta_sentence(counts_comparison, cell_total, dimension_count)
        + ' The source sha256 field below binds the dossier that produced this receipt. '
        + 'rendered_hashes_match compares the on-disk digest of verdict-tree.json against '
        'the source-lock GENERATED_ARTIFACT pin and against the digest this receipt set '
        'recorded for it; it is null when neither expectation is available.'
    ),
    'source_sha256': sha(DOSSIER),
    'rendered_counts_match': bool(rendered_counts_match),
}
(BASE / 'owner-tree-validation.json').write_text(json.dumps(owner_tree, indent=2) + '\n')

# ------------------------------------------------------------------- links
html = (BASE / 'ASSESSMENT.html').read_text()
hrefs = re.findall(r'href="([^"]+)"', html)
https_links = sorted({h for h in hrefs if h.startswith('http')})
anchors = set(re.findall(r'<section id="([^"]+)"', html))
internal = sorted({h[1:] for h in hrefs if h.startswith('#')})
unresolved_anchors = [a for a in internal if a not in anchors]

pdf = ROOT / 'output/pdf/browser-state-forward-docket.pdf'
pdf_bytes = pdf.read_bytes()
pdf_annotations = sorted(set(re.findall(rb'/URI\s*\(([^)]+)\)', pdf_bytes)))
pdf_https = sorted({u.decode('utf-8', 'replace') for u in pdf_annotations if u.startswith(b'http')})

# The merge commit, its timestamp, the head branch and the graded branch-head
# commit all used to be written into this script as literals, so a re-merge,
# revert or re-cut would have re-asserted the superseded commit on every
# regeneration. They are now read from the recorded merge receipt, and when
# that receipt does not carry them the note cites the receipt by name and
# carries no commit at all, which is a weaker claim that stays true.
merge_receipt = json.loads(MERGE_RECEIPT.read_text()) if MERGE_RECEIPT.exists() else None
merge_facts = pr694_merge_facts(merge_receipt)

# 'all_expected_html_and_pdf_targets_present' was the literal True. What this
# generator can actually check is the local half: that every PDF URI annotation
# is also an HTML href and that every internal anchor resolves. Remote
# reachability is not probed, so the receipt says so next to the boolean.
all_checkable_targets_present = (
    sorted(pdf_https) == https_links and not unresolved_anchors
)
visibility = repository_visibility_observation(d)

link_validation = {
    'generated_at_utc': NOW,
    'snapshot_id': d['snapshot_id'],
    'html_hrefs': len(hrefs),
    'expected_active_https_links': len(https_links),
    'all_expected_html_and_pdf_targets_present': all_checkable_targets_present,
    'all_expected_html_and_pdf_targets_present_scope': (
        'Derived, not asserted: True means every PDF URI annotation is also an HTML '
        'href AND every internal anchor resolves. Remote reachability is not probed '
        'by this generator, so this field makes no claim about whether any https '
        'target is currently live.'
    ),
    'internal_anchors_resolve': not unresolved_anchors,
    'unresolved_internal_anchors': unresolved_anchors,
    'scope': (
        'Actual static href and PDF annotation checks over the local artifacts; '
        'external targets are cited by URL and are not fetched by this generator.'
    ),
    'targets': https_links,
    'pdf_https_annotations': len(pdf_https),
    'pdf_annotation_targets_match_html': sorted(pdf_https) == https_links,
    'pr694_merge_facts': merge_facts,
    'link_verification_note': (
        'The three targets added by the packaging-repair update were verified to exist '
        'through the authenticated GitHub API, as recorded in the named receipts, not by '
        'an unauthenticated HTTP request issued by this generator. '
        + pr694_state_sentence(d, merge_facts)
        + '; the graded branch head cited by those receipts is commit '
        + pr694_head_commit_sentence(merge_facts)
        + '. This generator performs no network request, so it asserts neither an HTTP '
        'status code nor an authentication outcome for any target.'
    ),
    'repository_access_observation': visibility,
    'repository_access_note': repository_visibility_sentence(visibility),
}
(BASE / 'link-validation.json').write_text(json.dumps(link_validation, indent=2) + '\n')

# --------------------------------------------------------------- closeout
claims = d['claims']
crosswalk = d['requirement_crosswalk']
obligations = d['unfinished_obligations']
leaf_ids = {c['leaf_id'] for c in claims}
formal_leaves = set()
if isinstance(d['sfd_snapshot'], dict):
    for leaf in d['sfd_snapshot'].get('leaves', []) or []:
        formal_leaves.add(leaf.get('id') if isinstance(leaf, dict) else leaf)

unresolved_refs = []
for o in obligations:
    for w in o.get('work_packages', []):
        if w not in leaf_ids:
            unresolved_refs.append(o['id'] + '->' + w)

# leaf_denominator_changed was the literal False, so it was false no matter what
# the leaf set did. It is now a real comparison against the denominator the
# previous revision of this receipt recorded. The leaf id list is written back
# into the receipt so a later run can diff membership and not just the count.
prior_closeout = load_prior_receipt(BASE / 'closeout-validation.json')
leaf_delta = leaf_denominator_delta(sorted(formal_leaves), prior_closeout)
dossier_sha = sha(DOSSIER)
prior_source_sha = (
    prior_closeout.get('source_sha256')
    if isinstance(prior_closeout, dict) else None
)

if leaf_delta is None:
    leaf_denominator_changed = None
    leaf_delta_note = (
        'No prior closeout receipt recorded a formal-leaf denominator, so '
        'leaf_denominator_changed is null rather than a defaulted boolean.'
    )
else:
    leaf_denominator_changed = leaf_delta['leaf_denominator_changed']
    leaf_delta_note = (
        'Derived from the previous revision of this receipt: formal-leaf denominator '
        f"{leaf_delta['prior_leaf_denominator']} -> {leaf_delta['current_leaf_denominator']}."
    )

if prior_source_sha is None:
    rebound_note = 'No prior receipt recorded a source digest, so no rebinding comparison is asserted.'
else:
    rebound_note = (
        f"source_sha256 moved {prior_source_sha} -> {dossier_sha}"
        if prior_source_sha != dossier_sha
        else f'source_sha256 is unchanged at {dossier_sha}'
    )

closeout = {
    'observed_at': NOW,
    'snapshot_id': d['snapshot_id'],
    'source_sha256': dossier_sha,
    'prior_source_sha256': prior_source_sha,
    'source_digest_rebound': (
        None if prior_source_sha is None else (prior_source_sha != dossier_sha)
    ),
    # The checks are declared by the canonical dossier, so this receipt cannot
    # drift from the narrative that states what the evidence does and does not
    # establish.
    'checks': d.get('closeout_checks', []),
    'crosswalk_rows': len(crosswalk),
    'known_obligation_rows': len(obligations),
    'claims': len(claims),
    'formal_leaves': len(formal_leaves),
    'formal_leaf_ids': sorted(formal_leaves),
    'all_formal_leaf_refs_resolve': not unresolved_refs,
    'unresolved_leaf_refs': unresolved_refs,
    'claim_leaf_ids_match_formal_leaves': leaf_ids == formal_leaves,
    'formal_leaves_absent_from_claims': sorted(formal_leaves - leaf_ids),
    'claim_leaves_absent_from_formal': sorted(leaf_ids - formal_leaves),
    'all_formal_reviews': sorted({c['review'] for c in claims}),
    'accepted_credit': 0,
    'leaf_denominator_changed': leaf_denominator_changed,
    'leaf_denominator_delta': leaf_delta,
    'leaf_denominator_note': leaf_delta_note,
    'scope_limit': 'Knowninspectedfrontier only; doesnotclaimexhaustivechat/repository/behaviorcoverage',
    'refresh_note': (
        'Derived on this run rather than carried forward. ' + rebound_note + ' '
        + leaf_delta_note + ' The checks list is transcribed verbatim from the '
        'canonical dossier, so this receipt cannot disagree with the narrative '
        'that states what the evidence does and does not establish.'
    ),
}
(BASE / 'closeout-validation.json').write_text(json.dumps(closeout, indent=2) + '\n')

# ----------------------------------------------------------- source lock
# The source lock pins the evidence the dossier cites. It carries an explicit
# lock_class per entry, and the class decides whether a digest mismatch is a
# defect or an expected observation:
#
#   STRICT (default)          the digest is an invariant; a mismatch is drift
#   GENERATED_ARTIFACT        derived from dossier.json; must be re-pinned
#                              after any dossier edit
#   OBSERVED_EVIDENCE_RECEIPT a point-in-time receipt, re-pinned when re-observed
#   LIVE_STATE_EXPECTED_TO_DRIFT  mutated by a running loop; recorded as an
#                              observation, never validated as an invariant
#
# Checking the lock here means lock rot cannot pass unnoticed by a later run.
# `lock` was already loaded above to read the verdict-tree GENERATED_ARTIFACT pin.
lock_strict_drift = []
lock_expected_drift = []
lock_missing = []
for f in lock['files']:
    p = pathlib.Path(f['path'])
    if not p.exists():
        p = ROOT / f['path'].lstrip('/')
    if not p.exists():
        lock_missing.append(f['path'])
        continue
    cls = f.get('lock_class', 'STRICT')
    actual = sha(p)
    size = p.stat().st_size
    if actual == f['sha256'] and size == f['bytes']:
        continue
    if cls == 'LIVE_STATE_EXPECTED_TO_DRIFT':
        # A live loop rewrites this file on every tick, so recording its
        # current digest would make this receipt change on every run for no
        # evidentiary gain. Record the classification only: the entry is
        # present, and it is excluded from strict validation by design.
        lock_expected_drift.append({
            'path': f['path'],
            'lock_class': cls,
            'locked_sha256': f['sha256'],
            'present': True,
            'excluded_from_strict_validation': True,
            'note': f.get('lock_note', ''),
        })
        continue
    lock_strict_drift.append({
        'path': f['path'],
        'lock_class': cls,
        'locked_sha256': f['sha256'],
        'actual_sha256': actual,
        'locked_bytes': f['bytes'],
        'actual_bytes': size,
    })

source_lock = {
    'observed_at': NOW,
    'source_lock_sha256': sha(BASE / 'source-lock.json'),
    'locked_entries': len(lock['files']),
    'strict_drift_count': len(lock_strict_drift),
    'strict_drift': lock_strict_drift,
    'expected_drift_count': len(lock_expected_drift),
    'expected_drift': lock_expected_drift,
    'missing_count': len(lock_missing),
    'missing': lock_missing,
    'strict_lock_holds': not lock_strict_drift and not lock_missing,
    'note': (
        'Entries whose lock_class is LIVE_STATE_EXPECTED_TO_DRIFT are recorded as '
        'observations of a running loop. Their current digest is deliberately not '
        'pinned here, because the file is rewritten on every tick and pinning it '
        'would make this receipt change on every run for no evidentiary gain. '
        'Every other entry must match its pinned digest exactly; a mismatch means '
        'a pinned input changed and the lock must be refreshed before the docket '
        'can be trusted.'
    ),
}
(BASE / 'source-lock-validation.json').write_text(json.dumps(source_lock, indent=2) + '\n')

# ----------------------------------------------------------- checksum file
files = sorted(p for p in BASE.rglob('*') if p.is_file() and p.name != 'SHA256SUMS.txt')
lines = [sha(p) + '  ' + str(p.relative_to(BASE)) for p in files]
(BASE / 'SHA256SUMS.txt').write_text('\n'.join(lines) + '\n')

print('owner-tree-validation: cells=%d missing_sources=%s' % (
    sum(len(r['cells']) for r in rows), missing_sources or 'none'))
print('link-validation: hrefs=%d https=%d anchors_ok=%s pdf_match=%s' % (
    len(hrefs), len(https_links), not unresolved_anchors,
    link_validation['pdf_annotation_targets_match_html']))
print('closeout-validation: claims=%d obligations=%d crosswalk=%d unresolved=%s' % (
    len(claims), len(obligations), len(crosswalk), unresolved_refs or 'none'))
print('source-lock-validation: strict_drift=%d expected_drift=%d missing=%d holds=%s' % (
    len(lock_strict_drift), len(lock_expected_drift), len(lock_missing),
    source_lock['strict_lock_holds']))
print('SHA256SUMS: %d entries' % len(lines))
if lock_strict_drift or lock_missing:
    print('FAIL: source lock has strict drift or missing entries; refresh the lock first')
    sys.exit(1)
