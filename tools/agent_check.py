#!/usr/bin/env python3
"""Fresh, scoped feedback for Shopping Home coding agents. No automatic install, live network or release approval.
Run from any directory. All builds/test outputs go into a disposable copy; shipped Drop bytes remain unchanged.
"""
from __future__ import annotations
import argparse,datetime,hashlib,importlib.util,json,os,platform,shutil,sys,tempfile,time,uuid
from pathlib import Path
from agentlib.core import ROOT,CheckError,load,write,sha,now,contained,check_lock,inventory,digest_files,validate_trace,receipt_verdict,junit_verdict,run_process,clean_env

FAST=['domain','parity','replay','acceptance','grader-self','package']
FULL=FAST+['http','browser-dom','specification','type-interfaces']
SPECS={
 'domain':(['node','tests/domain.test.cjs'],'prototype','prototype/evidence/unit-tests.json'),
 'parity':([sys.executable,'tests/parity.py'],'prototype','prototype/evidence/parity-tests.json'),
 'replay':(['node','tests/replay.test.cjs'],'prototype','prototype/evidence/replay-tests.json'),
 'acceptance':(['node','grader/acceptance.cjs'],'.','evidence/acceptance.json'),
 'grader-self':([sys.executable,'grader/self_test.py'],'.','evidence/grader-self-tests.json'),
 'package':([sys.executable,'grader/package_boundaries.py'],'.','evidence/package-boundaries.json'),
 'http':([sys.executable,'grader/http_defaults.py'],'.','evidence/http-defaults.json'),
 'browser-dom':([sys.executable,'tests/browser.py'],'prototype','evidence/browser-dom.json'),
 'browser-origin':([sys.executable,'tests/browser_origin.py'],'prototype','evidence/browser-origin.json'),
}

def locked(root):
    errors=[]
    for rel in ['behavior/oracle.lock.json','agent/baseline.lock.json']:
        if not (root/rel).is_file():errors.append('Missing '+rel);continue
        errors += [rel+': '+p for p in check_lock(root,rel)]
    current=load(root/'release/current.json')
    if sha(root/'behavior/oracle.lock.json')!=current['baseline_lock_sha256']:errors.append('Inherited oracle lock file itself changed')
    return errors


def choose(root,args):
    catalog=load(root/'agent/test_catalog.json');matrix=load(root/'agent/traceability_matrix.json');packets=load(root/'agent/work_packets.json')
    knownreq={r['requirement_id'] for r in matrix};knownpacket={p['id'] for p in packets}
    if args.requirement and args.requirement not in knownreq:raise CheckError('Unknown requirement '+args.requirement)
    if args.packet and args.packet not in knownpacket:raise CheckError('Unknown packet '+args.packet)
    base=FULL+(['browser-origin'] if args.tier=='origin' else []) if args.tier!='fast' else FAST
    if args.tier!='fast' and (args.requirement or args.packet or args.changed):raise CheckError('Full/origin run is deliberately unfiltered. Use fast for targeted feedback.')
    reqset=set()
    if args.requirement:reqset.add(args.requirement)
    if args.packet:reqset|=set(next(p for p in packets if p['id']==args.packet)['requirement_ids'])
    selected=[];scope='all local fast suites' if args.tier=='fast' else args.tier
    if reqset:
        selected=sorted({c['suite'] for c in catalog if reqset.intersection(c['requirements']) and c['readiness'] in ['executable','delegated_to_self_test']})
        if not selected:raise CheckError('Selected scope has plans/integration-driver cases but no current local implementation test. BLOCKED, not a zero-test PASS.')
        scope='selected requirement/packet; entire linked suites execute, not just a favorable subset'
    if args.changed:
        routes=load(root/'agent/changed_path_routing.json')['routes'];chosen=set(selected);unknown=False
        for rel in args.changed:
            contained(root,rel,exists=False);hits=[x for x in routes if rel.startswith(x['prefix'])]
            if not hits:unknown=True
            for x in hits:chosen.update(x['suites'])
        selected=sorted(chosen|set(FAST)) if unknown else sorted(chosen)
        scope='conservative changed-path feedback; full unfiltered check required before merge'
    if not reqset and not args.changed:selected=list(base)
    if args.tier!='fast' and any((root/p).exists() for p in ['services','apps/api','packages/backend','db']):selected.append('alpha')
    if args.tier!='fast' and any((root/p).exists() for p in ['apps/web','apps/mobile','apps/extension']):selected.append('new-client-binding')
    if args.tier!='fast' and getattr(args,'service_driver',None) and 'alpha' not in selected:selected.append('alpha')
    if 'acceptance' in selected and 'grader-self' not in selected:selected.append('grader-self')
    # Hygiene is mandatory even for a very narrow implementation change.
    order=FULL+['browser-origin','alpha','new-client-binding']
    if any(s not in order for s in selected):raise CheckError('Unknown selected suite')
    return [s for s in order if s in selected],scope,sorted(reqset)


