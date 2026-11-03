#!/usr/bin/env python3
"""Create a Phase A owner dossier against the actual retained Master Kit."""
import argparse
import datetime
import hashlib
import json
import pathlib
import shutil
import sys

EXTRA_CRITERION_IDS = [
    'PEP-03-03-05', 'PEP-04-04-07', 'PEP-06-02-04', 'PEP-06-03-08',
    'PEP-06-03-09', 'PEP-14-03-04', 'PEP-14-03-05', 'PEP-04-06-02',
]

STATUS = 'OPERATIONAL'
REV = 'fab84a2594250c17ecbd695520b63b3a59014702'
AUDIT_TOOL_SOURCE_SHA256 = '5b606838843d6204926a1ee2b2dd60d8416651375529913ee4a79dd024361b64'
ORIGINAL_ARCHIVE_SHA256 = '78eb3058299be2df0a259b49d0e318b1c6ece3b2d34ca9c99dd572f436ac7fe6'

COVERAGE_STATEMENT = (
    'Phase A:26 selected criteria across18 domains plus explicit recovery/security/artifact '
    'obligations. Remaining catalog unassessed. SFD W01-W16/R01-R15 mapping separately retains '
    'complete known project scope. No accepted scope lock or product credit.'
)

INVENTORY_ITEMS = [
    ('Runtime', 'Owned sandboxed tasks and recovery'),
    ('Auth/broker', 'Private sessions, enforceable leases and profiles'),
    ('Artifacts', 'Independent truth, atomic outputs and retention'),
    ('Cost/capacity', 'Wholeworker/shared overhead, modelcost and soaks'),
    ('Workflow/native', 'Changedinput replay and permitted native transitions'),
    ('Delivery', 'Owned maintained interface and real user outcome'),
]


def select_criteria(cat, extra_ids=None):
    """Select one criterion per domain, then append de-duplicated extras."""
    if extra_ids is None:
        extra_ids = EXTRA_CRITERION_IDS
    selected = []
    for domain in cat['domains']:
        selected.append(next(x for x in cat['criteria'] if x['domain_id'] == domain['id']))
    for cid in extra_ids:
        x = next(x for x in cat['criteria'] if x['id'] == cid)
        if x not in selected:
            selected.append(x)
    return selected


def applicability_for(domain_id):
    """Return (applicability, reason) for a criterion's domain."""
    if domain_id == 'D11':
        return ('UNRESOLVED',
                'Visual qualification constrained by no-capture policy; applicability requires review')
    return ('APPLICABLE',
            'Mature browser product has this assurance obligation; no completion evidence is inferred')


def build_subject(now):
    return {
        'subject_id': 'browser-computer-use-full-intent',
        'source_revision': REV,
        'repository': 'KooshaPari/phenoreg-browser-audit',
        'platform_source_revision': None,
        'identity_method': 'Audit source commit plus portable archive/evidence hashes, not adopted platform source',
        'audit_tool_source_sha256': AUDIT_TOOL_SOURCE_SHA256,
        'original_archive_sha256': ORIGINAL_ARCHIVE_SHA256,
        'boundary': 'Full accepted browser/computer-use intent; this owner package is Phase A inventory, not mature-product qualification',
        'observed_at': now,
    }


def build_binding(iid, c, subject_boundary, now, status):
    return dict(
        kind='measurement-binding', schema_version='1.0.0', id='MB-' + iid,
        record_status=status, created_at=now, criterion_id=c['id'],
        instance_id=iid, subject_scope=subject_boundary, modality=c['modality'],
        method='Proposed unqualified instrument: ' + c['procedure'],
        expected_behavior=c['predicate'],
        units_or_anchors='Exact subject, required negative controls and independent semantic review; no score threshold invented',
        environment_ref='raw/subject-environment.json', fixtures=[],
        positive_control=c['positive_control'], negative_control=c['negative_control'],
        qualification_refs=[], resource_limit='Offline owner-record review only; no live browser or new external action authorized by package',
        side_effects=['Local generated dossier files only'],
        authority_ref='raw/authority-and-intent.json',
        freshness_rule='Invalidate dependent conclusions on subject/oracle/config changes; no accepted result yet',
        evidence_requirements=c['evidence_requirements'])


def make_instance_and_binding(n, c, subject_boundary, now, status):
    iid = 'B-I%02d' % n
    applicability, reason = applicability_for(c['domain_id'])
    rel = 'measurement-bindings/%s.json' % iid
    instance = dict(
        id=iid, criterion_id=c['id'], criterion_revision=c['revision'],
        obligation_key=c['id'] + '@browser-full-intent', scope=subject_boundary,
        applicability=applicability, applicability_reason=reason,
        applicability_decision_ref=None, weight=1, mandatory=True,
        measurement_binding_ref=rel)
    binding = build_binding(iid, c, subject_boundary, now, status)
    return instance, binding, iid, rel


