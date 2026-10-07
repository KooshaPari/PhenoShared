"""Lossless project-knowledge distribution checks; not tests of the hosting product."""
from pathlib import Path
import hashlib,importlib.util,json,re
import pytest,yaml
P=Path(__file__).resolve().parents[1]
def load(n):return json.loads((P/n).read_text())
def text(n):return (P/'project_knowledge'/n).read_text()
NAMES=['01_Basket_Master_Specification.md','02_Basket_Contracts_and_Reference.md','03_Basket_Work_and_Verification.md']

def test_exactly_three_project_files():
 assert sorted(p.name for p in (P/'project_knowledge').iterdir())==NAMES
 assert load('release/v1.manifest.json')['knowledge_file_budget']==3

@pytest.mark.parametrize('name',NAMES)
def test_common_baseline_and_file_hash(name):
 m=load('data/knowledge_manifest.json');s=text(name)
 assert m['baseline_id'] in s
 row=next(x for x in m['files'] if x['name']==name)
 assert hashlib.sha256(s.encode()).hexdigest()==row['sha256']
 assert len(s.encode())==row['bytes']

def test_input_hashes_match():
 for row in load('data/knowledge_manifest.json')['semantic_inputs']:
  assert hashlib.sha256((P/row['path']).read_bytes()).hexdigest()==row['sha256']

def test_all_requirement_statements_and_original_ids_present():
 s=text(NAMES[2]);r=load('data/requirements.json')
 assert all(f'### {x["id"]}\n' in s and x['requirement'] in s for x in r)
 assert len(load('data/source_requirements.json'))==39
 for x in load('data/source_requirements.json'):
  assert f'{x["source"]["id"]} / source_contract / page {x["source"]["page"]}' in s

def test_all_work_deliverables_and_acceptance_present():
 s=text(NAMES[2])
 for x in load('data/wbs.json'):
  assert f'### {x["id"]} — ' in s
  assert x['deliverables'] in s and x['acceptance'] in s
  assert all(t in s for t in x['tasks'])

def test_all_verification_plans_present():
 s=text(NAMES[2])
 for x in load('data/verification.json'):
  assert f'### {x["id"]} — ' in s
  assert all(x[k] in s for k in ['setup','acceptance','negative_cases','evidence'])

def test_reconciliation_sources_and_page_map_present():
 s=text(NAMES[2])
 for x in load('data/reconciliation.json'):assert x['disposition'] in s and x['source_locator'] in s
 for x in load('data/sources.json'):assert f'### {x["id"]} — ' in s and x['title'] in s
 for x in load('data/source_section_coverage.json'):assert x['source_subject'] in s and x['target_sections'] in s

def blocks(s):
 return re.findall(r'<!-- FILE-BEGIN: (.+?) SHA256: ([0-9a-f]{64}) -->\n````[^\n]*\n(.*?)````\n<!-- FILE-END: (.+?) -->',s,re.S)

def test_native_blocks_complete_and_hash_correct():
 matches=blocks(text(NAMES[1]))
 assert {x[0] for x in matches}==set(load('data/knowledge_manifest.json')['embedded_native_paths'])
 for path,digest,content,end in matches:
  assert path==end
  assert hashlib.sha256(content.encode()).hexdigest()==digest
  assert content==(P/path).read_text()

def test_secondary_native_blocks_match():
 for path,digest,content,end in blocks(text(NAMES[2])):
  assert path==end and hashlib.sha256(content.encode()).hexdigest()==digest
  assert content==(P/path).read_text()

def test_embedded_openapi_documents_self_resolve():
 docs={p:content for p,_,content,_ in blocks(text(NAMES[1]))}
 for p in ['contracts/v1/openapi.yaml','contracts/openapi.yaml']:
  a=yaml.safe_load(docs[p]);known=set(a['components']['schemas'])
  for target in re.findall(r'#/components/schemas/([^"\s]+)',json.dumps(a)):
   assert target in known
  assert a==load(p.replace('.yaml','.json'))

def test_schema_mirrors_not_duplicated_as_uploads():
 names=[p for p,_,_,_ in blocks(text(NAMES[1]))]
 # Unique Drop and release schemas are not duplicated mirrors of either designed API.
 unique={'contracts/drop/capture-handoff.schema.json','release/attestation.schema.json','contracts/drop/preview.openapi.json'}
 assert not any(p.endswith('.schema.json') and p not in unique for p in names)
 assert not any(p.endswith('openapi.json') and p not in unique for p in names)
 assert len(names)==len(set(names))

def test_no_unexpanded_master_markers():
 assert ':::diagram' not in text(NAMES[0]) and ':::requirements' not in text(NAMES[0])
 assert 'retailer-local' in text(NAMES[0])

def test_no_live_project_mutation_claim():
 m=load('data/knowledge_manifest.json')
 assert m['live_project_mutations'] is False and m['original_files_mutated'] is False
 assert 'No live project mutation was performed' in text(NAMES[2])

def test_v1_operator_endpoints_role_gated():
 a=load('contracts/v1/openapi.json')
 for path,methods in a['paths'].items():
  if path.startswith('/admin/'):
   for op in methods.values():
    assert op['x-required-role']=='operator'
    assert op['security']==[{'operatorToken':[]}]
