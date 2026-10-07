#!/usr/bin/env python3
"""Record actual JUnit test counts; do not convert them to product qualification."""
from pathlib import Path
import json,xml.etree.ElementTree as ET
P=Path(__file__).resolve().parents[1]
r=ET.parse(P/'evidence/pytest.xml').getroot();suites=[r] if r.tag=='testsuite' else list(r.iter('testsuite'))
x={k:sum(int(s.get(k,'0')) for s in suites) for k in ['tests','failures','errors','skipped']}
x['passed']=x['tests']-x['failures']-x['errors']-x['skipped']
x.update(scope='Offline selected reference rules, schemas, source traces and artifact consistency; not product or live-service qualification.',database='not executed',typescript='See evidence/typescript.txt; record only after successful strict noEmit command.')
(P/'evidence/verification.json').write_text(json.dumps(x,indent=2)+'\n')
print(json.dumps(x,indent=2))
