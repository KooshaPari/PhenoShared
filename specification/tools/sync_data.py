#!/usr/bin/env python3
"""Rebuild deterministic mirrors for both contract namespaces and all registers."""
from pathlib import Path
import csv,json,re,yaml
P=Path(__file__).resolve().parents[1]
def read(n): return json.loads((P/n).read_text())
def write(n,x): (P/n).write_text(json.dumps(x,indent=2,ensure_ascii=False)+'\n')
r=read('data/requirements.json'); w=read('data/wbs.json')
write('data/traceability.json',[{'requirement_id':x['id'],'verification_plans':x['verification'],'work_packages':[a['id'] for a in w if x['id'] in a['requirement_ids']],'status':x['status']} for x in r])
for directory,namespace in [('contracts','target'),('contracts/v1','v1')]:
 a=read(directory+'/openapi.json'); definitions=a['components']['schemas']
 (P/directory/'openapi.yaml').write_text(yaml.safe_dump(a,sort_keys=False,allow_unicode=True))
 for name,definition in definitions.items():
  needed=set(re.findall(r'#/components/schemas/([^" ]+)',json.dumps(definition))); pending=list(needed)
  while pending:
   k=pending.pop()
   if k not in definitions: raise ValueError(f'Unresolved schema: {directory}/{k}')
   for child in re.findall(r'#/components/schemas/([^" ]+)',json.dumps(definitions[k])):
    if child not in needed:needed.add(child);pending.append(child)
  def convert(d):return json.loads(json.dumps(d).replace('#/components/schemas/','#/$defs/'))
  schema={'$schema':'https://json-schema.org/draft/2020-12/schema','$id':f'https://basket.invalid/schemas/{namespace}/{name}',**convert(definition),'$defs':{k:convert(definitions[k]) for k in sorted(needed)}}
  write(directory+f'/{name}.schema.json',schema)
for file in sorted((P/'data').glob('*.json')):
 rows=json.loads(file.read_text())
 if isinstance(rows,list) and rows and all(isinstance(x,dict) for x in rows):
  fields=list(dict.fromkeys(k for row in rows for k in row))
  with file.with_suffix('.csv').open('w',newline='') as f:
   out=csv.DictWriter(f,fieldnames=fields);out.writeheader()
   for row in rows:out.writerow({k:json.dumps(v,ensure_ascii=False) if isinstance(v,(list,dict)) else v for k,v in row.items()})
print('Both API namespaces, standalone schemas, traceability and CSV mirrors synchronized.')
