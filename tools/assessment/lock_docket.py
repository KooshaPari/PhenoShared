#!/usr/bin/env python3
"""Bind generated SFD and retained Master Kit record roles to owner JSON.

Requires an explicitly pinned local Master Kit and SFD reference checkout.
No engine registration, product execution or acceptance is performed.
"""
import argparse
import hashlib
import json
from pathlib import Path
import jsonschema


def write(path,value):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(value,indent=2,ensure_ascii=True)+'\n')


def digest(path):return 'sha256:'+hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--records',type=Path,required=True)
    p.add_argument('--master',type=Path,required=True)
    p.add_argument('--sfd',type=Path,required=True)
    a=p.parse_args();d=a.records.parent;r=json.loads(a.records.read_text());core=a.master/'core-v1.0'
    write(d/'dossier.json',r['dossier_context'])
    write(d/'subject.json',r['subject']);subject_digest='sha256:'+hashlib.sha256(json.dumps(r['subject'],sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()
    catalog=core/'catalog/catalog.json'; cats={c['id']:c for c in json.loads(catalog.read_text())['criteria']}
    criterion_ids=['PEP-05-01-01','PEP-05-01-04','PEP-03-03-06','PEP-14-02-01']
    titles=['Representative Mac existing-session journey','Invalid credentials deny data','Restart preserves required history and identity','Deployed artifact matches intended source']
    instances=[]
    for n,cid in enumerate(criterion_ids,1):
        iid=f'HD-I{n:02}';c=cats[cid]
        instances.append({'id':iid,'criterion_id':cid,'criterion_revision':c['revision'],'obligation_key':cid,'scope':titles[n-1],'applicability':'APPLICABLE','applicability_reason':'Known contract-required critical gate; scope proposal awaits independent assessment review.','applicability_decision_ref':None,'weight':1,'mandatory':True,'measurement_binding_ref':f'measurement-bindings/HD-MB{n:02}.json'})
        binding={'kind':'measurement-binding','schema_version':'1.0.0','id':f'HD-MB{n:02}','record_status':'OPERATIONAL','created_at':r['as_of'],'criterion_id':cid,'instance_id':iid,'subject_scope':titles[n-1],'modality':'DYNAMIC','method':'Execute exact app/bridge/adapter isolated journey; method proposed and NOT_RUN for this assessment.','expected_behavior':titles[n-1],'units_or_anchors':'Whole consumer outcome with identity and durable output','environment_ref':'subject.json','fixtures':[],'positive_control':'Known legitimate paired session completes exact selected journey.','negative_control':'Invalid credentials, identity mismatch or interrupted connection fail closed without duplicate mutation.','qualification_refs':[],'resource_limit':'No paid model prompts, no capture, isolated owned data, max2buildjobs.','side_effects':['Future execution may create isolated qualification output; no product effect executed by this binding generator.'],'authority_ref':'records.json authority.direct_user','freshness_rule':'Relevant source/artifact/config change requires impact revalidation.','evidence_requirements':['Exact source, artifact, adapter and environment identity; positive+negative raw receipts and independent review.']}
        write(d/f'measurement-bindings/HD-MB{n:02}.json',binding)
    assignment={'kind':'assignment','schema_version':'1.0.0','id':'HD-A-20261017','record_status':'OPERATIONAL','epoch_id':'HD-EPOCH-KNOWN-v1','status':'PROPOSED','subject_id':r['subject']['id'],'subject_digest':subject_digest,'mandate_ref':'records.json authority.direct_user','intent_ref':'records.json goals','catalog_digest':digest(catalog),'profile_id':'desktop','coverage_statement':'4 selected critical predicates from retained catalog;15known goal branches and6surfaces in supplemental records. Other catalog obligations unassessed, not excluded.','created_at':r['as_of'],'scope_review_status':'PENDING','scope_review_ref':None,'instances':instances,'gates':[{'id':'HD-CORE-DELIVERY','required_instance_ids':[i['id']for i in instances]}]}
    write(d/'assignment.json',assignment);ad=digest(d/'assignment.json');results=[]
    for n,i in enumerate(instances,1):
        result={'kind':'result','schema_version':'1.0.0','id':f'HD-R{n:02}','instance_id':i['id'],'criterion_id':i['criterion_id'],'assignment_id':assignment['id'],'epoch_id':assignment['epoch_id'],'subject_digest':subject_digest,'execution':'NOT_STARTED','verdict':'UNKNOWN','evidence_state':'MISSING','review_status':'PROPOSED','observed_at':r['as_of'],'expires_at':None,'evidence_ids':[],'qualification_ids':[],'evaluator_id':'HarnessDesk-docket-source-adapter/1.0.0-NOT_EXECUTED','evaluator_digest':digest(Path(__file__)),'observation':{'summary':'Whole predicate not executed/accepted on this exact subject. Source/build/fixture reports remain separately classified in records.json.','assertions_executed':None,'modality':'DYNAMIC'},'supersedes':[],'assignment_digest':ad}
        write(d/f'results/HD-R{n:02}.json',result);results.append(result['id'])
    assessment={'kind':'assessment','schema_version':'1.0.0','id':'HD-ASSESSMENT-20261017','record_status':'OPERATIONAL','assignment_id':assignment['id'],'epoch_id':assignment['epoch_id'],'subject_digest':subject_digest,'catalog_digest':digest(catalog),'as_of':r['as_of'],'result_ids':results,'evidence_ids':[],'qualification_ids':[],'coverage_limitations':r['limitations'],'registration_state':'PENDING','assignment_digest':ad}
    write(d/'assessment.json',assessment)
    evidence=[{k:e[k]for k in ['id','kind','subject_id','observed_at','valid_until','locator','sha256']}for e in r['evidence']]
    leaves=[{'id':g['id']+'-engineering','title':g['title'],'axis':'engineering','weight':1,'applicability':'APPLICABLE','exclusion_authority':None,'status':'UNKNOWN','review':'PROPOSED','critical':True,'evidence_ids':['E-INTENT']}for g in r['goals']]
    for j in r['journeys']:leaves.append({'id':j['id']+'-usable','title':j['surface'],'axis':'usable','weight':1,'applicability':'APPLICABLE','exclusion_authority':None,'status':'NOT_RUN','review':'PROPOSED','critical':True,'evidence_ids':[]})
    for i in instances:leaves.append({'id':i['id']+'-assurance','title':i['scope'],'axis':'assurance','weight':1,'applicability':'APPLICABLE','exclusion_authority':None,'status':'NOT_RUN','review':'PROPOSED','critical':True,'evidence_ids':[]})
    snapshot={'schema_version':'1.0.0','record_class':'OPERATIONAL','snapshot_id':r['snapshot_id'],'previous_snapshot_id':r['previous_snapshot_id'],'product_id':'HarnessDesk','subject_id':r['subject']['id'],'baseline_id':r['baseline_id'],'as_of':r['as_of'],'evidence':evidence,'leaves':leaves,'limitations':r['limitations']}
    write(d/'snapshot.json',snapshot)
    schemas=d/'schemas';schemas.mkdir(exist_ok=True)
    for name in ['assignment','assessment','result','measurement-binding']:
        target=schemas/(name+'.schema.json');target.write_bytes((core/'schemas'/(name+'.schema.json')).read_bytes())
    (schemas/'snapshot.schema.json').write_bytes((a.sfd/'schemas/snapshot.schema.json').read_bytes())
    for name in ['assignment','assessment','snapshot']:
        jsonschema.validate(json.loads((d/(name+'.json')).read_text()),json.loads((schemas/(name+'.schema.json')).read_text()))
    for folder,name in [('results','result'),('measurement-bindings','measurement-binding')]:
        for f in (d/folder).glob('*.json'):jsonschema.validate(json.loads(f.read_text()),json.loads((schemas/(name+'.schema.json')).read_text()))
    write(d/'INTEGRATION.json',{'AgilePlus':{'state':'SPECIFIED_LOCAL','engine_ids':r.get('tracking'),'reason':'Actual local CLI specify/list receipt; not completed/governance/remote-engine acceptance.'},'Tracera':{'state':'PENDING','trace_ids':None},'identity_locks':{'subject_value_digest':subject_digest,'assignment_file_digest':ad,'catalog_file_digest':digest(catalog)},'qualifications':{'state':'NONE_CLAIMED','ids':[]},'source_roles':'records.json canonical owner explanation; subject/assignment/assessment/results/snapshot are generated locked roles, not independently edited truth.','kernel':'Run retained pep.py summarize on this folder with exact catalog to verify core consistency.'})
    print('Validated5snapshot/root schemas,4result,4binding records; no acceptance granted.')
if __name__=='__main__':main()
