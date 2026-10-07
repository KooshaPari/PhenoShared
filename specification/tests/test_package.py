from pathlib import Path
import json,re
import pytest
from jsonschema import Draft202012Validator, FormatChecker, ValidationError
ROOT=Path(__file__).resolve().parents[1]
def load(n):return json.loads((ROOT/n).read_text())
R=load('data/requirements.json'); V=load('data/verification.json'); W=load('data/wbs.json')
API=load('contracts/openapi.json')

def sample(schema):
 if 'oneOf' in schema:
  branch=schema['oneOf'][0];result=sample(branch)
  if result.get('metric','').startswith('price.'):
   result['value']=10000;result['currency']='USD'
  return result
 if '$ref' in schema:return sample(API['components']['schemas'][schema['$ref'].split('/')[-1]])
 if 'enum' in schema:return schema['enum'][0]
 t=schema.get('type');t=next((x for x in t if x!='null'),None) if isinstance(t,list) else t
 if t=='object':return {k:sample(schema['properties'][k]) for k in schema.get('required',[])}
 if t=='array':return [sample(schema['items']) for _ in range(schema.get('minItems',0))]
 if t=='integer':return max(0,schema.get('minimum',0))
 if t=='number':return max(0,schema.get('minimum',0))
 if t=='boolean':return False
 if t=='string':
  if schema.get('format')=='date-time':return '2026-10-04T12:00:00Z'
  if schema.get('format')=='uri':return 'https://example.invalid/reference'
  if schema.get('pattern')=='^[A-Z]{3}$':return 'USD'
  return 'example'+'x'*max(0,schema.get('minLength',0)-7)
 if t=='null':return None
 return {}

@pytest.mark.parametrize('name',sorted(API['components']['schemas']))
def test_schema_example(name):
 schema=load(f'contracts/{name}.schema.json');Draft202012Validator.check_schema(schema)
 Draft202012Validator(schema,format_checker=FormatChecker()).validate(sample(API['components']['schemas'][name]))

@pytest.mark.parametrize('name', ['Money','Observation','Quote','WatchRule','SourcePolicy','ApprovalRequest'])
def test_unknown_fields_rejected(name):
 schema=load(f'contracts/{name}.schema.json'); data=sample(API['components']['schemas'][name]);data['execute_arbitrary_code']='forbidden'
 with pytest.raises(ValidationError):Draft202012Validator(schema,format_checker=FormatChecker()).validate(data)

def test_register_integrity():
 for rows in [R,V,W]:assert len({r['id'] for r in rows})==len(rows)
 vids={v['id'] for v in V};rids={r['id'] for r in R};wids={w['id'] for w in W}
 for r in R:
  assert r['status']=='specified' and r['verification'] and set(r['verification'])<=vids
 for w in W:
  assert set(w['dependencies'])<=wids and w['id'] not in w['dependencies']
  assert set(w['verification'])<=vids and set(w['requirement_ids'])<=rids
  assert w['effort_hours_low']<=w['effort_hours_high']
 assert set().union(*(set(w['requirement_ids']) for w in W))==rids

def test_work_graph_acyclic():
 graph={w['id']:w['dependencies'] for w in W}; visited=set(); active=set()
 def walk(n):
  assert n not in active,f'cycle {n}'
  if n in visited:return
  active.add(n)
  for d in graph[n]:walk(d)
  active.remove(n);visited.add(n)
 for n in graph:walk(n)
 assert len(visited)==len(W)

def test_openapi_references():
 def walk(x):
  if isinstance(x,dict):
   if '$ref' in x:
    assert x['$ref'].startswith('#/components/schemas/')
    assert x['$ref'].split('/')[-1] in API['components']['schemas']
   for v in x.values():walk(v)
  elif isinstance(x,list):
   for v in x:walk(v)
 walk(API)
 seen=[]
 for path,methods in API['paths'].items():
  for method,op in methods.items():
   seen.append(op['operationId'])
   if '{id}' in path:assert any(p.get('name')=='id' and p.get('in')=='path' and p.get('required') for p in op['parameters'])
   if method in ('post','patch'):assert any(p.get('name')=='Idempotency-Key' for p in op['parameters'])
 assert len(seen)==len(set(seen))==25

def test_source_markers_resolve():
 text=(ROOT/'docs/specification.md').read_text()
 ids={s['id'] for s in load('data/sources.json')}
 # Range endpoints and individual citations must exist. Rendering expands ranges.
 for x in re.findall(r'\b[SI]\d{2}\b',text):
  if x.startswith('S') or x.startswith('I'):assert x in ids,x

def test_sql_boundary_is_explicit():
 s=(ROOT/'db/001_core.reference.sql').read_text()
 assert 'NOT EXECUTED' in s and s.count('CREATE TABLE ')>=50
 assert 'BEGIN;' in s and 'COMMIT;' in s
 # Deliberately not described as a PostgreSQL parser/execution test.

def test_package_does_not_claim_runtime():
 assert API['servers'][0]['url'].endswith('.invalid')
 assert load('data/api_summary.json')['deployed'] is False
