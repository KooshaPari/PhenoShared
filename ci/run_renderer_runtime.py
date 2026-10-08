#!/usr/bin/env python3
"""Install isolated renderer QA pair, run actual instrumentation, collect proof.
Requires adb + an existing Android device/emulator; creates no hosted service.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tarfile
import io

PACKAGE='space.phenotype.pose.rendererqa'
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--serial');parser.add_argument('--bundle',default=str(Path(__file__).resolve().parent))
parser.add_argument('--output',default='renderer-runtime-results')
args=parser.parse_args()
bundle=Path(args.bundle);out=Path(args.output);out.mkdir(parents=True,exist_ok=True)
adb=['adb']+(['-s',args.serial] if args.serial else [])
receipt={'runtimeAttempted':False,'runtimeExecuted':False,'status':'BLOCKED','package':PACKAGE}
allowed={'receipt.json','cancellation-receipt.json','four-corners.png',
    'reference-corners.png','photo-corners.png','cancellation-fixture.png',
    'spin.mp4','reference.mp4','final.mp4','after-cancel.mp4'}
# Remove prior evidence even if this attempt is blocked before reaching adb.
for name in allowed | {'instrumentation.log'}:
    (out/name).unlink(missing_ok=True)
evidenceCleared=False

def collect():
    if not evidenceCleared:return
    proof=command(['exec-out','run-as',PACKAGE,'tar','-C','files/renderer-runtime','-cf','-','.'],30)
    with tarfile.open(fileobj=io.BytesIO(proof)) as archive:
        for member in archive.getmembers():
            name=Path(member.name).name
            if not member.isfile() or member.name not in {name,'./'+name} or name not in allowed:continue
            stream=archive.extractfile(member)
            if stream is not None:(out/name).write_bytes(stream.read())

def observe(log):
    # Instrumentation dispatch alone does not prove a test started.
    if re.search(rb'^INSTRUMENTATION_STATUS: (?:class|test)=',log,re.MULTILINE):
        receipt['runtimeExecuted']=True
    for name in ['receipt.json','cancellation-receipt.json']:
        path=out/name
        if path.exists():
            try:
                if json.loads(path.read_text()).get('status') in {'RUNNING','PASS','FAIL'}:
                    receipt['runtimeExecuted']=True
            except (ValueError,OSError):pass
def command(parts,timeout=60):
    return subprocess.run(adb+parts,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=timeout,check=True).stdout
try:
    manifest=json.loads((bundle/'manifest.json').read_text())
    receipt['productSourceRevision']=manifest['productSourceRevision'];receipt['qaBuildRevision']=manifest['qaBuildRevision']
    for name in ['target-debug.apk','android-test.apk']:
        with (bundle/name).open('rb') as file:
            actual=hashlib.file_digest(file,'sha256').hexdigest()
        if actual != manifest['apks'][name]['sha256']:
            raise RuntimeError(f'APK SHA-256 mismatch before installation: {name}')
    receipt['apkHashesVerified']=True
    command(['get-state'],10)
    receipt['deviceSerial']=command(['get-serialno'],10).decode().strip()
    receipt['sdk']=command(['shell','getprop','ro.build.version.sdk'],10).decode().strip()
    for file in ['target-debug.apk','android-test.apk']:
        command(['install','-r',str(bundle/file)],90)
    # Clear this isolated app's previous evidence before attempting the tests.
    command(['shell','run-as',PACKAGE,'rm','-rf','files/renderer-runtime'],10)
    evidenceCleared=True
    receipt['runtimeAttempted']=True;receipt['status']='RUNNING'
    log=b''
    instrumentationError=None
    try:
        log=command(['shell','am','instrument','-w','-r','-e','class','space.phenotype.pose.RecapRendererSmokeTest',
                     PACKAGE+'.test/androidx.test.runner.AndroidJUnitRunner'],450)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as error:
        log=error.stdout or b''
        if isinstance(log,str):log=log.encode()
        instrumentationError=error
    finally:
        (out/'instrumentation.log').write_bytes(log)
        observe(log)
        try:collect()
        except Exception as error:receipt['evidenceCollectionError']=str(error)
        observe(log)
    if instrumentationError is not None:raise instrumentationError
    measured=json.loads((out/'receipt.json').read_text())
    ownership=json.loads((out/'cancellation-receipt.json').read_text())
    if not re.search(rb'OK \(2 tests\)',log) or measured.get('status')!='PASS' or ownership.get('status')!='PASS':
        raise RuntimeError('Actual instrumentation or collected measurement receipts did not pass')
    receipt.update(status='PASS',instrumentedTestsPassed=2,segments=measured['segments'],cancellation=ownership)
except Exception as error:
    receipt['status']='FAIL' if receipt['runtimeAttempted'] else 'BLOCKED'
    receipt['error']=str(error)
finally:
    if receipt['runtimeAttempted']:
        try:command(['shell','am','force-stop',PACKAGE],10)
        except Exception:pass
    (out/'HOST-RECEIPT.json').write_text(json.dumps(receipt,indent=2)+'\n')
print(json.dumps(receipt,indent=2))
raise SystemExit(0 if receipt['status']=='PASS' else 1)