def build_evidence(n, subject_digest, now, name, digest):
    eid = 'B-E%02d' % n
    return eid, dict(
        kind='evidence', schema_version='1.0.0', id=eid,
        subject_digest=subject_digest, path='raw/' + name, digest=digest,
        observed_at=now, sensitivity='PRIVATE', role='OBSERVATION',
        origin='LOCAL_OBSERVATION',
        summary='Portable preserved local record; reports historical observations, not current browser acceptance')


def build_result(i, c, assignment_id, epoch_id, subject_digest, now, ad, evaluator_digest):
    rid = 'B-R-' + i['id']
    return dict(
        kind='result', schema_version='1.0.0', id=rid, instance_id=i['id'],
        criterion_id=c['id'], assignment_id=assignment_id, epoch_id=epoch_id,
        subject_digest=subject_digest, execution='NOT_STARTED', verdict='UNKNOWN',
        evidence_state='MISSING', review_status='PROPOSED', observed_at=now,
        expires_at=None, evidence_ids=[], qualification_ids=[],
        evaluator_id='phase-a-owner-inventory', evaluator_digest=evaluator_digest,
        observation=dict(
            summary='Criterion identified and unqualified binding proposed; exact product predicate has not been evaluated',
            assertions_executed=0, modality=c['modality']),
        supersedes=[], assignment_digest=ad)


def build_row_note(i, c):
    return dict(
        instance_id=i['id'], title=c['predicate'],
        interpretation='Applicable product obligation with no qualified executed measurement; visualscope unresolved where noted',
        next_action='Execute and independently qualify exactpositive/negative controls before acceptance')


