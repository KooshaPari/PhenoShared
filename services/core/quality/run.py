"""Candidate quality lanes with fresh inputs and honest blocked statuses."""
from pathlib import Path
from datetime import datetime, timezone
import hashlib, json, subprocess, sys
ROOT=Path(__file__).resolve().parents[3]
OUT=ROOT/'agent-progress/runs'/datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ-methods')
OUT.mkdir(parents=True,exist_ok=False)
paths=sorted([p for p in (ROOT/'services/core').rglob('*') if p.is_file() and 'node_modules' not in p.parts and '__pycache__' not in p.parts]+list((ROOT/'db/migrations').glob('*.sql'))+list((ROOT/'specification/contracts/v1').glob('*'))+[ROOT/'specification/db/v1/001_foundation.reference.sql',ROOT/'agent/fixtures/alpha_base.json'])
def hashes():return {str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
before=hashes();rows=[]
lanes=[('service-bdd-architecture',['node','--test','--test-concurrency=1',*map(str,sorted((ROOT/'services/core/tests').glob('*.test.mjs')))]),('schema',[sys.executable,'services/core/quality/schema.py']),('mutation',[sys.executable,'services/core/quality/mutation.py']),('native-postgres',['node','services/core/quality/native.mjs']),('alumnium',[sys.executable,'services/core/quality/exploration.py'])]
for name,argv in lanes:
    try:
        result=subprocess.run(argv,cwd=ROOT,text=True,capture_output=True,timeout=120)
        (OUT/(name+'.log')).write_text(result.stdout+result.stderr)
        rows.append({'lane':name,'status':{0:'PASS',2:'BLOCKED'}.get(result.returncode,'FAIL'),'exit_code':result.returncode})
    except subprocess.TimeoutExpired:
        rows.append({'lane':name,'status':'BLOCKED','reason':'120 second deadline'})
after=hashes();stable=before==after
status='FAIL' if not stable or any(r['status']=='FAIL' for r in rows) else 'BLOCKED' if any(r['status']=='BLOCKED' for r in rows) else 'PASS'
report={'status':status,'inputs_stable':stable,'inputs_sha256':before,'lanes':rows,'qualification':'candidate local methods only; no release, native concurrency, device or production evidence'}
(OUT/'result.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({'status':status,'receipt':str(OUT.relative_to(ROOT)),'lanes':rows},indent=2))
raise SystemExit({'PASS':0,'FAIL':1,'BLOCKED':2}[status])
