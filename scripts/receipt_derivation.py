"""Pure derivations for scripts/refresh_validation_receipts.py.

Every function in this module is a computation over already-loaded values.
Nothing here reads the repository, and only :func:`utc_now` touches the clock or
:func:`parse_now` touches ``sys.argv``. That separation is the whole point: a
derived field is only trustworthy if a test can hand the same function two
different inputs and observe two different outputs.

The previous revision of the generator asserted several of these values as
string and boolean literals inside the receipt dicts. A literal cannot
discriminate, so no test could ever have observed it being wrong. Each function
below therefore returns both the derived value and the inputs it was derived
from, so the receipt can be audited without re-running the pipeline.
"""
import argparse
import datetime

# Identifier for the canonical-SFD coverage limitation that
# scripts/sync_master_traceability.py records. The limitation is keyed on this
# identifier rather than appended blindly, so re-running the sync is idempotent.
CANONICAL_SFD_LIMITATION_ID = 'canonical-sfd-1953z-blank-target'


def utc_now():
    """Return the current UTC observation time as an ISO-8601 string.

    This replaces a pinned constant. A pinned default stamped a stale
    wall-clock reading into current-facing receipts on every bare regeneration,
    which is the same defect class as a pinned fact: the artifact asserts
    something current that it never observed.
    """
    return datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat()


def parse_now(argv, now_fn=utc_now):
    """Resolve the observation timestamp for this receipt set.

    ``--now`` stays an explicit replay/override flag for deterministic
    regeneration. A malformed value is still a hard usage error rather than a
    silently accepted value.
    """
    parser = argparse.ArgumentParser(
        description='Regenerate the state-forward-v1 validation receipts and SHA256SUMS.txt.')
    parser.add_argument(
        '--now',
        default=None,
        help='ISO-8601 observation timestamp recorded in the receipts. '
             'Defaults to the current UTC time at run.')
    args = parser.parse_args(argv)
    if args.now is None:
        return now_fn()
    try:
        datetime.datetime.fromisoformat(args.now)
    except ValueError:
        parser.error(f'--now is not a valid ISO-8601 timestamp: {args.now!r}')
    return args.now


def pr694_merge_facts(merge_receipt):
    """Extract the merge facts for PR 694 from the recorded merge receipt.

    ``reports/registry-kit-packaging-merge-20261021.json`` is the in-repo
    machine-readable record of the merge and already carries
    ``target_repository.merge_commit`` and ``target_repository.merged_at``.
    The generator previously hardcoded both, so a re-merge, revert or re-cut
    would have re-asserted the superseded commit on every regeneration.

    Returns ``None`` when the record is absent or does not carry the fields, so
    the caller can cite the receipt by name instead of inventing a commit.
    """
    if not isinstance(merge_receipt, dict):
        return None
    target = merge_receipt.get('target_repository')
    if not isinstance(target, dict):
        return None
    commit = target.get('merge_commit')
    merged_at = target.get('merged_at')
    branch = target.get('repair_branch')
    base_branch = target.get('default_branch')
    if not (commit and merged_at):
        return None
    return {
        'pr': target.get('pr'),
        'merge_commit': commit,
        'merged_at': merged_at,
        'head_branch': branch,
        'base_branch': base_branch,
        'recorded_state': target.get('pr_state_observed'),
        'source': 'reports/registry-kit-packaging-merge-20261021.json',
    }


