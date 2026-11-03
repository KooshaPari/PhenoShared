#!/usr/bin/env python3
"""Rebind Phase A MasterKit context to canonical SFD traceability, without score credit."""
import argparse
import json
import pathlib
import sys

COVERAGE_STATEMENT = (
    'Phase A:26 selected criteria,25 applicable UNKNOWN plus1 unresolvedvisual applicability. '
    'Actual SFD same16WBS/4journey/5assurance leaves; derived crosswalk/36known obligations refine '
    'traceability, not accepted credit. Fullcatalogunassessed, scopePENDING.'
)

CANONICAL_SFD_LIMITATION_ID = 'canonical-sfd-1953z-blank-target'
# Re-exported from receipt_derivation; imported lazily to keep import side-effect free.
try:
    from receipt_derivation import CANONICAL_SFD_LIMITATION_ID as _RID
    CANONICAL_SFD_LIMITATION_ID = _RID
except Exception:
    pass


def build_scope_for_instance(i, m):
    return (
        'Mature browser/computer-use Phase A inventory; derived WBS '
        + ','.join(m['work_packages']) + '; R ' + ','.join(m['requirement_ids'])
        + '; obligations ' + ','.join(m['obligation_ids'])
        + '; canonical mapping raw/sfd-traceability.json'
    )


def rebind_instance_scope(i, m, binding):
    """Apply scope rebind to an instance and its binding dict; returns updated binding."""
    i['scope'] = build_scope_for_instance(i, m)
    binding['subject_scope'] = i['scope']
    binding['environment_ref'] = 'raw/subject-environment.json'
    return binding


def update_row_note(note, m):
    note['interpretation'] = (
        'Derived crosswalk: WBS ' + ','.join(m['work_packages'])
        + '; R ' + ','.join(m['requirement_ids'])
        + '. PhaseA unknown, unqualified binding; see raw/sfd-traceability.json.'
    )
    return note


def build_record(d, source_path, canonical_source_sha256):
    return {
        'canonical_sfd_snapshot_id': d['snapshot_id'],
        'canonical_sfd_path': 'reports/state-forward-v1/dossier.json',
        'canonical_source_sha256': canonical_source_sha256,
        'requirement_crosswalk': d['requirement_crosswalk'],
        'criterion_mapping': d['master_criterion_mapping'],
        'obligation_ids': [o['id'] for o in d['unfinished_obligations']],
        'governance': 'Derived PhaseA mappings; no taskregistry, instrumentqualification, scopeacceptance or productscore inferred.',
    }


def update_context_limitation(context):
    context['subject_identity']['limitation'] = (
        'Tool subject stays pinned; currentSFD includes later diagnostic evidence on different exactcandidate. '
        'No source/build identities merged into fullproduct proof.'
    )
    return context


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--kit', type=pathlib.Path, required=True)
    args = parser.parse_args()
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
    from receipt_derivation import CANONICAL_SFD_LIMITATION_ID, upsert_limitation
    sys.path.insert(0, str(args.kit / 'core-v1.0/tools'))
    import pep

    root = pathlib.Path(__file__).resolve().parents[1]
    base = root / 'reports/master-dossier-20261017'
    source = root / 'reports/state-forward-v1/dossier.json'
    d = json.loads(source.read_text())
    assignment = json.loads((base / 'assignment.json').read_text())
    assessment = json.loads((base / 'assessment.json').read_text())
    context = json.loads((base / 'dossier.json').read_text())

    # Actual owner roots remain PhaseA/proposed. Predicate set and denominator do not change.
    for i in assignment['instances']:
        m = d['master_criterion_mapping'][i['id']]
        scope = build_scope_for_instance(i, m)
        i['scope'] = scope
        binding_path = base / i['measurement_binding_ref']
        binding = json.loads(binding_path.read_text())
        binding['subject_scope'] = scope
        binding['environment_ref'] = 'raw/subject-environment.json'
        binding_path.write_text(json.dumps(binding, indent=2) + '\n')

    assignment['coverage_statement'] = COVERAGE_STATEMENT
    (base / 'assignment.json').write_text(json.dumps(assignment, indent=2) + '\n')
    ad = pep.file_digest(base / 'assignment.json')
    assessment['assignment_digest'] = ad
    assessment['coverage_limitations'] = upsert_limitation(
        assessment['coverage_limitations'], CANONICAL_SFD_LIMITATION_ID,
        'Canonical SFD1953Z records one real blanktarget attach subgoal; fullproduct criteria stillUNKNOWN; mappings sourced from sameSFD, not separateexecutionboard.')
    for path in (base / 'results').glob('*.json'):
        result = json.loads(path.read_text())
        result['assignment_digest'] = ad
        path.write_text(json.dumps(result, indent=2) + '\n')
    (base / 'assessment.json').write_text(json.dumps(assessment, indent=2) + '\n')

    record = build_record(d, source, pep.file_digest(source))
    (base / 'raw/sfd-traceability.json').write_text(json.dumps(record, indent=2) + '\n')

    context['subject_identity']['limitation'] = (
        'Tool subject stays pinned; currentSFD includes later diagnostic evidence on different exactcandidate. '
        'No source/build identities merged into fullproduct proof.'
    )
    for note in context['row_notes']:
        m = d['master_criterion_mapping'][note['instance_id']]
        note['interpretation'] = (
            'Derived crosswalk: WBS ' + ','.join(m['work_packages'])
            + '; R ' + ','.join(m['requirement_ids'])
            + '. PhaseA unknown, unqualified binding; see raw/sfd-traceability.json.'
        )
    (base / 'dossier.json').write_text(json.dumps(context, indent=2) + '\n')
    print(json.dumps({
        'status': 'REBOUND_PHASE_A_ONLY', 'criteria': len(assignment['instances']),
        'scope_review': assignment['scope_review_status'],
        'assignment_digest': ad, 'canonical_snapshot': d['snapshot_id']}))


if __name__ == '__main__':
    main()
