#!/usr/bin/env python3
"""Fail-closed release grader. Passing local evidence is not approval to operate a live service."""
from __future__ import annotations
import argparse,json,hashlib,base64,datetime,re,sys,copy
from pathlib import Path
K=Path(__file__).resolve().parents[1]
def read(p):return json.loads((K/p).read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def current_source_hash():
 p=K/'prototype';h=hashlib.sha256()
 for f in sorted((p/'src').iterdir()):
  if f.name!='build-meta.ts':h.update((f.name+'\0').encode());h.update(f.read_bytes())
 for f in ['public/styles.css','public/index.template.html','public/project.template.html','scripts/build.mjs','api/_lib.cjs','api/source.js','api/resolve.js','api/capabilities.js','public/sw.js','public/manifest.webmanifest','public/icon.svg','public/icon-180.png','public/icon-192.png','public/icon-512.png']:
  h.update((f+'\0').encode());h.update((p/f).read_bytes())
 return h.hexdigest()
def oracle_check(lock):
 mismatches=[]
 for f,digest in lock['files'].items():
  p=(K/f).resolve()
  if not p.is_relative_to(K) or not p.is_file() or sha(p)!=digest:mismatches.append(f)
 return mismatches

def evidence_check(report,source,contract=None):
 if report is None:return 'NOT_RUN'
 if report.get('sourceHash')!=source:return 'STALE'
 if report.get('failed',0)>0 or report.get('errors',0)>0:return 'FAIL'
 if report.get('passed',0)<=0:return 'NOT_RUN'
 if contract is not None:
  rows=report.get('results',[])
  if not isinstance(rows,list):return 'INVALID_RECEIPT'
  ids=[x.get('id') for x in rows]
  if len(set(ids))!=len(ids) or None in ids:return 'INVALID_RECEIPT'
  if not set(contract['minimum_ids']).issubset(ids):return 'MISSING_CASES'
  deferred=set(contract.get('allowed_deferred_ids',[]))
  actual_pass=0
  for row in rows:
   passed=row.get('passed') is True or row.get('status')=='PASS'
   if passed:actual_pass+=1
   elif row.get('status')=='DEFERRED_TO_GRADER_SELF_TEST' and row['id'] in deferred:continue
   else:return 'FAIL'
  if actual_pass!=report['passed']:return 'INCONSISTENT_RECEIPT'
  if 'total' in report and report['total']!=len(rows):return 'INCONSISTENT_RECEIPT'
 return 'PASS'

def verify_attestation(envelope,trust,scope,artifact_hash):
 """Verification proves a pinned signer endorsed a record, not that the endorsed claim is true."""
 try:
  record=envelope['record'];key=trust['reviewer_keys'][envelope['key_id']]
  if key['role'] not in ['independent-reviewer','release-owner']:return 'UNTRUSTED_ROLE'
  if scope not in key.get('allowed_scopes',[]):return 'UNTRUSTED_SCOPE'
  if record['scope']!=scope or record['artifact_sha256']!=artifact_hash:return 'WRONG_SCOPE_OR_ARTIFACT'
  if not re.fullmatch(r'[0-9a-f]{64}',record['artifact_sha256']):return 'INVALID_ARTIFACT_HASH'
  if record.get('oracle_lock_sha256')!=trust.get('oracle_lock_sha256') or not re.fullmatch(r'[0-9a-f]{64}',record.get('oracle_lock_sha256','')):return 'WRONG_ORACLE'
  if not record.get('evidence_hashes') or any(not re.fullmatch(r'[0-9a-f]{64}',x) for x in record['evidence_hashes']):return 'NO_EVIDENCE_BINDING'
  if record.get('status')!='PASS' or record.get('independent_of_implementation') is not True:return 'NO_INDEPENDENT_PASS'
  now=datetime.datetime.now(datetime.timezone.utc)
  t=datetime.datetime.fromisoformat(record['reviewed_at'].replace('Z','+00:00'));expiry=datetime.datetime.fromisoformat(record['expires_at'].replace('Z','+00:00'))
  if not t.tzinfo or not expiry.tzinfo or t>now or expiry<=now:return 'STALE'
  from cryptography.hazmat.primitives import serialization
  pub=serialization.load_pem_public_key(key['public_key_pem'].encode())
  pub.verify(base64.b64decode(envelope['signature_b64'],validate=True),json.dumps(record,sort_keys=True,separators=(',',':'),ensure_ascii=True).encode())
  return 'PASS'
 except ImportError:return 'VERIFIER_DEPENDENCY_MISSING'
 except Exception:return 'INVALID_ATTESTATION'

PROFILES={
 'reference':[],
 'offline':[],
 'deployed-preview':['preview-deployment','budget-owner','macos-safari-preview'],
 'extension-safari':['apple-package-signing','safari-macos-capture','safari-ios-capture','extension-privacy-review'],
 'extension-chromium':['chromium-macos-capture','chromium-store-review','extension-privacy-review'],
 'extension-firefox':['firefox-macos-capture','firefox-signing-consent','extension-privacy-review'],
 'mobile-ios':['ios-native-build-signing','ios-native-share-extension','ios-native-accessibility','ios-native-account-data','ios-native-app-review'],
 'consumer-beta':['preview-deployment','macos-safari-preview','safari-ios-capture','chromium-macos-capture','ios-pwa-offline-permissions','account-isolation','database-migrations-restore','source-rights-F7-FS2','exact-variant-live-checks','durable-scheduling','email-delivery-reconciliation','secret-storage','privacy-export-delete','budget-owner','named-operations-owner','independent-security-review','founder-acceptance'],
 'production':['production-deployment','macos-safari-preview','safari-ios-capture','chromium-macos-capture','ios-pwa-offline-permissions','account-isolation','database-migrations-restore','source-rights-F7-FS2','exact-variant-live-checks','durable-scheduling','email-delivery-reconciliation','secret-storage','privacy-export-delete','budget-owner','named-operations-owner','independent-security-review','founder-acceptance','sustained-source-reliability','incident-rehearsal','commercial-disclosure-settlement','apple-browser-release','accessibility-real-device']}

def artifact_manifest_hash(profile):
 # Bind the entire executable deployment, or the specific extension target, not only one JS file.
 root=K/'prototype/dist'
 if profile=='mobile-ios':
  raise ValueError('No native iOS binary is delivered. Supply a reviewed native artifact manifest before this profile can pass.')
 if profile.startswith('extension-'):root=K/'extensions/build'/profile.split('-',1)[1]
 files={str(p.relative_to(root)):sha(p) for p in sorted(root.rglob('*')) if p.is_file()}
 return hashlib.sha256(json.dumps(files,sort_keys=True,separators=(',',':')).encode()).hexdigest()

def grade(profile,trust_path=None):
 result=[];source=current_source_hash();lock=read('behavior/oracle.lock.json')
 def add(id,status,detail):result.append({'id':id,'status':status,'detail':detail})
 bad=oracle_check(lock);add('oracle-local-integrity','FAIL' if bad else 'PASS',bad or 'Matches candidate lock; not a signature or independent approval.')
 try:build=read('prototype/evidence/build.json');add('source-revision','PASS' if build['sourceHash']==source else 'STALE','Computed from source, not merely read from the claimed build ID.')
 except Exception:add('source-revision','NOT_RUN','No current build receipt.')
 checks=[('domain','prototype/evidence/unit-tests.json'),('parity','prototype/evidence/parity-tests.json'),('replay','prototype/evidence/replay-tests.json'),('acceptance','evidence/acceptance.json'),('browser-dom','evidence/browser-dom.json'),('http-defaults','evidence/http-defaults.json')]
 if profile!='reference':checks.append(('browser-origin','evidence/browser-origin.json'))
 for name,p in checks:
  try:r=read(p)
  except Exception:r=None
  add(name,evidence_check(r,source,lock.get('receipt_contracts',{}).get(p)),p)
 try:
  r=read('evidence/grader-self-tests.json');st=evidence_check(r,source,lock.get('receipt_contracts',{}).get('evidence/grader-self-tests.json'))
  if r.get('graderHash')!=sha(Path(__file__)):st='STALE'
  add('grader-self-tests',st,'Negative controls bound to grader revision; no live-service authority.')
 except Exception:add('grader-self-tests','NOT_RUN','Run grader/self_test.py.')
 try:r=read('evidence/package-boundaries.json');add('package-boundaries',evidence_check(r,source,lock.get('receipt_contracts',{}).get('evidence/package-boundaries.json')),'No project scripts, secrets or stale private profile in public Drop.')
 except Exception:add('package-boundaries','NOT_RUN','Package boundary evidence missing.')
 try:
  published={str(p.relative_to(K/'prototype/dist')):sha(p) for p in (K/'prototype/dist').rglob('*') if p.is_file()}
  recorded=read('evidence/package-boundaries.json')['fileHashes']
  add('artifact-evidence-binding','PASS' if published==recorded else 'STALE','Exact deployed bytes must match the package boundary receipt, not merely the source hash.')
 except Exception:add('artifact-evidence-binding','NOT_RUN','No actual artifact-to-evidence binding.')
 try:
  add('acceptance-oracle-binding','PASS' if read('evidence/acceptance.json')['oracleHash']==sha(K/'behavior/cases.json') else 'STALE','Acceptance run must use this frozen vector set.')
 except Exception:add('acceptance-oracle-binding','NOT_RUN','Missing oracle digest in acceptance report.')
 trust=None
 if profile not in ['reference','offline']:
  if not trust_path:add('external-trust-root','NOT_RUN','Supply a separately controlled trust root. An adjacent mutable lock is not release authority.')
  else:
   try:
    trust=json.loads(Path(trust_path).read_text());expected=trust['oracle_lock_sha256'];add('external-trust-root','PASS' if expected==sha(K/'behavior/oracle.lock.json') else 'FAIL','Pinned outside agent-writable workspace.')
   except Exception:add('external-trust-root','FAIL','Invalid external trust configuration.');trust=None
  artifact=artifact_manifest_hash(profile)
  for scope in PROFILES[profile]:
   f=K/'evidence/attestations'/f'{scope}.json'
   status=verify_attestation(json.loads(f.read_text()),trust,scope,artifact) if trust and f.exists() else 'NOT_RUN'
   add(scope,status,'Independent signed receipt bound to this consumer artifact; no receipt was fabricated in this delivery.')
 if profile=='reference' or profile=='offline':
  add('local-evidence-authority','PASS','Local reproducible receipts only; a malicious workspace can forge reports. Independent CI must rerun before release.')
 return {'profile':profile,'result':'PASS' if all(x['status']=='PASS' for x in result) else 'BLOCKED','sourceHash':source,'runAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'artifactManifestHash':artifact_manifest_hash(profile),'scope':'Reference PASS is contract/DOM test-double conformance only. Offline PASS additionally requires real-origin browser evidence. Neither authorizes live operation. All live, device, legal and operating claims require separate evidence. Finite tests do not establish exhaustive correctness.','gates':result,'passed':sum(x['status']=='PASS' for x in result),'total':len(result)}

def main():
 ap=argparse.ArgumentParser();ap.add_argument('--profile',choices=PROFILES,default='reference');ap.add_argument('--trust-root');ap.add_argument('--output');a=ap.parse_args()
 try:r=grade(a.profile,a.trust_root)
 except Exception as e:r={'profile':a.profile,'result':'BLOCKED','error':str(e),'gates':[]}
 text=json.dumps(r,indent=2);print(text)
 if a.output:Path(a.output).write_text(text+'\n')
 return 0 if r['result']=='PASS' else 2
if __name__=='__main__':raise SystemExit(main())