def pr694_state_sentence(dossier, merge_facts=None):
    """Describe the observed state of PR 694 from the canonical dossier.

    The branch is derived from the dossier's own link labels. The commit and
    timestamp are derived from the recorded merge receipt rather than being
    written into this function, so the sentence cannot drift from the record it
    cites. When no merge record is available the sentence names the receipt and
    carries no commit, which is a weaker claim that stays true.
    """
    dossier_links = []
    for link in dossier.get('links', []) or []:
        dossier_links.append(link)
    for section in dossier.get('sections', []) or []:
        for link in section.get('links', []) or []:
            dossier_links.append(link)

    for link in dossier_links:
        label = link.get('label') or ''
        if '694' not in label:
            continue
        if 'MERGED' in label:
            suffix = ''
            if merge_facts and merge_facts.get('merge_commit'):
                suffix = (
                    ' (merge commit ' + merge_facts['merge_commit']
                    + ', merged ' + merge_facts['merged_at'] + ')'
                )
            if merge_facts and merge_facts.get('head_branch'):
                tail = (
                    ' against base ' + (merge_facts.get('base_branch') or 'main')
                    + ' with head ' + merge_facts['head_branch']
                )
            else:
                tail = ' (base and head recorded in the merge receipt)'
            return 'PR 694 is MERGED' + suffix + tail
        if 'OPEN' in label:
            return ('PR 694 is OPEN against the head recorded in the dossier '
                    '(no merge commit is recorded while the PR is open)')
    return 'the PR 694 target resolves in KooshaPari/PhenoRegistry'


def pr694_head_commit_sentence(merge_facts):
    """Cite the graded branch head from the recorded merge receipt."""
    if not merge_facts or not merge_facts.get('merge_commit'):
        return ('the merge record at reports/registry-kit-packaging-merge-20261021.json '
                'carries no branch-head commit to cite')
    return merge_facts['merge_commit']


def digest_comparison(label, actual, expected, expected_from):
    """Compare one artifact digest against one independently recorded pin.

    ``matches`` is only meaningful when both sides exist. ``comparable`` is
    reported separately so a caller never has to pass off an absent expectation
    as a passing check.
    """
    comparable = bool(actual) and bool(expected)
    return {
        'artifact': label,
        'actual_sha256': actual,
        'expected_sha256': expected,
        'expected_from': expected_from,
        'comparable': comparable,
        'matches': (actual == expected) if comparable else None,
    }


def rendered_digest_verdict(checks):
    """Reduce per-artifact digest comparisons to one receipt verdict.

    Returns ``(value, detail)``. ``value`` is True or False only when at least
    one comparison was actually computable, and ``None`` when nothing was
    comparable, so the receipt records "not checkable" rather than a default
    boolean.
    """
    usable = [c for c in checks if c['comparable']]
    detail = {
        'artifacts_checked': [c['artifact'] for c in checks],
        'comparisons_computable': len(usable),
        'per_artifact': checks,
    }
    if not usable:
        detail['reason'] = (
            'No recorded digest expectation was available for any rendered artifact, '
            'so no hash verdict is asserted.'
        )
        return None, detail
    return all(c['matches'] for c in usable), detail


def verdict_counts_comparison(counts, prior_receipt):
    """Derive whether this run's per-dimension tallies differ from the prior receipt.

    The refresh note previously asserted "all 100 cells and all four dimension
    counts are identical". Both numbers were literals. They are now derived
    from the actual rows and from the prior receipt's recorded ``counts``.
    """
    current = {k: dict(sorted(v.items())) for k, v in counts.items()}
    prior = prior_receipt.get('counts') if isinstance(prior_receipt, dict) else None
    if not isinstance(prior, dict) or not prior:
        return {
            'comparable': False,
            'identical_to_prior': None,
            'reason': 'the prior receipt carries no recorded counts to diff against',
            'current_counts': current,
        }
    keys = set(prior) | set(current)
    changed = sorted(k for k in keys if prior.get(k) != current.get(k))
    return {
        'comparable': True,
        'identical_to_prior': not changed,
        'changed_dimensions': changed,
        'current_counts': current,
        'prior_counts': prior,
    }


def verdict_delta_sentence(comparison, cell_total, dimension_count):
    """Render the cell/dimension comparison as a sentence of derived numbers."""
    cells = f'{cell_total} cells'
    dims = f'{dimension_count} dimensions'
    if not comparison['comparable']:
        return (
            f'This run derived {cells} across {dims}. No prior receipt recorded '
            'per-dimension counts, so no identity comparison against a prior '
            'receipt is asserted.'
        )
    if comparison['identical_to_prior']:
        return (
            f'This run derived {cells} across {dims}; the per-dimension verdict '
            'counts are identical to the prior receipt.'
        )
    return (
        f'This run derived {cells} across {dims}; the per-dimension verdict counts '
        'DIFFER from the prior receipt in these dimensions: '
        + ', '.join(comparison['changed_dimensions'])
        + '.'
    )


