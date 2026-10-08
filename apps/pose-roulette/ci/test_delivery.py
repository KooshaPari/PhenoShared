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
        (self.project/'pubspec.yaml').write_text('version: 0.5.8+8\n')
        environment=patch.dict(os.environ, {}, clear=True)
        environment.start();self.addCleanup(environment.stop)
    def package(self):
        return delivery.package(self.project,self.root/'out','android','debug','a'*40)
    def test_missing_output_fails(self):
        with self.assertRaises(FileNotFoundError): self.package()
        self.assertFalse((self.root/'out/BUILD-MANIFEST.json').exists())
    def test_missing_source_revision_fails(self):
        with self.assertRaises(ValueError):delivery.package(self.project,self.root/'out','android','debug','main')
    def test_provider_provenance_and_unknown_host(self):
        for environment, expected in [
            ({'BITRISE_BUILD_SLUG':'bitrise-run'}, {'provider':'bitrise','runId':'bitrise-run'}),
            ({'CM_BUILD_ID':'cm-run'}, {'provider':'codemagic','runId':'cm-run'}),
            ({'GITHUB_RUN_ID':'123'}, {'provider':'github','runId':'123'}),
            ({'BITRISE_BUILD_SLUG':''}, {'provider':'other','runId':None}),
        ]:
            with self.subTest(environment=environment):
                self.assertEqual(delivery.build_provenance(environment), expected)
    def test_hosted_provider_wins_over_inherited_ci_variables(self):
        result=delivery.build_provenance({'BITRISE_BUILD_SLUG':'actual-run','GITHUB_RUN_ID':'inherited-run','UNRELATED_SECRET':'not-exported'})
        self.assertEqual(result, {'provider':'bitrise','runId':'actual-run'})
    @patch.object(delivery.subprocess,'check_output',return_value='{"frameworkVersion":"test-double"}')
    @patch.dict(os.environ, {'BITRISE_BUILD_SLUG':'fixture-run'})
    def test_manifest_preserves_device_unknown_and_relative_hashes(self,_):
        apk=self.project/'build/app/outputs/flutter-apk/app-debug.apk';apk.parent.mkdir(parents=True);
        with zipfile.ZipFile(apk,'w') as z:
            for name in ['AndroidManifest.xml','classes.dex','lib/arm64-v8a/libflutter.so']: z.writestr(name,b'NOT-REAL-TEST-FIXTURE')
        (self.project/'pubspec.lock').write_text('test fixture')
        result=self.package();self.assertFalse(result['evidence']['deviceInstalled']);self.assertFalse(result['evidence']['deviceAccepted'])
        self.assertEqual(result['sourceRevision'],'a'*40)
        self.assertEqual(result['provider'],'bitrise');self.assertEqual(result['runId'],'fixture-run')
        for line in (self.root/'out/SHA256SUMS.txt').read_text().splitlines():
            digest,name=line.split('  ');self.assertNotIn('/',name);self.assertEqual(digest,delivery.hashlib.sha256((self.root/'out'/name).read_bytes()).hexdigest())
        bundle=self.root/'out'/'PoseRoulette-0.5.8-build8-android-arm64-debug-delivery.zip'
        with zipfile.ZipFile(bundle) as archive:
            self.assertIsNone(archive.testzip())
            self.assertEqual(set(archive.namelist()),{result['artifact'],'pubspec.lock','BUILD-MANIFEST.json','KNOWN-ISSUES.md','SHA256SUMS.txt'})
            for line in archive.read('SHA256SUMS.txt').decode().splitlines():
                digest,name=line.split('  ')
                self.assertEqual(digest,delivery.hashlib.sha256(archive.read(name)).hexdigest())
    @patch.object(delivery.subprocess,'check_output',return_value='{"frameworkVersion":"test-double"}')
    def test_successive_builds_have_distinct_artifact_and_bundle_names(self,_):
        apk=self.project/'build/app/outputs/flutter-apk/app-debug.apk';apk.parent.mkdir(parents=True)
        with zipfile.ZipFile(apk,'w') as z:
            for name in ['AndroidManifest.xml','classes.dex','lib/arm64-v8a/libflutter.so']:z.writestr(name,b'NOT-REAL-TEST-FIXTURE')
        (self.project/'pubspec.lock').write_text('test fixture')
        for counter in (10,11):
            (self.project/'pubspec.yaml').write_text(f'version: 0.5.8+{counter}\n')
            result=self.package()
            self.assertEqual(result['version'],f'0.5.8+{counter}')
            self.assertEqual(result['artifact'],f'PoseRoulette-0.5.8-build{counter}-android-arm64-debug.apk')
        out=self.root/'out'
        self.assertEqual(len(list(out.glob('*.apk'))),2)
        for counter in (10,11):
            bundle=out/f'PoseRoulette-0.5.8-build{counter}-android-arm64-debug-delivery.zip'
            with zipfile.ZipFile(bundle) as archive:
                manifest=json.loads(archive.read('BUILD-MANIFEST.json'))
                self.assertEqual(manifest['version'],f'0.5.8+{counter}')
                self.assertIn(manifest['artifact'],archive.namelist())
    def test_invalid_native_build_identity_fails_before_artifact_access(self):
        for version in ('0.5.8','0.5.8+0','0.5.8+alpha','0.5.8+11/unsafe'):
            with self.subTest(version=version):
                (self.project/'pubspec.yaml').write_text(f'version: {version}\n')
                with self.assertRaises(ValueError):self.package()
if __name__=='__main__':unittest.main()
