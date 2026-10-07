#!/usr/bin/env python3
"""Release-note/metadata build over the existing public app. No old-source replay."""
from pathlib import Path
import ast,hashlib,importlib.util,json,re,shutil,subprocess
ROOT=Path(__file__).resolve().parent
VERSION=(ROOT/'VERSION').read_text().strip()
if not re.fullmatch(r'(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?',VERSION):
 raise ValueError('VERSION must be MAJOR.MINOR.PATCH, optionally with valid prerelease/build labels')
current=json.loads((ROOT/'releases/current.json').read_text())
if current['version']!=VERSION:raise ValueError('Review current.json and VERSION together')
pub=ROOT/'public'
# Run before any generated notes, bundle directory or checksums are changed.
# A previous source blob contained a literal truncation marker and invalid JS
# while its old immutable bundle continued to load. Never copy that source into
# a new release URL.
node=shutil.which('node')
if not node:raise RuntimeError('Node.js is required to validate web source before packaging')
for source in sorted(pub.glob('*.js')):
 contents=source.read_text()
 if re.search(r'…\s*\d+\s+tokens\s+truncated\s*…',contents):
  raise ValueError(f'Truncated source marker in {source.relative_to(ROOT)}')
 check=subprocess.run([node,'--check',str(source)],capture_output=True,text=True)
 if check.returncode:raise ValueError(f'Invalid JavaScript in {source.relative_to(ROOT)}: {check.stderr.strip()}')
spec=importlib.util.spec_from_file_location('notes',ROOT/'tools/render_release_notes.py')
notes=importlib.util.module_from_spec(spec);spec.loader.exec_module(notes);notes.render()
def replace_one(text,pattern,replacement):
 result,count=re.subn(pattern,replacement,text)
 if count!=1:raise ValueError(f'Expected exactly one stamp site: {pattern!r}; found {count}')
 return result
p=pub/'index.html';s=p.read_text()
s=replace_one(s,r'<meta name="app-version" content="[^"]+">',f'<meta name="app-version" content="{VERSION}">')
# Each release's JavaScript uses distinct URLs. An older service worker only
# intercepts its known URL list, so newly navigated HTML cannot receive old JS.
scripts=re.findall(r'<script src="\./(?:releases/[^/]+/)?([A-Za-z0-9-]+\.js)"></script>',s)
if len(scripts)!=16 or len(set(scripts))!=len(scripts):
 raise ValueError('Review the release script list before publishing')
bundle=pub/'releases'/VERSION
bundle.mkdir(parents=True,exist_ok=True)
for name in scripts:
 s=re.sub(rf'<script src="\./(?:releases/[^/]+/)?{name}"></script>',f'<script src="./releases/{VERSION}/{name}"></script>',s)
s=replace_one(s,r'<strong>Pose Roulette [^<]+ has not started\.</strong>',f'<strong>Pose Roulette {VERSION} has not started.</strong>')
s=replace_one(s,r'(<p class="menu-small" id="appVersion">)[^<]+(</p>)',rf'\g<1>Pose Roulette · v{VERSION} · early-access web\g<2>')
if 'id="releaseNotesLink"' not in s:
 s=s.replace('</p>\n  </div>\n</dialog>\n<dialog id="cameraDialog"',
   '</p>\n    <p class="menu-small"><a id="releaseNotesLink" href="./changelog.html" target="_blank" rel="noopener" style="display:inline-block;min-height:44px;padding:10px 0">What’s new · release history ↗</a></p>\n  </div>\n</dialog>\n<dialog id="cameraDialog"')
 if 'id="releaseNotesLink"' not in s:raise ValueError('Help link insertion point changed')
p.write_text(s)
# Stamp camera diagnostics before copying the immutable release scripts.
# Otherwise the new URL serves an old diagnostic version despite current HTML.
p=pub/'camera.js';s=p.read_text()
s=replace_one(s,r'(/\* Pose Roulette )\S+(?= — camera)',rf'\g<1>{VERSION}')
s=replace_one(s,r"(const info=\{version:)'[^']+'",rf"\g<1>'{VERSION}'")
p.write_text(s)
for name in dict.fromkeys([*scripts,'mask-worker.js','pose-worker.js','person-worker.js','reference-orientation.js']):
 shutil.copy2(pub/name,bundle/name)
p=pub/'sw.js';s=p.read_text()
s=replace_one(s,r"const VERSION='[^']+';",f"const VERSION='{VERSION}';")
paths=[f'./releases/{VERSION}/{name}' for name in dict.fromkeys([*scripts,'mask-worker.js','pose-worker.js','person-worker.js','reference-orientation.js'])]
old=ast.literal_eval(re.search(r'const ASSETS=(\[[^;]+);',s).group(1))
old=[item for item in old if not re.fullmatch(r'\./releases/[^/]+/[^/]+\.js',item)]
s=replace_one(s,r'const ASSETS=\[[^;]+;',f'const ASSETS={repr(list(dict.fromkeys([*old,*paths])))};')
for item in ['./changelog.html','./CHANGELOG.md','./CHANGELOG.engineering.md','./VERSIONING.md','./release.json','./releases/CHAT-RELEASE-TEMPLATE.md']:
 if item not in s:s=s.replace("const ASSETS=['./',",f"const ASSETS=['./','{item}',")
p.write_text(s)
manifest=json.loads((pub/'manifest.webmanifest').read_text());manifest['version']=VERSION
(pub/'manifest.webmanifest').write_text(json.dumps(manifest,indent=2)+'\n')
(pub/'release.json').write_text(json.dumps(current,indent=2)+'\n')
shutil.copy2(ROOT/'VERSIONING.md',pub/'VERSIONING.md')
shutil.copy2(ROOT/'CHANGELOG.engineering.md',pub/'CHANGELOG.engineering.md')
(pub/'releases').mkdir(exist_ok=True)
shutil.copy2(ROOT/'releases/CHAT-RELEASE-TEMPLATE.md',pub/'releases/CHAT-RELEASE-TEMPLATE.md')
readme=ROOT/'README.md'
text=readme.read_text()
text=re.sub(r'^# Pose Roulette v\S+',f'# Pose Roulette v{VERSION}',text,count=1)
text=re.sub(r'(The app/help metadata should say \*\*)v[^*]+',rf'\g<1>v{VERSION}',text,count=1)
readme.write_text(text)
shutil.copy2(ROOT/'README.md',pub/'README.md')
shutil.copy2(pub/'index.html',ROOT/'pose-roulette.html')
checksums=pub/'SHA256SUMS.txt'
previous=[line.split('  ',1)[1] for line in checksums.read_text().splitlines()]
previous=[name for name in previous if not re.fullmatch(r'releases/[^/]+/[^/]+\.js',name)]
names=sorted(set([*previous,*(path[2:] for path in paths)]))
checksums.write_text(''.join(f'{hashlib.sha256((pub/name).read_bytes()).hexdigest()}  {name}\n' for name in names))
print(f'Built notes + synchronized version {VERSION}.')