def needs(suites,root):
    missing=[];tools={}
    for name in ['node','tsc']:
        value=shutil.which(name)
        if name=='tsc' and (root/'prototype/node_modules/.bin/tsc').is_file():value=str(root/'prototype/node_modules/.bin/tsc')
        tools[name]=value
        if not value:missing.append(name)
    libs=['jsonschema'] + (['cryptography'] if 'grader-self' in suites else [])
    if 'specification' in suites:libs+=['pytest','jsonschema','yaml']
    if any(s in suites for s in ['browser-dom','browser-origin']):libs+=['playwright']
    for lib in sorted(set(libs)):
        if importlib.util.find_spec(lib) is None:missing.append('python:'+lib)
    return tools,missing


def runtime_versions(tools):
    import subprocess
    results={}
    for name,args in [('node',['node','--version']),('tsc',[tools['tsc'],'--version'])]:
        try:results[name]=subprocess.check_output(args,env=clean_env(),stderr=subprocess.STDOUT,timeout=10,text=True).strip()
        except (OSError,subprocess.SubprocessError) as e:results[name]='UNAVAILABLE: '+type(e).__name__
    return results


def snapshot(root,dest):
    # Do not copy credentials or dependencies. Runtime/compiler must be independently available.
    blocked={'node_modules','.git','__pycache__','.agent-runs','.venv','.local','dist','project-dist','.compiled'}
    def ignored(path,names):return [n for n in names if n in blocked or n.endswith('.pyc') or n.startswith('.env')]
    for name in ['prototype','specification','grader','behavior','extensions','release','agent','tools','tests_handoff','docs','ci','operations','apps','services','packages','db','research','tests']:
        if (root/name).exists():shutil.copytree(root/name,dest/name,ignore=ignored,symlinks=False)
    shutil.copy2(root/'AGENTS.md',dest/'AGENTS.md')
    (dest/'evidence').mkdir(exist_ok=True)
    # Inherited reports must not be considered fresh or embedded into this candidate build.
    pe=dest/'prototype/evidence'
    if pe.exists():shutil.rmtree(pe)
    pe.mkdir(parents=True)
    for rel in ['dist','project-dist','.compiled']:
        shutil.rmtree(dest/'prototype'/rel,ignore_errors=True)


def verify_input_symlinks(root):
    for base in ['prototype','specification','grader','behavior','extensions','release','agent','tools','tests_handoff','docs','ci','operations','apps','services','packages','db','research','tests']:
        p=root/base
        if p.is_symlink():raise CheckError('Symlink not allowed in build roots: '+base)
        if p.is_dir():
            for x in p.rglob('*'):
                if 'node_modules' not in x.parts and x.is_symlink():raise CheckError('Symlink not allowed in snapshot: '+str(x.relative_to(root)))


