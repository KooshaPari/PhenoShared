#!/usr/bin/env python3
"""Targeted real-code mutation sensitivity. Mutants live only in temporary copies.
Compilation errors, missing labels and runtime infrastructure failures do not count as killed behavior mutants.
"""
from __future__ import annotations
import argparse,json,sys,tempfile,uuid,datetime
from pathlib import Path
from agentlib.core import *
from agent_check import snapshot,locked,SPECS,needs,verify_input_symlinks

def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--out');a=ap.parse_args()
 if locked(ROOT):raise CheckError('Protected input drift')
 config=load(ROOT/'agent/mutation_targets.json');manifest=load(ROOT/'agent/suite_manifest.json');tools,missing=needs(['domain','parity','acceptance'],ROOT)
 if missing:raise CheckError('Missing '+', '.join(missing))
 stamp=datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')+'-'+uuid.uuid4().hex[:8]
 out=Path(a.out).resolve() if a.out else ROOT/'.agent-runs'/('mutation-'+stamp);out.mkdir(parents=True,exist_ok=False);rows=[];before=inventory(ROOT);verify_input_symlinks(ROOT)
 with tempfile.TemporaryDirectory(prefix='shopping-home-mutants-') as tmp:
  work=Path(tmp)/'kit';work.mkdir();snapshot(ROOT,work);env=clean_env();env['PATH']=str(Path(tools['tsc']).parent)+__import__('os').pathsep+env['PATH']
  baseline=run_process(['node','scripts/build.mjs'],work/'prototype',out/'baseline-build.log',120,env)
  if baseline['status']!='PASS':raise CheckError('Baseline does not build')
  for suite in ['domain','parity','acceptance']:
   cmd,cwd,receipt=SPECS[suite];run=run_process(cmd,work/cwd,out/('baseline-'+suite+'.log'),120,env)
   if run['status']!='PASS' or receipt_verdict(load(work/receipt),manifest[suite]['required_ids'],manifest[suite].get('allowed_deferred',[]))!='PASS':raise CheckError('Mutation sensitivity requires a passing unmutated baseline')
  for c in config['cases']:
   p=contained(work,c['path']);original=p.read_text();r={'id':c['id'],'path':c['path'],'requirements':c['requirements'],'status':'BLOCKED','baseline_source_sha256':__import__('hashlib').sha256(original.encode()).hexdigest()}
   if original.count(c['before'])!=1:r['reason']='MUTATION_TARGET_DRIFT';rows.append(r);continue
   try:
    p.write_text(original.replace(c['before'],c['after'],1));r['mutant_source_sha256']=sha(p)
    b=run_process(['node','scripts/build.mjs'],work/'prototype',out/(c['id']+'-build.log'),120,env)
    if b['status']!='PASS':r['reason']='INVALID_MUTANT_BUILD';rows.append(r);continue
    cmd,cwd,receipt=SPECS[c['suite']];(work/receipt).unlink(missing_ok=True)
    run=run_process(cmd,work/cwd,out/(c['id']+'-test.log'),120,env)
    if not (work/receipt).is_file():r['reason']='NO_COMPLETE_BEHAVIOR_RECEIPT';rows.append(r);continue
    report=load(work/receipt);write(out/(c['id']+'.json'),report)
    ids={x['id'] for x in report['results']};fail=[x['id'] for x in report['results'] if x.get('passed') is False or x.get('status')=='FAIL']
    required=manifest[c['suite']]['required_ids']
    if not set(required).issubset(ids):r['reason']='INCOMPLETE_SUITE'
    elif fail and run.get('exit_code')==1 and (not c['required_failure'] or c['required_failure'] in fail):r.update(status='KILLED_BY_BEHAVIOR_TEST',failing_cases=fail)
    elif run.get('exit_code')==0 and not fail:r.update(status='SURVIVED',reason='Known prohibited mutation escaped selected suite')
    else:r['reason']='FAILURE_NOT_BOUND_TO_EXPECTED_BEHAVIOR'
   finally:p.write_text(original)
   rows.append(r)
 verdict='PASS_SENSITIVITY' if all(x['status']=='KILLED_BY_BEHAVIOR_TEST' for x in rows) else 'FAIL' if any(x['status']=='SURVIVED' for x in rows) else 'BLOCKED'
 if inventory(ROOT)!=before:verdict='FAIL';rows.append({'id':'input-stability','status':'FAIL'})
 result={'version':config['version'],'run_at':now(),'result':verdict,'input_digest':digest_files(before),'scope':config['scope'],'results':rows,'killed':sum(x['status']=='KILLED_BY_BEHAVIOR_TEST' for x in rows),'total':len(config['cases']),'release_status':'BLOCKED','independent_review':False};write(out/'result.json',result);print(json.dumps(result,indent=2));print('Evidence: '+str(out/'result.json'));return 0 if verdict=='PASS_SENSITIVITY' else 1 if verdict=='FAIL' else 2
if __name__=='__main__':
 try:raise SystemExit(main())
 except (ValueError,OSError) as e:print(json.dumps({'result':'BLOCKED','reason':str(e)}));raise SystemExit(2)
