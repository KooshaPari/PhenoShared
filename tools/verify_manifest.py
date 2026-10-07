#!/usr/bin/env python3
"""Verify the delivered snapshot. A checksum detects drift, not authenticity or independent approval."""
from pathlib import Path
import json,hashlib,sys,argparse
K=Path(__file__).resolve().parents[1]
def main():
 ap=argparse.ArgumentParser();ap.add_argument('--allow-extra',action='store_true',help='For a working copy only; never conceals a missing/changed recorded file.');a=ap.parse_args()
 p=K/'RELEASE_MANIFEST.json'
 if not p.exists():print('BLOCKED: RELEASE_MANIFEST.json missing');return 2
 d=json.loads(p.read_text());seen=set();bad=[]
 for row in d['files']:
  name=row['path'];f=(K/name).resolve()
  if name in seen or not f.is_relative_to(K) or not f.is_file():bad.append((name,'duplicate/unsafe/missing'));continue
  seen.add(name)
  if f.stat().st_size!=row['bytes'] or hashlib.sha256(f.read_bytes()).hexdigest()!=row['sha256']:bad.append((name,'changed bytes'))
 actual={str(x.relative_to(K)) for x in K.rglob('*') if x.is_file() and x.name!='RELEASE_MANIFEST.json' and '__pycache__' not in x.parts and '.pytest_cache' not in x.parts}
 if not a.allow_extra:
  for name in sorted(actual-seen):bad.append((name,'unrecorded file'))
 print(json.dumps({'result':'PASS' if not bad else 'FAIL','checked':len(d['files']),'differences':bad,'scope':'Snapshot integrity only; store this manifest digest outside agent-editable storage before trusting it as a baseline.'},indent=2))
 return 1 if bad else 0
if __name__=='__main__':raise SystemExit(main())