def do_run(args,root):
    suites,scope,reqs=choose(root,args);tools,missing=needs(suites,root)
    errors=locked(root)
    if errors:raise CheckError('Protected baseline drift: '+', '.join(errors))
    if missing:raise CheckError('Missing tools: '+', '.join(missing)+'. No automatic install. See requirements-local.txt and docs/AGENT_EXECUTION_ADDENDUM.md.')
    trace=validate_trace(root)
    if trace['status']!='PASS':raise CheckError('Trace integrity failed: '+', '.join(trace['errors']))
    verify_input_symlinks(root);before=inventory(root)
    stamp=datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')+'-'+uuid.uuid4().hex[:8]
    output=Path(args.out).resolve() if args.out else root/'.agent-runs'/stamp
    output.mkdir(parents=True,exist_ok=False);start=now();rows=[];suite_manifest=load(root/'agent/suite_manifest.json')
    write(output/'trace-integrity.json',trace);write(output/'input-manifest.json',before)
    with tempfile.TemporaryDirectory(prefix='shopping-home-check-') as tmp:
        work=Path(tmp)/'kit';work.mkdir();snapshot(root,work)
        env=clean_env()
        if tools['tsc']:env['PATH']=str(Path(tools['tsc']).parent)+os.pathsep+env.get('PATH','')
        # Compiler can execute project code. The whole run must live in a reviewed sandbox.
        result=run_process(['node','scripts/build.mjs'],work/'prototype',output/'compile.log',args.timeout,env)
        rows.append({'id':'compile',**result,'scope':'new temporary build, not the shipped Drop'})
        if result['status']=='PASS':
            build=load(work/'prototype/evidence/build.json');write(output/'candidate-build.json',build)
            commands=[('handoff-self',[sys.executable,'tests_handoff/run.py'],'.','evidence/handoff-self.json')]
            commands += [(s,*SPECS[s]) if s in SPECS else (s,None,None,None) for s in suites]
            for name,cmd,cwd,receipt in commands:
                if name=='new-client-binding':
                    rows.append({'id':name,'status':'BLOCKED','reason':'New web/mobile/extension application tree is not exercised by the inherited preview runner. Supply a reviewed action-level binding to the protected client cases; a passing old preview suite cannot qualify the replacement.'});continue
                if name=='alpha':
                    if not args.service_driver:
                        rows.append({'id':name,'status':'BLOCKED','reason':'Actual isolated service driver required. Supply --service-driver; local preview tests cannot qualify new services.'});continue
                    config=str(Path(args.service_driver).resolve());aroot=output/'alpha-integration'
                    cmd=[sys.executable,str(work/'tools/alpha_acceptance.py'),'--driver',config,'--profile','founder-alpha','--out',str(aroot)]
                    r=run_process(cmd,work,output/'alpha.log',args.timeout,env);r['id']='alpha'
                    if not (aroot/'result.json').is_file():r.update(status='FAIL',reason='NO_FRESH_INTEGRATION_RECEIPT')
                    else:
                        ar=load(aroot/'result.json');r['passed']=ar['passed'];r['case_count']=ar['total'];r['mode']=ar['mode'];r['receipt_sha256']=sha(aroot/'result.json')
                        required=set(load(work/'agent/alpha_scenarios.json')['profiles']['founder-alpha']['case_ids'])
                        got=[x['id'] for x in ar['results']]
                        if set(got)!=required or len(set(got))!=len(got):r.update(status='FAIL',reason='INCOMPLETE_INTEGRATION_CASES')
                        elif ar['result']=='PASS_SCOPED_DRIVER' and ar['mode']=='real_services':r['status']='PASS'
                        else:r.update(status='FAIL' if ar['result']=='FAIL' else 'BLOCKED',reason='REAL_SERVICE_INTEGRATION_NOT_ESTABLISHED')
                    rows.append(r);print('alpha: '+r['status'],flush=True);continue
                if name=='specification':cmd=[sys.executable,'-m','pytest','-q','--junitxml='+str(output/'specification.junit.xml')];cwd='specification'
                if name=='type-interfaces':cmd=[tools['tsc'],'--noEmit','--strict','--target','ES2022','--lib','ES2022,DOM','contracts/adapter.interface.ts','contracts/v1/adapter.interface.ts'];cwd='specification'
                if not cmd:raise CheckError('Suite has no command '+name)
                if receipt:
                    rp=work/receipt
                    if rp.exists():rp.unlink()
                r=run_process(cmd,work/cwd,output/(name+'.log'),args.timeout,env);r['id']=name;r['command']=cmd;r['working_directory']=cwd
                if name=='specification' and (output/'specification.junit.xml').exists():
                    v,n=junit_verdict(output/'specification.junit.xml',len(suite_manifest[name]['required_ids']));r['case_count']=n
                    import xml.etree.ElementTree as ET
                    cases=ET.parse(output/'specification.junit.xml').getroot().findall('.//testcase');actual={(c.get('classname','')+'::'+c.get('name','')) for c in cases}
                    if not set(suite_manifest[name]['required_ids']).issubset(actual):v='MISSING_CASES'
                    if v!='PASS':r.update(status='FAIL',reason=v)
                elif receipt:
                    if not (work/receipt).is_file():r.update(status='BLOCKED' if r.get('exit_code')==2 else 'FAIL',reason='NO_FRESH_RECEIPT')
                    else:
                        report=load(work/receipt);write(output/(name+'.json'),report)
                        if name=='browser-origin' and r.get('exit_code')==2:r.update(status='BLOCKED',reason=report.get('reason','ACTUAL_ORIGIN_UNQUALIFIED'))
                        else:
                            v=receipt_verdict(report,suite_manifest[name]['required_ids'],suite_manifest[name].get('allowed_deferred',[]));r['case_count']=len(report.get('results',[]));r['passed']=report.get('passed');r['deferred']=report.get('deferred',0)
                            if report.get('sourceHash')!=build['sourceHash']:v='STALE_BUILD'
                            if v!='PASS':r.update(status='FAIL',reason=v)
                            elif r['status']!='PASS':r['reason']='PROCESS_FAILURE_DESPITE_RECEIPT'
                        r['receipt_sha256']=sha(output/(name+'.json'))
                rows.append(r);print(name+': '+r['status'],flush=True)
            # Bind a fresh internal build output manifest, not the untouched deliverable ZIP.
            artifacts={p.relative_to(work/'prototype/dist').as_posix():sha(p) for p in (work/'prototype/dist').rglob('*') if p.is_file()}
            write(output/'candidate-artifacts.json',artifacts)
    after=inventory(root)
    if before!=after:rows.append({'id':'input-stability','status':'FAIL','reason':'Candidate changed while checks ran; no claim can bind this mixed revision.'})
    errors=locked(root)
    if errors:rows.append({'id':'post-run-integrity','status':'FAIL','reason':'; '.join(errors)})
    verdict='FAIL' if any(r['status']=='FAIL' for r in rows) else 'BLOCKED' if any(r['status']=='BLOCKED' for r in rows) else 'PASS_LOCAL_FEEDBACK'
    selected_rows=[r for r in load(root/'agent/traceability_matrix.json') if not reqs or r['requirement_id'] in reqs]
    gapcount=sum(r['verification_readiness']=='PLAN_ONLY' for r in selected_rows)
    report={'schema_version':'SH-RUN-1','harness':'AG-1.0.0','kit':load(root/'release/current.json')['kit_id'],'run_id':stamp,'started_at':start,'ended_at':now(),'result':verdict,'tier':args.tier,'selection':scope,'requirements_selected':reqs,'input_digest':digest_files(before),'locks':{p:sha(root/p) for p in ['behavior/oracle.lock.json','agent/baseline.lock.json']},'environment':{'os':platform.platform(),'python':sys.version.split()[0],'node':shutil.which('node'),'tsc':tools['tsc'],'runtime_versions':runtime_versions(tools)},'trace':trace,'plan_only_requirements_in_selection':gapcount,'unbound_new_client_roots':[p for p in ['apps/web','apps/mobile','apps/extension'] if (root/p).exists()],'suite_results':rows,'behavioral_status':'PARTIAL_LOCAL_EVIDENCE_ONLY','merge_status':'FULL_UNFILTERED_SUITE_REQUIRED' if args.tier=='fast' else 'INDEPENDENT_REVIEW_AND_APPLICABLE_EXTERNAL_GATES_REQUIRED','release_status':'BLOCKED','release_reason':'This command never grants consumer-beta, hosting, signing, payment, rights or independent approval. See inherited grader profiles.','trust_boundary':'Executed code is trusted by the local operator only. No cryptographic independent attestation is created.'}
    write(output/'result.json',report)
    print(json.dumps({'result':verdict,'tier':args.tier,'suites':[(r['id'],r['status']) for r in rows],'out':str(output/'result.json'),'release':'BLOCKED'},indent=2))
    return 0 if verdict=='PASS_LOCAL_FEEDBACK' else 1 if verdict=='FAIL' else 2


