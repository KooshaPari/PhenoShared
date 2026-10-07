#!/usr/bin/env python3
"""Generate private read-only trace views from the controlled matrix. Never edits that matrix or qualifications."""
import argparse,csv,json,hashlib,html
from pathlib import Path
from agentlib.core import ROOT,load,sha
ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--out',required=True);a=ap.parse_args();out=Path(a.out).resolve();out.mkdir(parents=True,exist_ok=False)
rows=load(ROOT/'agent/traceability_matrix.json');digest=sha(ROOT/'agent/traceability_matrix.json')
fields=[k for k in rows[0] if k not in ['fresh_evidence','historical_evidence']]
with (out/'traceability.csv').open('w',newline='') as f:
 w=csv.DictWriter(f,fieldnames=fields);w.writeheader()
 for r in rows:w.writerow({k:json.dumps(r[k],ensure_ascii=False) if isinstance(r[k],(list,dict)) else r[k] for k in fields})
parts=['# Full private traceability matrix','',f'Source matrix SHA256: `{digest}`. Whole-requirement status is NOT_QUALIFIED. Case linkage is partial evidence.','']
for r in rows:
 parts += [f"## {r['requirement_id']}",'',r['requirement'],'','Source: '+json.dumps(r['source'],ensure_ascii=False),'','Interpretation: '+r['interpretation'],'','Plans: '+', '.join(r['verification_plans']),'','Execution: '+', '.join(r['execution_packets']),'','Current preview cases: '+(', '.join(r['case_ids']) or 'None bound; see plan'),'','Reference/verifier cases: '+(', '.join(r['reference_case_ids']) or 'None bound'),'','Candidate service cases: '+(', '.join(r['service_case_ids']) or 'None defined in this service slice'),'','Implementation: '+json.dumps(r['implementation'],ensure_ascii=False),'','Boundary: '+r['boundary'],'']
(out/'traceability.md').write_text('\n'.join(parts))
# Escape HTML from source statements. UI is local/private and contains no runtime/test execution affordance.
cards=[]
for r in rows:
 e=html.escape;chunks=''
 for name,key in [('Source','source'),('Interpretation','interpretation'),('Plans','verification_plans'),('Work packets','execution_packets'),('Preview cases','case_ids'),('Reference/verifier cases','reference_case_ids'),('Ready service cases','service_case_ids'),('Implementation','implementation'),('Boundary','boundary')]:
  value=r[key];text=json.dumps(value,ensure_ascii=False) if isinstance(value,(list,dict)) else value
  chunks+=f'<dt>{name}</dt><dd>{e(text or "Not established")}</dd>'
 cards.append(f'<article data-search="{e(r["requirement_id"]+" "+r["requirement"]+" "+" ".join(r["execution_packets"]))}"><summary><b>{e(r["requirement_id"])}</b><span>{e(r["requirement"])}</span></summary><p class="status">NOT QUALIFIED · {e(r["verification_readiness"].replace("_"," "))}</p><details><summary>Inspect source, cases and implementation boundary</summary><dl>{chunks}</dl></details></article>')
page='''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Shopping Home — private project trace</title><style>*{box-sizing:border-box}body{margin:0;background:#f5f7fa;color:#1d2b3a;font:15px/1.5 system-ui,sans-serif}main{max-width:1160px;margin:auto;padding:40px 24px}h1{font-size:32px;margin-bottom:8px}.notice{border-left:4px solid #1877f2;padding:12px 18px;background:white}input{width:100%;padding:14px;border:1px solid #a4afbf;border-radius:8px;font:inherit;margin:24px 0 10px}article{background:white;border:1px solid #dbe2ea;border-radius:10px;padding:18px;margin:14px 0}article>summary{display:flex;gap:20px}summary b{min-width:140px;color:#1859aa}details>summary{cursor:pointer;color:#1859aa;padding:12px 0}dl{margin:0;display:grid;grid-template-columns:160px 1fr;gap:10px}dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}dt{font-weight:650}.status{font-size:12px;letter-spacing:.04em;color:#6f5211}small{overflow-wrap:anywhere;color:#657388}[hidden]{display:none}@media(max-width:650px){main{padding:20px 12px}article>summary{display:block}summary b{display:block}dl{display:block}dt{margin-top:12px}}</style><main><p>PRIVATE PROJECT CONTROL · AG-1.0.0</p><h1>Source → behavior → evidence</h1><div class="notice">The complete project matrix is below. This is not a consumer screen. A case link or code symbol does not establish full behavior or a live release. Current whole-requirement states remain NOT QUALIFIED.</div><label for="find"><input id="find" placeholder="Find a requirement, behavior or packet" type="search"></label><p id="count"></p>'''+''.join(cards)+f'<small>Source matrix SHA256: {digest}</small></main>'+'''<script>const q=document.getElementById('find'),cards=[...document.querySelectorAll('article')];function draw(){let n=0;for(const c of cards){const show=c.dataset.search.toLowerCase().includes(q.value.toLowerCase());c.hidden=!show;if(show)n++;}document.getElementById('count').textContent=n+' of '+cards.length+' requirements';}q.addEventListener('input',draw);draw();</script></html>'''
(out/'traceability.html').write_text(page)
print(json.dumps({'status':'EXPORTED_VIEWS_ONLY','requirements':len(rows),'source_matrix_sha256':digest,'files':[p.name for p in out.iterdir()]}))
