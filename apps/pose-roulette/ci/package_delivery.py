"""Package actual compiler output; never turn missing binaries into success."""
from pathlib import Path
import argparse, datetime, hashlib, json, os, re, shutil, subprocess, zipfile

def build_provenance(environ=None):
    """Record the actual host without exporting unrelated environment data."""
    environ = os.environ if environ is None else environ
    for provider, variable in (
        ('bitrise', 'BITRISE_BUILD_SLUG'),
        ('codemagic', 'CM_BUILD_ID'),
        ('github', 'GITHUB_RUN_ID'),
    ):
        if environ.get(variable):
            return {'provider': provider, 'runId': environ[variable]}
    return {'provider': 'other', 'runId': None}

def package(project, destination, platform, variant, source_revision):
    project, destination = Path(project).resolve(), Path(destination).resolve()
    version = re.search(r'^version:\s*(\S+)', (project/'pubspec.yaml').read_text(), re.M).group(1)
    version_parts = re.fullmatch(r'(\d+\.\d+\.\d+)\+([1-9]\d*)', version)
    if not version_parts:
        raise ValueError('A product version and positive numeric native build counter are required')
    product_version, build_number = version_parts.groups()
    artifact_version = f'{product_version}-build{build_number}'
    if not re.fullmatch(r'[0-9a-f]{40}', source_revision):
        raise ValueError('An exact 40-character source commit is required')
    if platform == 'android':
        if variant not in ('debug', 'release'):
            raise ValueError('Android variant must be debug or release')
        source = project/f'build/app/outputs/flutter-apk/app-{variant}.apk'
        name = f'PoseRoulette-{artifact_version}-android-arm64-{variant}.apk'
        installable, signing = True, 'development key; not store distribution'
    elif platform == 'ios' and variant == 'unsigned':
        source = project/'build/ios/iphoneos/Runner.app'
        name = f'PoseRoulette-{artifact_version}-ios-UNSIGNED-NOT-INSTALLABLE.app.zip'
        installable, signing = False, 'unsigned'
    else:
        raise ValueError('This packager only handles Android or unsigned iOS')
    lock = project/'pubspec.lock'
    if not source.exists() or not lock.is_file():
        raise FileNotFoundError('Compiler output and resolved dependency lock are required')
    if source.is_file() and source.stat().st_size == 0:
        raise ValueError('Compiler output is empty')
    if source.is_dir() and not (source/'Runner').is_file():
        raise ValueError('iOS app bundle has no Runner executable')
    if platform == 'android':
        with zipfile.ZipFile(source) as apk:
            names = set(apk.namelist())
            if not {'AndroidManifest.xml', 'classes.dex', 'lib/arm64-v8a/libflutter.so'} <= names:
                raise ValueError('APK is missing Android manifest, dex, or arm64 Flutter runtime')
            if apk.testzip() is not None:
                raise ValueError('APK has corrupt entries')
    destination.mkdir(parents=True, exist_ok=True)
    artifact = destination/name
    if platform == 'android':
        shutil.copy2(source, artifact)
    else:
        subprocess.run(['ditto', '-c', '-k', '--keepParent', str(source), str(artifact)], check=True)
    shutil.copy2(lock, destination/'pubspec.lock')
    flutter = json.loads(subprocess.check_output(['flutter', '--version', '--machine'], text=True))
    digest = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
    manifest = {
        'schema': 1, 'product': 'Pose Roulette', 'version': version,
        'sourceRevision': source_revision, 'platform': platform, 'variant': variant,
        'architecture': 'arm64', 'artifact': name, 'sha256': digest(artifact),
        'installableFormat': installable, 'signing': signing,
        'builtAt': datetime.datetime.now(datetime.timezone.utc).isoformat(),
        'flutter': flutter, 'dependencyLockSha256': digest(lock),
        **build_provenance(),
        'evidence': {'compiled': True, 'deviceInstalled': False, 'deviceAccepted': False},
    }
    (destination/'BUILD-MANIFEST.json').write_text(json.dumps(manifest, indent=2)+'\n')
    (destination/'KNOWN-ISSUES.md').write_text(
        '# Native alpha qualification\n\n'
        '- Physical installation, camera quality, model accuracy and thermals are not established by this build.\n'
        '- Guide matching is experimental. No gallery-quality segmentation claim.\n'
        '- Android uses a development signing key; later key changes may require uninstalling and losing app data.\n'
        '- Unsigned iOS output is not installable. Signing and a distribution path remain separate gates.\n')
    names = [name, 'pubspec.lock', 'BUILD-MANIFEST.json', 'KNOWN-ISSUES.md']
    (destination/'SHA256SUMS.txt').write_text(''.join(f'{digest(destination/n)}  {n}\n' for n in names))
    if platform == 'android':
        # One portable delivery contains the APK and its provenance together.
        bundle = destination/f'PoseRoulette-{artifact_version}-android-arm64-{variant}-delivery.zip'
        with zipfile.ZipFile(bundle, 'w', compression=zipfile.ZIP_DEFLATED) as archive:
            for n in names + ['SHA256SUMS.txt']:
                archive.write(destination/n, n)
    return manifest

if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--project', required=True); p.add_argument('--destination', required=True)
    p.add_argument('--platform', choices=['android', 'ios'], required=True)
    p.add_argument('--variant', choices=['debug', 'release', 'unsigned'], required=True)
    p.add_argument('--source-revision', required=True)
    args = p.parse_args()
    print(json.dumps(package(args.project, args.destination, args.platform, args.variant, args.source_revision), indent=2))
