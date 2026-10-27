#!/usr/bin/env python3
"""Rebind Phase A MasterKit context to canonical SFD traceability, without score credit."""
import argparse,json,pathlib,sys
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent));from receipt_derivation import CANONICAL_SFD_LIMITATION_ID,upsert_limitation
p=argparse.ArgumentParser();p.add_argument('--kit',type=pathlib.Path,required=True);a=p.parse_args();sys.path.insert(0,str(a.kit/'core-v1.0/tools'));import pep
r=pathlib.Path(__file__).resolve().parents[1];base=r/'reports/master-dossier-20261017';source=r/'reports/state-forward-v1/dossier.json';d=json.loads(source.read_text());assignment=json.loads((base/'assignment.json').read_text());assessment=json.loads((base/'assessment.json').read_text());context=json.loads((base/'dossier.json').read_text())
# Actual owner roots remain PhaseA/proposed. Predicate set and denominator do not change.
for i in assignment['instances']:
 m=d['master_criterion_mapping'][i['id']];i['scope']='Mature browser/computer-use Phase A inventory; derived WBS '+','.join(m['work_packages'])+'; R '+','.join(m['requirement_ids'])+'; obligations '+','.join(m['obligation_ids'])+'; canonical mapping raw/sfd-traceability.json'
 bindingpath=base/i['measurement_binding_ref'];binding=json.loads(bindingpath.read_text());binding['subject_scope']=i['scope'];binding['environment_ref']='raw/subject-environment.json';bindingpath.write_text(json.dumps(binding,indent=2)+'\n')
assignment['coverage_statement']='Phase A:26 selected criteria,25 applicable UNKNOWN plus1 unresolvedvisual applicability. Actual SFD same16WBS/4journey/5assurance leaves; derived crosswalk/36known obligations refine traceability, not accepted credit. Fullcatalogunassessed, scopePENDING.'
(base/'assignment.json').write_text(json.dumps(assignment,indent=2)+'\n');ad=pep.file_digest(base/'assignment.json');assessment['assignment_digest']=ad;assessment['coverage_limitations']=upsert_limitation(assessment['coverage_limitations'],CANONICAL_SFD_LIMITATION_ID,'Canonical SFD1953Z records one real blanktarget attach subgoal; fullproduct criteria stillUNKNOWN; mappings sourced from sameSFD, not separateexecutionboard.')
for path in (base/'results').glob('*.json'):
 result=json.loads(path.read_text());result['assignment_digest']=ad;path.write_text(json.dumps(result,indent=2)+'\n')
(base/'assessment.json').write_text(json.dumps(assessment,indent=2)+'\n')
record={'canonical_sfd_snapshot_id':d['snapshot_id'],'canonical_sfd_path':'reports/state-forward-v1/dossier.json','canonical_source_sha256':pep.file_digest(source),'requirement_crosswalk':d['requirement_crosswalk'],'criterion_mapping':d['master_criterion_mapping'],'obligation_ids':[o['id']for o in d['unfinished_obligations']],'governance':'Derived PhaseA mappings; no taskregistry, instrumentqualification, scopeacceptance or productscore inferred.'}
(base/'raw/sfd-traceability.json').write_text(json.dumps(record,indent=2)+'\n')
context['subject_identity']['limitation']='Tool subject stays pinned; currentSFD includes later diagnostic evidence on different exactcandidate. No source/build identities merged into fullproduct proof.'
for note in context['row_notes']:
 m=d['master_criterion_mapping'][note['instance_id']];note['interpretation']='Derived crosswalk: WBS '+','.join(m['work_packages'])+'; R '+','.join(m['requirement_ids'])+'. PhaseA unknown, unqualified binding; see raw/sfd-traceability.json.'
(base/'dossier.json').write_text(json.dumps(context,indent=2)+'\n')
print(json.dumps({'status':'REBOUND_PHASE_A_ONLY','criteria':len(assignment['instances']),'scope_review':assignment['scope_review_status'],'assignment_digest':ad,'canonical_snapshot':d['snapshot_id']}))
