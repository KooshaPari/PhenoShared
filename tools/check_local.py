#!/usr/bin/env python3
"""Reproduce local checks, never regenerate the oracle or invent a release attestation.
Run only in a reviewed development environment. Local receipts are not independent release authority.
"""
from pathlib import Path
import subprocess,sys,json,datetime,argparse,shutil,importlib.util
K=Path(__file__).resolve().parents[1];sys.path.insert(0,str(K/'grader'));import run as grader

def main():
 ap=argparse.ArgumentParser();ap.add_argument('--profile',choices=['reference','offline'],default='reference');a=ap.parse_args()
 lock=json.loads((K/'behavior/oracle.lock.json').read_text());bad=grader.oracle_check(lock)
 if bad:print(json.dumps({'result':'BLOCKED','reason':'Protected baseline drift. Do not regenerate the lock to make it pass.','files':bad}));return 2
 local_tsc=K/'prototype/node_modules/.bin/tsc'
 TSC=str(local_tsc) if local_tsc.is_file() else shutil.which('tsc')
 needed=[] if shutil.which('node') else ['node']
 if not TSC:needed.append('typescript compiler')
 needed += [x for x in ['pytest','jsonschema','yaml','playwright','cryptography'] if importlib.util.find_spec(x) is None]
 if needed:print(json.dumps({'result':'BLOCKED','missing_tools':needed,'action':'Use evidence/toolchain.json and reviewed dependencies in a dedicated environment. This tool will not install them.'}));return 2
 P=K/'prototype';S=K/'specification'
 cmds=[('compile',[ 'node','scripts/build.mjs'],P),('domain',['node','tests/domain.test.cjs'],P),('parity',[sys.executable,'tests/parity.py'],P),('replay',['node','tests/replay.test.cjs'],P),('acceptance',['node','grader/acceptance.cjs'],K),('grader-self',[sys.executable,'grader/self_test.py'],K),('package-boundaries',[sys.executable,'grader/package_boundaries.py'],K),('http-defaults',[sys.executable,'grader/http_defaults.py'],K),('browser-dom',[sys.executable,'tests/browser.py'],P),('specification',[sys.executable,'-m','pytest','-q'],S),('type-interfaces',[TSC,'--noEmit','--strict','--target','ES2022','--lib','ES2022,DOM','contracts/adapter.interface.ts','contracts/v1/adapter.interface.ts'],S)]
 if a.profile=='offline':cmds.append(('browser-origin',[sys.executable,'tests/browser_origin.py'],P))
 out=K/'evidence/reproduction';out.mkdir(exist_ok=True);rows=[]
 for name,cmd,cwd in cmds:
  print('Running',name,flush=True)
  try:
   p=subprocess.run(cmd,cwd=cwd,capture_output=True,text=True,timeout=180)
   (out/(name+'.log')).write_text(p.stdout+'\n'+p.stderr)
   state='PASS' if p.returncode==0 else 'BLOCKED' if p.returncode==2 and name=='browser-origin' else 'FAIL'
   rows.append({'id':name,'status':state,'exit':p.returncode,'command':cmd,'cwd':str(cwd.relative_to(K))})
  except subprocess.TimeoutExpired:rows.append({'id':name,'status':'BLOCKED','reason':'180-second local runner limit exceeded'})
  except Exception as e:rows.append({'id':name,'status':'BLOCKED','reason':str(e)})
  if rows[-1]['status']=='FAIL':break
 try:r=grader.grade(a.profile)
 except Exception as e:r={'result':'BLOCKED','error':str(e)}
 (out/'grade.json').write_text(json.dumps(r,indent=2)+'\n')
 status='PASS' if all(x['status']=='PASS' for x in rows) and r['result']=='PASS' else 'BLOCKED'
 record={'result':status,'profile':a.profile,'runAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'commands':rows,'grade':r,'scope':'Local trusted-by-you execution only. Compiler/tests can execute code; review the workspace before running. No external vendor setup or production approval.'};(out/'summary.json').write_text(json.dumps(record,indent=2)+'\n');print(json.dumps({'result':status,'profile':a.profile,'commands':[(x['id'],x['status']) for x in rows]},indent=2))
 return 0 if status=='PASS' else 2
if __name__=='__main__':raise SystemExit(main())
