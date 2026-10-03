#!/usr/bin/env python3
"""Validate release identity and migration invariants; never mark model tests passed."""
from pathlib import Path
import hashlib,json,re,sys
ROOT=Path(__file__).resolve().parents[1]
# SemVer 2.0 grammar: no leading zeros in numeric identifiers.
SEMVER=r'(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?'
checks=[]
def check(name,condition):
 if not condition:raise AssertionError(name)
 checks.append(name);print('PASS',name)
v=(ROOT/'VERSION').read_text().strip();pub=ROOT/'public'
current=json.loads((ROOT/'releases/current.json').read_text());hist=json.loads((ROOT/'releases/history.json').read_text())
check('Product version is strict SemVer',re.fullmatch(SEMVER,v) is not None)
check('Migration version is not a floating-point conversion',v=='0.5.0' if current['release_kind'].startswith('SemVer migration') else True)
check('Current manifest/history/VERSION agree',current['version']==hist['current_version']==v)
index=(pub/'index.html').read_text();camera=(pub/'camera.js').read_text();sw=(pub/'sw.js').read_text()
check('Page metadata uses current version',f'<meta name="app-version" content="{v}">' in index)
check('README version matches and public copy agrees',(ROOT/'README.md').read_text().startswith(f'# Pose Roulette v{v}\n') and (ROOT/'README.md').read_bytes()==(pub/'README.md').read_bytes())
check('Help version uses current version',f'id="appVersion">Pose Roulette · v{v}' in index)
check('Startup notice uses current version',f'Pose Roulette {v} has not started.' in index)
check('Camera diagnostic version uses current version',f"const info={{version:'{v}'" in camera)
check('App-shell service worker uses current version',f"const VERSION='{v}';" in sw)
check('Manifest version uses current version',json.loads((pub/'manifest.webmanifest').read_text())['version']==v)
check('Public release identity matches source identity',json.loads((pub/'release.json').read_text())==current)
check('What is new link exists only once',index.count('id="releaseNotesLink"')==1)
check('Change history opens separately',bool(re.search(r'id="releaseNotesLink"[^>]*target="_blank"[^>]*rel="noopener"',index)))
check('No storage/cache invalidation from mere rename',
 "4.9.0-human-aware-preprocess" in index and "4.9.0-human-aware-preprocess" in (pub/'preprocess.js').read_text()
 and "const MODEL_CACHE='pose-roulette-ai-assets-4.8';" in sw)
check('Deck format and schema retained',"format: 'pose-roulette', version: 1" in index)
check('Independent technical and user notes',all((ROOT/p).is_file() for p in ['CHANGELOG.md','CHANGELOG.engineering.md','VERSIONING.md','releases/CHAT-RELEASE-TEMPLATE.md']))
check('No duplicate release ids',len(hist['releases'])==len({r['id'] for r in hist['releases']}))
check('New baseline is latest and initial release survives',hist['releases'][0]['semver']==v and hist['releases'][-1]['id']=='legacy-first')
check('Unconfirmed v4.0 and v4.6 are not marked shipped',all(r['availability']=='Source checkpoint' for r in hist['releases'] if r['id'] in ['checkpoint-4-0','checkpoint-4-6']))
check('Known 34/72 stall retained in history',any('34%' in s and '72%' in s for r in hist['releases'] for s in r['limits']))
check('Native compile is separate from physical acceptance', 'phone acceptance pending' in current['platforms']['android'] and 'signing paused' in current['platforms']['ios'])
check('No phantom old v2.x release',not any(r['label'].startswith('v2.') for r in hist['releases']))
# Self-contained public page must not send data to third-party services.
page=(pub/'changelog.html').read_text()
check('Public history is self-contained',not re.search(r'(?:src|href)="https?://',page) and 'fetch(' not in page)
check('All note assets are cached together',all(f"'{p}'" in sw for p in ['./changelog.html','./CHANGELOG.md','./VERSIONING.md','./release.json']))
# URLS precache contains only actual local files (apart from the root URL).
assets=re.search(r'const ASSETS=\[([^\]]+)\]',sw).group(1)
check('App-shell precache paths exist',all((pub/path[2:]).exists() for path in re.findall(r"'([^']+)'",assets) if path!='./'))
check('Readable notes share one reviewed history generator','releases/history.json' in (ROOT/'tools/render_release_notes.py').read_text())
# Compare runtime algorithms byte-for-byte against preserved v5.0 when available.
legacy=ROOT.parent/'pose-roulette-v5.0-vercel.zip'
if legacy.exists() and current['release_kind'].startswith('SemVer migration'):
 from zipfile import ZipFile
 with ZipFile(legacy) as z:
  unchanged=[n for n in z.namelist() if n.endswith('.js') and n not in ['camera.js','sw.js']]
  check('Perception/registration/grading/recap modules unchanged',all(z.read(n)==(pub/n).read_bytes() for n in unchanged))
  old=z.read('camera.js').decode();new=camera
  for pattern in [r'(/\* Pose Roulette )\S+',r"(const info=\{version:)'[^']+'"]:
   old=re.sub(pattern,r'\1<version>',old);new=re.sub(pattern,r'\1<version>',new)
  check('Camera code changes are version stamps only',old==new)
report={'suite':'Release identity and history integrity','passed':len(checks),'checks':checks,
 'does_not_certify':['Actual neural inference','Target-phone cameras','Native compile or installation','Resolution of previous processing/matching bugs']}
out=ROOT/'evidence-versioning';out.mkdir(exist_ok=True)
(out/'release-validation.json').write_text(json.dumps(report,indent=2)+'\n')
print(len(checks),'release-identity checks passed')