def main():
    ap=argparse.ArgumentParser(description=__doc__);sub=ap.add_subparsers(dest='command',required=True)
    sub.add_parser('doctor');tr=sub.add_parser('trace');tr.add_argument('--requirement')
    pl=sub.add_parser('plan');pl.add_argument('--packet',required=True)
    run=sub.add_parser('run');run.add_argument('--tier',choices=['fast','full','origin'],default='fast');run.add_argument('--requirement');run.add_argument('--packet');run.add_argument('--changed',action='append');run.add_argument('--service-driver',help='Actual isolated driver config for operated-service work; does not authorize production');run.add_argument('--out');run.add_argument('--timeout',type=int,default=120)
    a=ap.parse_args();root=ROOT
    if a.command=='doctor':
        tools,missing=needs(FULL,root);bad=locked(root);trace=validate_trace(root);r={'status':'BLOCKED' if missing or bad or trace['status']!='PASS' else 'READY_FOR_LOCAL_CHECKS','versions':load(root/'release/current.json'),'tools':tools,'missing_full_check_dependencies':missing,'protected_drift':bad,'trace':trace,'network_or_live_permission':'NONE','independent_release_approval':False,'contract_decisions':load(root/'agent/contract_decisions.json'),'next':'python3 tools/agent_check.py run --tier fast'};print(json.dumps(r,indent=2));return 2 if missing or bad or r['trace']['status']!='PASS' else 0
    if a.command=='trace':
        rows=load(root/'agent/traceability_matrix.json')
        if a.requirement:
            rows=[r for r in rows if r['requirement_id']==a.requirement]
            if not rows:raise CheckError('Unknown requirement')
        print(json.dumps(rows if a.requirement else validate_trace(root),indent=2));return 0
    if a.command=='plan':
        rows=[p for p in load(root/'agent/work_packets.json') if p['id']==a.packet]
        if not rows:raise CheckError('Unknown packet')
        p=rows[0];p={**p,'first_local_command':'python3 tools/agent_check.py run --tier fast --packet '+p['id'],'alpha_command':'python3 tools/alpha_acceptance.py --list --packet '+p['id'] if p['id'] in ['P05','P06','P07','P08'] else 'See named plan; no fake integration tests.'};print(json.dumps(p,indent=2));return 0
    if not 5<=a.timeout<=600:raise CheckError('Per-suite timeout must be 5..600 seconds')
    return do_run(a,root)
if __name__=='__main__':
    try:raise SystemExit(main())
    except (CheckError,OSError,ValueError) as e:print(json.dumps({'result':'BLOCKED','reason':str(e),'release':'BLOCKED'}));raise SystemExit(2)
