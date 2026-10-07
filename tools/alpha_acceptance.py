#!/usr/bin/env python3
"""Run protected integration scenarios against a real candidate driver, never a mock success.
No driver is supplied by this kit. --list documents ready assertions. A missing implementation exits 2.
"""
from __future__ import annotations
import argparse,json,sys,uuid,time
from pathlib import Path
from agentlib.core import ROOT,load,write,sha,now,check_lock,CheckError,canonical
from agentlib.protocol import Driver,assertion


def selected(corpus,packet=None,req=None,ids=None,profile=None):
    cases=corpus['cases'];known={c['id'] for c in cases}
    if profile:
        if profile not in corpus.get('profiles',{}):raise CheckError('Unknown integration profile')
        allowed=set(corpus['profiles'][profile]['case_ids']);cases=[c for c in cases if c['id'] in allowed]
        if ids and not set(ids).issubset(allowed):raise CheckError('Selected case is outside this phase profile; use all-planned for V2 migration')
    if ids and not set(ids).issubset(known):raise CheckError('Unknown case identifier')
    r=[c for c in cases if (not packet or c['packet']==packet) and (not req or req in c['requirements']) and (not ids or c['id'] in ids)]
    if not r:raise CheckError('No integration cases match selection; no empty green result')
    return r


def evaluate(cases,driver,fixture):
    rows=[]
    for c in cases:
        outcomes=[];status='PASS';reason=None
        try:
            reset=driver.call('reset',{'fixture':fixture,'fixture_id':c['setup'],'reset_external_effects':True})
            if reset['status']=='NOT_IMPLEMENTED':status='BLOCKED';reason='RESET_NOT_IMPLEMENTED'
            elif reset['status']!='OK':status='FAIL';reason='RESET_ERROR'
            elif reset['result'].get('isolated_test_environment') is not True or reset['result'].get('external_payments_enabled') is not False:status='FAIL';reason='UNSAFE_OR_UNDECLARED_TEST_ENVIRONMENT'
            if status=='PASS':
                for s in c['steps']:
                    r=driver.call(s['action'],s['params']) # No requirement, case ID, or expected assertion passed.
                    if r['status']=='NOT_IMPLEMENTED':status='BLOCKED';reason='ACTION_NOT_IMPLEMENTED';outcomes.append({'step':s['step_id'],'action':s['action'],'status':'BLOCKED'});break
                    if r['status']!='OK':status='FAIL';reason='DRIVER_ACTION_ERROR';outcomes.append({'step':s['step_id'],'action':s['action'],'status':'FAIL'});break
                    verdicts=[{'path':a['path'],'op':a['op'],'passed':assertion(r['result'],a)} for a in s['assertions']]
                    passed=all(x['passed'] for x in verdicts)
                    outcomes.append({'step':s['step_id'],'action':s['action'],'status':'PASS' if passed else 'FAIL','assertions':verdicts,'result_sha256':__import__('hashlib').sha256(canonical(r['result']).encode()).hexdigest()})
                    if not passed:status='FAIL';reason='ASSERTION_MISMATCH';break
        except (ValueError,OSError) as e:status='FAIL';reason=str(e)
        rows.append({'id':c['id'],'requirements':c['requirements'],'status':status,'reason':reason,'steps':outcomes})
        # Protocol errors cannot be safely resumed as another independent transaction stream.
        if reason and reason.startswith('DRIVER_'):
            for rest in cases[len(rows):]:rows.append({'id':rest['id'],'requirements':rest['requirements'],'status':'BLOCKED','reason':'DRIVER_UNAVAILABLE_AFTER_PROTOCOL_ERROR','steps':[]})
            break
    return rows


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--list',action='store_true');ap.add_argument('--packet');ap.add_argument('--requirement');ap.add_argument('--case',action='append',dest='cases')
    ap.add_argument('--driver',help='JSON file: {"argv":[...],"implementation_root":"...","mode":"real_services"|"in_memory"}; argv is executed without a shell')
    ap.add_argument('--profile',choices=['founder-alpha','all-planned'],default='founder-alpha');ap.add_argument('--out');ap.add_argument('--timeout',type=float,default=10);a=ap.parse_args()
    if not 0.1<=a.timeout<=120:ap.error('Timeout must be within 0.1..120 seconds')
    guarded_paths=['agent/alpha_scenarios.json','agent/baseline.lock.json','behavior/oracle.lock.json','tools/alpha_acceptance.py','tools/agentlib/core.py','tools/agentlib/protocol.py']
    guarded_inputs={rel:sha(ROOT/rel) for rel in guarded_paths if (ROOT/rel).is_file()}
    corpus=load(ROOT/'agent/alpha_scenarios.json');fixture=load(ROOT/corpus['fixture'])
    guarded_inputs[corpus['fixture']]=sha(ROOT/corpus['fixture'])
    try:
        cases=selected(corpus,a.packet,a.requirement,a.cases,a.profile)
        for lock in ['behavior/oracle.lock.json','agent/baseline.lock.json']:
            if not (ROOT/lock).exists():raise CheckError('Missing protected baseline '+lock)
            if check_lock(ROOT,lock):raise CheckError('Protected baseline changed: '+lock)
    except CheckError as e:print(json.dumps({'status':'BLOCKED','reason':str(e)}));return 2
    if a.list:
        print(json.dumps({'status':'READY_TO_IMPLEMENT_DRIVER','profile':a.profile,'cases':[{k:c[k] for k in ['id','title','packet','requirements','product_phase']} for c in cases],'assertions':sum(len(s['assertions']) for c in cases for s in c['steps']),'readiness':'A complete scenario is not an executed integration. No production authorization.'},indent=2));return 0
    stamp=__import__('datetime').datetime.now(__import__('datetime').timezone.utc).strftime('%Y%m%dT%H%M%SZ')+'-'+uuid.uuid4().hex[:8]
    out=Path(a.out).resolve() if a.out else ROOT/'.agent-runs'/('alpha-'+stamp);out.mkdir(parents=True,exist_ok=False)
    start=now();rows=[];mode=None;driver_hash=None;implementation_files={};implementation_changed=False
    if not a.driver:
        rows=[{'id':c['id'],'requirements':c['requirements'],'status':'BLOCKED','reason':'MISSING_IMPLEMENTATION_DRIVER','steps':[]} for c in cases]
    else:
        config_path=Path(a.driver).resolve();config=load(config_path);argv=config.get('argv');mode=config.get('mode')
        if not isinstance(argv,list) or not argv or not all(isinstance(s,str) and s for s in argv) or mode not in ['real_services','in_memory']:
            raise CheckError('Invalid driver config')
        cwd=Path(config.get('implementation_root','.'));cwd=cwd if cwd.is_absolute() else config_path.parent/cwd;cwd=cwd.resolve()
        if not cwd.is_dir():raise CheckError('Missing candidate implementation_root')
        driver_hash=sha(config_path)
        files=config.get('source_files')
        if not isinstance(files,list) or not files or not all(isinstance(f,str) and f for f in files):raise CheckError('source_files must declare driver and candidate implementation inputs; no config-only evidence hash')
        from agentlib.core import contained
        implementation_files={f:sha(contained(cwd,f)) for f in files}
        with Driver(argv,cwd,out/'driver.stderr.log',a.timeout) as d:rows=evaluate(cases,d,fixture)
        implementation_changed=any(sha(contained(cwd,f))!=h for f,h in implementation_files.items())
    if any(not (ROOT/rel).is_file() or sha(ROOT/rel)!=h for rel,h in guarded_inputs.items()):
        rows.append({'id':'acceptance-input-stability','requirements':[],'status':'FAIL','reason':'Protected acceptance or verifier inputs changed during the run','steps':[]})
    if implementation_changed:
        rows.append({'id':'driver-input-stability','requirements':[],'status':'FAIL','reason':'Candidate implementation changed during integration run','steps':[]})
    fail=sum(r['status']=='FAIL' for r in rows);blocked=sum(r['status']=='BLOCKED' for r in rows);passed=sum(r['status']=='PASS' for r in rows)
    result='FAIL' if fail else 'BLOCKED' if blocked else 'PASS_SCOPED_DRIVER'
    record={'schema_version':'SH-RUN-1','suite':'alpha','profile':a.profile,'acceptance_inputs':guarded_inputs,'implementation_files':implementation_files,'started_at':start,'ended_at':now(),'result':result,'mode':mode,'driver_config_sha256':driver_hash,'scenario_sha256':guarded_inputs['agent/alpha_scenarios.json'],'fixture_sha256':guarded_inputs[corpus['fixture']],'passed':passed,'failed':fail,'blocked':blocked,'total':len(rows),'results':rows,'release_status':'BLOCKED','qualification_limit':'Self-declared driver mode is not proof. Real-service receipts require independent database/provider, actual-host, rights and device evidence. This is not release approval.','privacy':'No complete driver responses are echoed; synthetic result hashes and assertion locations retained. Review stderr before sharing.'}
    write(out/'result.json',record);print(json.dumps({'result':result,'passed':passed,'failed':fail,'blocked':blocked,'out':str(out/'result.json'),'release':'BLOCKED'},indent=2));return 0 if result=='PASS_SCOPED_DRIVER' else 1 if fail else 2
if __name__=='__main__':
    try:raise SystemExit(main())
    except (ValueError,OSError) as e:print(json.dumps({'result':'BLOCKED','reason':str(e)}));raise SystemExit(2)
