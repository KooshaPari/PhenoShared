from pathlib import Path
import sys,json,copy,datetime,base64,hashlib
sys.path.insert(0,str(Path(__file__).parent));import run
rows=[]
def test(id,fn):
 try:assert fn();rows.append({'id':id,'status':'PASS'})
 except Exception as e:rows.append({'id':id,'status':'FAIL','error':str(e)})
test('BC-GRADE-01-missing',lambda:run.evidence_check(None,'a')=='NOT_RUN')
test('BC-GRADE-01-hard-failure',lambda:run.evidence_check({'sourceHash':'a','passed':10000,'failed':1},'a')=='FAIL')
test('BC-GRADE-04-stale',lambda:run.evidence_check({'sourceHash':'old','passed':30},'new')=='STALE')
test('BC-GRADE-02-tamper',lambda:bool(run.oracle_check({'files':{'behavior/cases.json':'0'*64}})))
test('BC-GRADE-03-no-trust',lambda:run.verify_attestation({}, {},'consumer-beta','abc')=='INVALID_ATTESTATION')
test('reference-does-not-alias-offline',lambda: 'reference' in run.PROFILES and 'offline' in run.PROFILES)
test('artifact-manifest-scoped',lambda:run.artifact_manifest_hash('reference')!=run.artifact_manifest_hash('extension-safari'))
test('BC-GRADE-04-required-live',lambda:'exact-variant-live-checks' in run.PROFILES['consumer-beta'] and bool(run.PROFILES['production']))
test('BC-GRADE-01-zero-tests',lambda:run.evidence_check({'sourceHash':'a','passed':0,'failed':0},'a')=='NOT_RUN')
test('BC-GRADE-04-device-separate',lambda:'safari-ios-capture' in run.PROFILES['extension-safari'] and 'firefox-signing-consent' in run.PROFILES['extension-firefox'])
test('receipt-count-with-missing-case',lambda:run.evidence_check({'sourceHash':'a','passed':1,'failed':0,'results':[{'id':'only-one','status':'PASS'}]},'a',{'minimum_ids':['must-run']})=='MISSING_CASES')
test('receipt-forged-count',lambda:run.evidence_check({'sourceHash':'a','passed':10000,'failed':0,'results':[{'id':'must-run','status':'PASS'}]},'a',{'minimum_ids':['must-run']})=='INCONSISTENT_RECEIPT')
test('receipt-duplicate-id',lambda:run.evidence_check({'sourceHash':'a','passed':2,'failed':0,'results':[{'id':'must-run','status':'PASS'},{'id':'must-run','status':'PASS'}]},'a',{'minimum_ids':['must-run']})=='INVALID_RECEIPT')
test('receipt-row-failure-hidden',lambda:run.evidence_check({'sourceHash':'a','passed':1,'failed':0,'results':[{'id':'must-run','status':'FAIL'}]},'a',{'minimum_ids':['must-run']})=='FAIL')
# Ephemeral negative/positive crypto fixtures. Private key never written or packaged; NOT a release attestation.
try:
 from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
 from cryptography.hazmat.primitives import serialization
 key=Ed25519PrivateKey.generate();pub=key.public_key().public_bytes(serialization.Encoding.PEM,serialization.PublicFormat.SubjectPublicKeyInfo).decode();now=datetime.datetime.now(datetime.timezone.utc)
 record={'scope':'fixture-only','artifact_sha256':'a'*64,'oracle_lock_sha256':'b'*64,'evidence_hashes':['c'*64],'status':'PASS','independent_of_implementation':True,'reviewed_at':(now-datetime.timedelta(minutes=1)).isoformat(),'expires_at':(now+datetime.timedelta(minutes=1)).isoformat()}
 sig=base64.b64encode(key.sign(json.dumps(record,sort_keys=True,separators=(',',':'),ensure_ascii=True).encode())).decode();envelope={'record':record,'key_id':'ephemeral-test','signature_b64':sig};trust={'oracle_lock_sha256':'b'*64,'reviewer_keys':{'ephemeral-test':{'role':'independent-reviewer','allowed_scopes':['fixture-only'],'public_key_pem':pub}}}
 test('signature-roundtrip',lambda:run.verify_attestation(envelope,trust,'fixture-only','a'*64)=='PASS')
 bad=copy.deepcopy(envelope);bad['record']['status']='FAIL'
 test('signature-tamper-rejected',lambda:run.verify_attestation(bad,trust,'fixture-only','a'*64)!='PASS')
 test('signature-untrusted-scope',lambda:run.verify_attestation(envelope,trust,'production','a'*64)=='UNTRUSTED_SCOPE')
 bad_oracle=copy.deepcopy(envelope);bad_oracle['record']['oracle_lock_sha256']='d'*64
 test('signature-wrong-oracle',lambda:run.verify_attestation(bad_oracle,trust,'fixture-only','a'*64)=='WRONG_ORACLE')
 test('signature-wrong-artifact',lambda:run.verify_attestation(envelope,trust,'fixture-only','different')=='WRONG_SCOPE_OR_ARTIFACT')
except ImportError:rows.append({'id':'signature-verifier','status':'NOT_RUN','error':'cryptography unavailable'})
r={'scope':'grader fixture tests only; no reviewer approval issued','sourceHash':run.current_source_hash(),'graderHash':run.sha(Path(run.__file__)),'runAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'passed':sum(x['status']=='PASS' for x in rows),'failed':sum(x['status']=='FAIL' for x in rows),'results':rows};(run.K/'evidence/grader-self-tests.json').write_text(json.dumps(r,indent=2));print(json.dumps(r,indent=2));raise SystemExit(1 if r['failed'] else 0)
