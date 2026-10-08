"""Host packaging controls with mocked signing output; never Android evidence."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import zipfile

SCRIPT=Path(__file__).resolve().parents[1]/'ci/package_renderer_runtime.py'

class PackagerIntegrity(unittest.TestCase):
    def setUp(self):
        self.temporary=tempfile.TemporaryDirectory()
        self.root=Path(self.temporary.name)
        self.project=self.root/'project'
        self.destination=self.root/'delivery'
        self.destination.mkdir()
        for relative,content in [('build/app/outputs/apk/debug/app-debug.apk',b'fake target bytes'),
                                 ('build/app/outputs/apk/androidTest/debug/app-debug-androidTest.apk',b'fake test bytes')]:
            path=self.project/relative;path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(content)
        tools=self.root/'tools';tools.mkdir()
        signer=tools/'apksigner'
        signer.write_text('#!'+sys.executable+'\nimport os,sys\n'
                          'digest="a"*64\n'
                          'if os.environ.get("MOCK_MISMATCH") and "androidTest" in sys.argv[-1]: digest="b"*64\n'
                          'print("Signer #1 certificate SHA-256 digest: "+digest)\n'
                          'if os.environ.get("MOCK_SECOND_SIGNER"): print("Signer #2 certificate SHA-256 digest: "+"c"*64)\n')
        signer.chmod(0o755)
        self.environment={**os.environ,'PATH':str(tools)+os.pathsep+os.environ.get('PATH','')}
    def tearDown(self):self.temporary.cleanup()
    def run_package(self):
        return subprocess.run([sys.executable,str(SCRIPT),'--project',str(self.project),
                               '--destination',str(self.destination),'--product-revision','product-test',
                               '--qa-revision','qa-test'],env=self.environment,capture_output=True,text=True)
    def open_archive(self):return zipfile.ZipFile(self.root/'PoseRoulette-renderer-device-QA.zip')
    def test_old_pass_and_extra_files_never_ship(self):
        for name in ['HOST-RECEIPT.json','receipt.json','spin.mp4','private-photo.png']:
            (self.destination/name).write_text('stale PASS or unrelated bytes')
        result=self.run_package();self.assertEqual(0,result.returncode,result.stderr)
        with self.open_archive() as archive:
            self.assertEqual(8,len(archive.namelist()))
            self.assertFalse({'HOST-RECEIPT.json','receipt.json','spin.mp4','private-photo.png'} & set(archive.namelist()))
            manifest=json.loads(archive.read('manifest.json'))
            self.assertFalse(manifest['runtimeExecuted'])
            self.assertEqual('UNEXECUTED',manifest['runtimeStatus'])
            self.assertIsNone(archive.testzip())
    def test_checksums_cover_every_payload_and_detect_helper_tampering(self):
        self.assertEqual(0,self.run_package().returncode)
        with self.open_archive() as archive:
            sums=dict(line.split('  ',1)[::-1] for line in archive.read('SHA256SUMS.txt').decode().splitlines())
            self.assertEqual(set(archive.namelist())-{'SHA256SUMS.txt'},set(sums))
            for name,digest in sums.items():self.assertEqual(digest,hashlib.sha256(archive.read(name)).hexdigest())
            runner=archive.read('run_renderer_runtime.py')
            self.assertNotEqual(sums['run_renderer_runtime.py'],hashlib.sha256(runner+b'\n# altered').hexdigest())
            manifest=json.loads(archive.read('manifest.json'))
            self.assertEqual(sums['run_renderer_runtime.py'],manifest['supportFiles']['run_renderer_runtime.py']['sha256'])
    def test_different_signing_certificates_fail_before_archive_publish(self):
        self.environment['MOCK_MISMATCH']='1'
        result=self.run_package();self.assertNotEqual(0,result.returncode)
        self.assertIn('signing certificates differ',result.stderr)
        self.assertFalse((self.root/'PoseRoulette-renderer-device-QA.zip').exists())
    def test_unaccounted_second_signer_rejected(self):
        self.environment['MOCK_SECOND_SIGNER']='1'
        result=self.run_package();self.assertNotEqual(0,result.returncode)
        self.assertIn('Expected exactly one measured signing certificate',result.stderr)
        self.assertFalse((self.root/'PoseRoulette-renderer-device-QA.zip').exists())

if __name__=='__main__':unittest.main(verbosity=2)
