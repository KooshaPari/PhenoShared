#!/usr/bin/env python3
"""Release-note/metadata build over the existing public app. No old-source replay."""
from pathlib import Path
import importlib.util,json,re,shutil
ROOT=Path(__file__).resolve().parent
VERSION=(ROOT/'VERSION').read_text().strip()
if not re.fullmatch(r'(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?',VERSION):
 raise ValueError('VERSION must be MAJOR.MINOR.PATCH, optionally with valid prerelease/build labels')
current=json.loads((ROOT/'releases/current.json').read_text())
if current['version']!=VERSION:raise ValueError('Review current.json and VERSION together')
spec=importlib.util.spec_from_file_location('notes',ROOT/'tools/render_release_notes.py')
notes=importlib.util.module_from_spec(spec);spec.loader.exec_module(notes);notes.render()
pub=ROOT/'public'
def replace_one(text,pattern,replacement):
 result,count=re.subn(pattern,replacement,text)
 if count!=1:raise ValueError(f'Expected exactly one stamp site: {pattern!r}; found {count}')
 return result
p=pub/'index.html';s=p.read_text()
s=replace_one(s,r'<meta name="app-version" content="[^"]+">',f'<meta name="app-version" content="{VERSION}">')
s=replace_one(s,r'<strong>Pose Roulette [^<]+ has not started\.</strong>',f'<strong>Pose Roulette {VERSION} has not started.</strong>')
s=replace_one(s,r'(<p class="menu-small" id="appVersion">)[^<]+(</p>)',rf'\g<1>Pose Roulette · v{VERSION} · early-access web\g<2>')
if 'id="releaseNotesLink"' not in s:
 s=s.replace('</p>\n  </div>\n</dialog>\n<dialog id="cameraDialog"',
   '</p>\n    <p class="menu-small"><a id="releaseNotesLink" href="./changelog.html" target="_blank" rel="noopener" style="display:inline-block;min-height:44px;padding:10px 0">What’s new · release history ↗</a></p>\n  </div>\n</dialog>\n<dialog id="cameraDialog"')
 if 'id="releaseNotesLink"' not in s:raise ValueError('Help link insertion point changed')
p.write_text(s)
p=pub/'camera.js';s=p.read_text()
s=replace_one(s,r'(/\* Pose Roulette )\S+(?= — camera)',rf'\g<1>{VERSION}')
s=replace_one(s,r"(const info=\{version:)'[^']+'",rf"\g<1>'{VERSION}'")
p.write_text(s)
p=pub/'sw.js';s=p.read_text()
s=replace_one(s,r"const VERSION='[^']+';",f"const VERSION='{VERSION}';")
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
print(f'Built notes + synchronized version {VERSION}; no perception/capture algorithms modified.')