def leaf_denominator_delta(current_leaf_ids, prior_receipt):
    """Compare the current formal leaf set against the prior receipt's.

    ``leaf_denominator_changed`` was previously a literal ``False``, so it was
    false no matter what the leaf set did. It is now a real before/after
    comparison against the denominator the prior receipt recorded, and the
    membership delta is derived from the leaf id sets where both are available.

    Returns ``None`` when no usable prior baseline exists; the caller must then
    record "no baseline" rather than defaulting the boolean.
    """
    current = set(current_leaf_ids)
    if not isinstance(prior_receipt, dict) or prior_receipt.get('formal_leaves') is None:
        return None
    prior_count = prior_receipt.get('formal_leaves')
    if not isinstance(prior_count, int):
        return None
    result = {
        'leaf_denominator_changed': prior_count != len(current),
        'prior_leaf_denominator': prior_count,
        'current_leaf_denominator': len(current),
        'baseline': 'the previous revision of reports/state-forward-v1/closeout-validation.json',
    }
    prior_ids = prior_receipt.get('formal_leaf_ids')
    if isinstance(prior_ids, list):
        result['leaf_membership_changed'] = sorted(current ^ set(prior_ids))
        result['leaf_ids_comparable'] = True
    else:
        result['leaf_membership_changed'] = None
        result['leaf_ids_comparable'] = False
        result['reason'] = (
            'the prior receipt carries no formal_leaf_ids, so membership can be '
            'compared by count only'
        )
    return result


def repository_visibility_observation(dossier):
    """Report repository visibility as a dated observation of a mutable setting.

    The receipt previously asserted that two repositories "are private" as a
    standing property. Repository visibility is a setting an owner can flip at
    any time, so asserting it as a standing fact is stale the moment it
    changes. This reports what the canonical dossier recorded and the time that
    observation was made, instead of re-asserting it.
    """
    source = dossier.get('publication_source')
    source = source if isinstance(source, dict) else {}
    recorded = source.get('project_private')
    return {
        'repository': source.get('repository'),
        'recorded_project_private': recorded,
        'observed_at': source.get('observed_at'),
        'classification': (
            'Dated observation of a mutable repository setting, transcribed from '
            'dossier.json publication_source. Not re-probed by this generator and '
            'not asserted as a standing property.'
        ),
    }


def repository_visibility_sentence(observation):
    """Render the visibility observation as receipt prose."""
    repository = observation.get('repository') or 'the audit repository'
    observed_at = observation.get('observed_at') or 'an unrecorded time'
    recorded = observation.get('recorded_project_private')
    if recorded is None:
        return (
            f'The canonical dossier records no repository-visibility observation for '
            f'{repository}, so no visibility claim is asserted here.'
        )
    return (
        f'At {observed_at} the canonical dossier recorded project_private={recorded} '
        f'for {repository}. Repository visibility is a mutable owner setting, so this '
        'is reported as an observation bound to that timestamp rather than as a '
        'standing property. This generator performs no network probe and therefore '
        're-asserts neither the private nor the public state.'
    )


def upsert_limitation(limitations, limitation_id, text):
    """Return ``limitations`` with exactly one entry for ``limitation_id``.

    Appends a tagged ``[id] text`` entry, dropping any earlier entry carrying
    the same tag and any untagged copy of the same text. Re-running the producer
    is therefore idempotent, which matters because the assessment it writes is
    digest-bound.
    """
    marker = f'[{limitation_id}]'
    kept = []
    for entry in limitations or []:
        if entry == text:
            continue
        if isinstance(entry, str) and entry.startswith(marker):
            continue
        kept.append(entry)
    kept.append(f'{marker} {text}')
    return kept