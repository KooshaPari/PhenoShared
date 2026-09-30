"""L1 packaging behavior with simulated compiler output, never a delivered APK."""
import importlib.util, json, os, tempfile, unittest, zipfile
from pathlib import Path
from unittest.mock import patch
spec=importlib.util.spec_from_file_location('delivery',Path(__file__).with_name('package_delivery.py'))
delivery=importlib.util.module_from_spec(spec);spec.loader.exec_module(delivery)
class DeliveryTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name);self.project=self.root/'project';self.project.mkdir()
        (self.project/'pubspec.yaml').write_text('version: 0.5.2+2\n')
    def package(self):
        return delivery.package(self.project,self.root/'out','android','debug','a'*40)
    def test_missing_output_fails(self):
        with self.assertRaises(FileNotFoundError): self.package()
        self.assertFalse((self.root/'out/BUILD-MANIFEST.json').exists())
    def test_missing_source_revision_fails(self):
        with self.assertRaises(ValueError):delivery.package(self.project,self.root/'out','android','debug','main')
    @patch.object(delivery.subprocess,'check_output',return_value='{"frameworkVersion":"test-double"}')
    def test_manifest_preserves_device_unknown_and_relative_hashes(self,_):
        apk=self.project/'build/app/outputs/flutter-apk/app-debug.apk';apk.parent.mkdir(parents=True);
        with zipfile.ZipFile(apk,'w') as z:
            for name in ['AndroidManifest.xml','classes.dex','lib/arm64-v8a/libflutter.so']: z.writestr(name,b'NOT-REAL-TEST-FIXTURE')
        (self.project/'pubspec.lock').write_text('test fixture')
        result=self.package();self.assertFalse(result['evidence']['deviceInstalled']);self.assertFalse(result['evidence']['deviceAccepted'])
        self.assertEqual(result['sourceRevision'],'a'*40)
        for line in (self.root/'out/SHA256SUMS.txt').read_text().splitlines():
            digest,name=line.split('  ');self.assertNotIn('/',name);self.assertEqual(digest,delivery.hashlib.sha256((self.root/'out'/name).read_bytes()).hexdigest())
if __name__=='__main__':unittest.main()
