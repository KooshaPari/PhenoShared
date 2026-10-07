#!/usr/bin/env python3
"""Public build boundary checks; local reproducible evidence, not an independent security audit."""
from pathlib import Path
import hashlib,json,datetime,subprocess
K=Path(__file__).resolve().parents[1];P=K/'prototype';D=P/'dist';rows=[]
def check(id,value,detail):rows.append({'id':id,'status':'PASS' if value else 'FAIL','detail':detail})
files=sorted(str(x.relative_to(D)) for x in D.rglob('*') if x.is_file());js=(D/'basket.js').read_text();html=(D/'index.html').read_text();root=(P/'src/state.ts').read_text()
check('PUB01-no-project-files',not any('project' in x.lower() or 'trace' in x.lower() for x in files),'Private project artifacts cannot be served from dist.')
check('PUB02-no-verifier-module',all(x not in js for x in ['T-WALLET-13','BC-GRADE','Intent →','source-requirements.json','runChecks()']),'Consumer dependency closure excludes project/verifier code.')
check('PUB03-no-local-profile-default',json.loads(subprocess.check_output(['node','-e',"process.stdout.write(JSON.stringify(require('./.compiled/state.js').initialState().wallet))"],cwd=P))==[],'Personal Wallet starts empty; real user assertions are entered/reviewed, not copied from the founder.')
check('PUB04-no-code-input','name="code"' not in html+js and 'name="api_key"' not in html+js,'No redeemable-code/API credential form in preview.')
check('PUB05-source-api-real-and-gated',(D/'api/_lib.cjs').is_file() and 'NOT_ENABLED' in (D/'api/_lib.cjs').read_text(),'Actual bounded source implementation exists; default closed, not a mock API.')
check('PUB06-no-dependencies-or-fonts',not any(any(a in x for a in ['node_modules','.ttf','.otf','.woff','.env','specification/','tests/']) for x in files),'No local font binaries, dependencies, source documents or secrets shipped as public static files.')
check('PUB07-real-clock',"new Date().toISOString()" in js,'Consumer clock is actual; historical observation times are not replaced.')
check('PUB08-private-artifact-separate',(P/'project-dist/project.js').is_file() and not (D/'project.js').exists(),'Separate private project app, not just hidden public navigation.')
conf=json.loads((D/'vercel.json').read_text());headers={h['key']:h['value'] for rule in conf['headers'] for h in rule['headers']}
check('PUB09-disclosed-private-preview',headers.get('X-Robots-Tag')=='noindex, nofollow','Noindex is not access control; dedicated preview host still requires owner deployment review.')
check('PUB10-restricted-csp',"script-src 'self'" in headers.get('Content-Security-Policy','') and "connect-src 'self'" in headers.get('Content-Security-Policy',''),'Header declaration checked; runtime enforcement awaits actual-origin test.')
check('PUB11-legacy-key-isolation','shopping-home.drop.workspace.v2' in js and 'confirm-import' in js,'Legacy bytes preserved separately and review gate present.')
check('PUB12-trio-manifests',all((K/'extensions/build'/b/'manifest.json').is_file() for b in ['safari','chromium','firefox']),'Three unsigned targets retained, not signing/runtime evidence.')
report={'layer':'Local public artifact boundaries; no external deployment or independent penetration test','runAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceHash':json.loads((P/'evidence/build.json').read_text())['sourceHash'],'passed':sum(x['status']=='PASS' for x in rows),'failed':sum(x['status']=='FAIL' for x in rows),'total':len(rows),'results':rows,'files':files,'fileHashes':{p:hashlib.sha256((D/p).read_bytes()).hexdigest() for p in files}}
(K/'evidence/package-boundaries.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2));raise SystemExit(1 if report['failed'] else 0)
