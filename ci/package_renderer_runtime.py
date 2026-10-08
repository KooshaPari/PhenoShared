#!/usr/bin/env python3
"""Bundle paired QA APKs and instructions; compilation never implies runtime PASS."""
import argparse
import hashlib
import json
import os
import re
from pathlib import Path
import shutil
import subprocess
import tempfile
import zipfile

parser=argparse.ArgumentParser()
parser.add_argument('--project',required=True);parser.add_argument('--destination',required=True)
parser.add_argument('--product-revision',required=True);parser.add_argument('--qa-revision',required=True)
args=parser.parse_args()
project=Path(args.project);destination=Path(args.destination);destination.mkdir(parents=True,exist_ok=True)
source=Path(__file__).resolve().parent
artifacts={
 'target-debug.apk':project/'build/app/outputs/apk/debug/app-debug.apk',
 'android-test.apk':project/'build/app/outputs/apk/androidTest/debug/app-debug-androidTest.apk',
}
checksums={};certificates={}
apksigner=shutil.which('apksigner')
if not apksigner:
    for key in ['ANDROID_SDK_ROOT','ANDROID_HOME']:
        sdk=os.environ.get(key)
        candidates=sorted((Path(sdk)/'build-tools').glob('*/apksigner')) if sdk else []
        if candidates:apksigner=str(candidates[-1]);break
if not apksigner:raise RuntimeError('Android SDK apksigner required to verify the paired compiled APKs')
for name,path in artifacts.items():
    if not path.is_file() or path.stat().st_size==0:raise RuntimeError(f'Missing actual compiled APK: {path}')
    checked=subprocess.run([apksigner,'verify','--verbose','--print-certs',str(path)],check=True,text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    signers=re.findall(r'Signer #(\d+) certificate SHA-256 digest: ([0-9a-fA-F]{64})',checked.stdout)
    if len(signers)!=1 or signers[0][0]!='1':
        raise RuntimeError(f'Expected exactly one measured signing certificate for {name}; got {len(signers)}')
    certificates[name]=signers[0][1].lower()
    (destination/(name+'.apksigner.txt')).write_text(checked.stdout)
    shutil.copy2(path,destination/name)
    with path.open('rb') as file:checksums[name]=hashlib.file_digest(file,'sha256').hexdigest()
if len(set(certificates.values()))!=1:raise RuntimeError('Target/test APK signing certificates differ')
shutil.copy2(source/'run_renderer_runtime.py',destination/'run_renderer_runtime.py')
support_names=['run_renderer_runtime.py']+[name+'.apksigner.txt' for name in artifacts]
support_hashes={name:hashlib.sha256((destination/name).read_bytes()).hexdigest() for name in support_names}
manifest={'format':'pose-roulette-renderer-device-qa','version':1,'productSourceRevision':args.product_revision,
 'qaBuildRevision':args.qa_revision,'runtimeExecuted':False,'runtimeStatus':'UNEXECUTED',
 'package':'space.phenotype.pose.rendererqa','testPackage':'space.phenotype.pose.rendererqa.test',
 'scope':'Actual production RecapRenderer; generated fixtures only. Target app is isolated from product installation/data.',
 'expectedTests':2,'expectedSourcePalettes':{'spin':['red','green','blue','yellow'],'reference':['red','blue','yellow','green'],'final':['red','green','yellow','blue']},
 'cancellationRequiresActiveEncoderStack':True,'expectedSegmentSamples':{'spin':61,'reference':31,'final':62},
 'expectedVideo':{'width':720,'height':1280,'fps':24,'mime':'video/avc','audioTracks':0},
 'pairSameSigningCertificateVerified':True,'signerCertificateSha256':next(iter(certificates.values())),
 'apks':{name:{'bytes':(destination/name).stat().st_size,'sha256':digest} for name,digest in checksums.items()},
 'supportFiles':{name:{'bytes':(destination/name).stat().st_size,'sha256':digest} for name,digest in support_hashes.items()},
 'limitations':['Build artifact is not a runtime test result','Requires an existing adb Android target, no hosted device service provisioned']}
(destination/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
(destination/'README.txt').write_text('''Pose Roulette actual Android renderer QA

This bundle has NOT executed runtime tests. The manifest says runtimeExecuted:false.
Generated four-quadrant PNG inputs contain no user images. Tests call the actual
production RecapRenderer, then measure actual H.264 files and decode sample frames.

Prerequisites: Python 3.11+, Android platform-tools (adb), existing Android 7+ device
or eligible emulator with USB/debug access. No cloud account or payment required.
The isolated package space.phenotype.pose.rendererqa leaves product app data intact.

1. Connect the existing Android target. Run: adb devices
2. Verify files: sha256sum -c SHA256SUMS.txt  (macOS: shasum -a 256 -c SHA256SUMS.txt)
3. Run: python3 run_renderer_runtime.py --output renderer-runtime-results
   If multiple devices exist, add: --serial DEVICE_SERIAL
4. Inspect HOST-RECEIPT.json plus instrumentation.log and both Android JSON receipts.
   A completed build or successful APK install is never treated as runtime PASS.

Manual equivalent:
adb install -r target-debug.apk
adb install -r android-test.apk
adb shell am instrument -w -r -e class space.phenotype.pose.RecapRendererSmokeTest space.phenotype.pose.rendererqa.test/androidx.test.runner.AndroidJUnitRunner
adb exec-out run-as space.phenotype.pose.rendererqa tar -C files/renderer-runtime -cf - . > renderer-proof.tar

Assertions: actual video-only 720x1280 AVC tracks; 61/31/62 samples; zero-origin,
strictly increasing PTS within 2 microseconds of 24fps; decoded quadrant colors
in correct corners with distinct source palettes; cancellation after actual encoder
frame submission plus a recorded active encode/draw-or-submit worker stack
settles the old job, removes its output and permits a concurrent replacement.
If no active stack is observed, the test fails instead of certifying cancellation.
The worker can advance between observation and cancel; blocked-driver behavior
remains unverified. Only generated image fixtures are collected.
The helper has a 450-second instrumentation deadline and force-stops QA app afterward.
Emulator/codec failures are reported as FAIL or BLOCKED; they are not mock passes.

Cleanup (optional):
adb uninstall space.phenotype.pose.rendererqa.test
adb uninstall space.phenotype.pose.rendererqa
''')
archive=destination.parent/'PoseRoulette-renderer-device-QA.zip'
# A reused destination may contain a previous runtime PASS or old videos.
# Compile-only deliveries must contain only this invocation's declared files.
package_names=sorted(list(artifacts)+support_names+['manifest.json','README.txt'])
all_hashes={name:hashlib.sha256((destination/name).read_bytes()).hexdigest() for name in package_names}
(destination/'SHA256SUMS.txt').write_text(''.join(f'{digest}  {name}\n' for name,digest in all_hashes.items()))
package_names.append('SHA256SUMS.txt')
temporary=None
try:
    with tempfile.NamedTemporaryFile(dir=archive.parent,prefix='.renderer-qa-',suffix='.zip',delete=False) as file:
        temporary=Path(file.name)
    with zipfile.ZipFile(temporary,'w',compression=zipfile.ZIP_DEFLATED) as output:
        for name in package_names:output.write(destination/name,name)
    with zipfile.ZipFile(temporary) as output:
        if output.testzip() is not None:raise RuntimeError('Generated QA archive failed CRC verification')
    os.replace(temporary,archive)
finally:
    if temporary is not None:temporary.unlink(missing_ok=True)
print(archive)