def build_inventory():
    return [
        dict(id='INV-' + str(n), item=key, declared=val,
             observed_or_assumed='Known planned obligation; runtime acceptance unproved',
             evidence_basis='raw/source-baseline.json and SFD source-lock; source limits retained',
             gap='See exactgap records and WBS oracles in SFD docket')
        for n, (key, val) in enumerate(INVENTORY_ITEMS, 1)
    ]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--kit', type=pathlib.Path, required=True)
    args = parser.parse_args()
    kit = args.kit.resolve()
    sys.path.insert(0, str(kit / 'core-v1.0/tools'))
    import pep

    root = pathlib.Path(__file__).resolve().parents[1]
    base = root / 'reports/master-dossier-20261017'
    base.mkdir(exist_ok=False)

    def put(path, value):
        f = base / path
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(json.dumps(value, indent=2) + '\n')

    now = datetime.datetime.now(datetime.timezone.utc).isoformat()
    status = STATUS
    subject = build_subject(now)
    put(pathlib.Path('subject.json'), subject)
    sd = pep.value_digest(subject)

    cat = pep.load_json(kit / 'core-v1.0/catalog/catalog.json')
    selected = select_criteria(cat)

    extra = EXTRA_CRITERION_IDS
    # select_criteria already handles extras via default; ensure explicit list used
    selected = select_criteria(cat, extra)

    assignment = pep.load_json(kit / 'master/blank-assessment/assignment.json')
    assignment.update(
        id='BROWSER-ASSIGNMENT-20261017', record_status=status,
        epoch_id='browser-full-intent-20261017-v1', status='PROPOSED',
        subject_id=subject['subject_id'], subject_digest=sd,
        mandate_ref='raw/authority-and-intent.json', intent_ref='raw/authority-and-intent.json',
        catalog_digest=pep.file_digest(kit / 'core-v1.0/catalog/catalog.json'),
        profile_id='browser-full-intent-discovery',
        coverage_statement=COVERAGE_STATEMENT, created_at=now,
        scope_review_status='PENDING', scope_review_ref=None, instances=[], gates=[])

    for n, c in enumerate(selected, 1):
        instance, binding, iid, rel = make_instance_and_binding(
            n, c, subject['boundary'], now, status)
        assignment['instances'].append(instance)
        put(pathlib.Path(rel), binding)

    put(pathlib.Path('assignment.json'), assignment)
    ad = pep.file_digest(base / 'assignment.json')

    assessment = pep.load_json(kit / 'master/blank-assessment/assessment.json')
    assessment.update(
        id='BROWSER-ASSESSMENT-20261017', record_status=status,
        assignment_id=assignment['id'], epoch_id=assignment['epoch_id'],
        subject_digest=sd, catalog_digest=assignment['catalog_digest'],
        as_of=now, result_ids=[], evidence_ids=[], qualification_ids=[],
        coverage_limitations=[
            'Real Phase A inventory; no accepted instrument qualifications or product maturity credit.',
            'Whole catalog not evaluated.26selected criteria are assurance decomposition, not extra WBS outcomes.',
            'Earlier source baseline17-test narrative superseded by published21-test exactsubject receipt.',
            'AgilePlus unavailable, Tracera NOT_INSPECTED; no remote tracking receipts.',
        ],
        registration_state='NOT_REQUESTED', assignment_digest=ad)

    raw = {
        'authority': 'Direct operator full-project assessment/completion request2026-10-17 plus no-capture policy; root assigned this audit/docset lane',
        'intent': 'Local isolated browser/computer tasks, private auth, profiles/leases, verified durable artifacts, inference/resource savings and usable maintained delivery',
        'non_goals': ['No platform adoption inferred', 'No new live action from dossier', 'No upstream publishing'],
        'scope': 'All known W01-W16 and R01-R15; exactsource inventory limitations preserved',
    }
    put(pathlib.Path('raw/authority-and-intent.json'), raw)
    put(pathlib.Path('raw/subject-environment.json'), {
        'host': 'macOS local16GB workstation; small file/PDF work',
        'browser_environment': 'Historical Fedora WSL2; not freshly exercised by dossier lane',
        'tracking': 'AgilePlus endpoint refused; no receipt',
        'capture': 'Forbidden; static document file rasterization only'})

    rawfiles = [
        ('source-baseline.json', pathlib.Path('/Users/kooshapari/Downloads/browser-project-baseline-observations-20261017.json')),
        ('evidence-cli-result.json', pathlib.Path('/Users/kooshapari/Downloads/browser-project-offline-evidence-audit-20261017.json')),
        ('line-coverage.json', pathlib.Path('/Users/kooshapari/Downloads/browser-evidence-line-coverage-20261017.json')),
        ('docket-source-lock.json', root / 'reports/state-forward-v1/source-lock.json'),
    ]
    for n, (name, source) in enumerate(rawfiles, 1):
        shutil.copyfile(source, base / 'raw' / name)
        eid, ev = build_evidence(n, sd, now, name, pep.file_digest(base / 'raw' / name))
        put(pathlib.Path('evidence') / (eid + '.json'), ev)
        assessment['evidence_ids'].append(eid)

    evaluator_digest = pep.file_digest(pathlib.Path(__file__))
    for i, c in zip(assignment['instances'], selected):
        rid = 'B-R-' + i['id']
        res = build_result(i, c, assignment['id'], assignment['epoch_id'], sd, now, ad, evaluator_digest)
        put(pathlib.Path('results') / (rid + '.json'), res)
        assessment['result_ids'].append(rid)

    put(pathlib.Path('assessment.json'), assessment)

    d = pep.load_json(kit / 'master/blank-assessment/dossier.json')
    d.update(
        id='BROWSER-DOSSIER-20261017', record_status=status,
        example_class='REAL_ASSESSMENT', title='Browser / Computer Use - owner Assessment Dossier',
        subtitle='Phase A inventory against retained Master Assessment Kit; no product acceptance',
        purpose='Bind real subject, portable evidence and selected obligations without inventing completion',
        boundary=subject['boundary'], beneficiary='KooshaPari operator and implementation owners',
        authorship='AGENT_DERIVED', intent_status='Direct intent known; exact implementation owner/name unresolved',
        genesis_rationale='Original qualification effort; private audit repository explicitly authorized; no fork adopted',
        alternatives=['Adopt existing browser adapter and owned control layer',
                      'Reuse named existing project after exact ownership decision',
                      'Managed alternative after measured costs; current pricing not evaluated',
                      'No new platform until useful task proof'],
        authority=raw['authority'], non_goals=raw['non_goals'],
        subject_identity={'source_revision': REV, 'identity_method': subject['identity_method'],
                         'limitation': 'Audittool source pinned; mature platform canonicalsource not yet selected'},
        inventory=build_inventory(),
        maturity={'scenario_or_scoped_label': 'PHASE_A_INVENTORY_UNQUALIFIED',
                  'claim_limit': 'Package consistency only; zero accepted product result; SFD full known goals preserved',
                  'axes': [], 'value_evidence': 'No actual user acceptance observed'},
        finding_ids=[], decision_ids=[], semantic_reviews=[],
        next_action='Qualify instruments and obtain exactowned runtime/consumer evidence before locking selected scope',
        stop_condition='No product completion claim without actual accepted predicate evidence and userusable journey',
        restart_packet={'accepted_baseline': 'No accepted scoring baseline; full intent preserved in SFD',
                        'failed_hypotheses': ['No-URL open triggers local relaunch; pin-tab withoutbinding adds target'],
                        'next_reproduction': 'Correcttargetbinding candidate plus independent review; separate permitted runtime evidence',
                        'budget_and_permissions': 'Offline package only; actual authority lives with directoperator instructions'},
        lineage={'previous_dossier_id': None, 'change_class': 'INITIAL_OWNER_INVENTORY',
                 'description': 'First actual MasterKit-shaped owner package for this subject'},
        provenance_notice='Real source inventory with UNKNOWN proposed results; no fictional kitexample scores or qualifications imported.',
        row_notes=[build_row_note(i, c) for i, c in zip(assignment['instances'], selected)])
    put(pathlib.Path('dossier.json'), d)
    print(json.dumps({'owner_package': str(base), 'instances': len(selected), 'evidence': len(rawfiles), 'accepted': 0}))


if __name__ == '__main__':
    main()
