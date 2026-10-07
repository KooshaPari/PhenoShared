#!/usr/bin/env python3
"""Generate exactly three complete project-knowledge documents from this design package."""
from __future__ import annotations
from pathlib import Path
import argparse,hashlib,json,re,xml.etree.ElementTree as ET
ROOT=Path(__file__).resolve().parents[1]
NAMES=['01_Basket_Master_Specification.md','02_Basket_Contracts_and_Reference.md','03_Basket_Work_and_Verification.md']
def read(n):return json.loads((ROOT/n).read_text())
def sha(b):return hashlib.sha256(b).hexdigest()
def inputs():
 paths=[ROOT/'docs/specification.md',ROOT/'docs/agent-work-packet.md',ROOT/'contracts/openapi.json',ROOT/'contracts/v1/openapi.json']
 for pattern in ['data/*.json','release/*.json','qualification/*.json','db/**/*.sql','contracts/**/*.ts','reference/*.py','tests/*.py','pilot/*.py','pilot/*.md','pilot/*.csv']:
  paths.extend(ROOT.glob(pattern))
 return sorted({p for p in paths if p.is_file() and p.name!='knowledge_manifest.json'},key=lambda p:p.relative_to(ROOT).as_posix())
def baseline():
 manifest=[{'path':p.relative_to(ROOT).as_posix(),'sha256':sha(p.read_bytes())} for p in inputs()]
 digest=sha(json.dumps(manifest,sort_keys=True,separators=(',',':')).encode())
 return 'SH-SPEC-001-R1.3.0-'+digest[:16],manifest
DIAGRAMS={
'release_layers':'FULL VENTURE TARGET\n  Product release: V1 -> V2 -> V3 card value\n  Separate extensions: intelligence / workspace / execution\n  Qualification: Q0 | F7 | FS2 | Q5 + Q10 | Q-IDENTITY | Q-AI\nQualification never automatically enables a product-release capability.',
'business':'Shopper intent/consent <-> Basket service <-> Merchant offer/fulfillment\nExternal assistant -> scoped Basket tools\nBasket referral event <-> Affiliate network reports and settlement\nQualified execution is separate from ordinary referral monetization.',
'v1_ui':'V1 navigation: HOME | SAVED | STORES | WALLET | UPDATES | SETTINGS\nWishlist card: exact retailer/variant, dated accepted price, stock, rule, support state\nWallet card: user-entered amount/type, masked code, expiry and unknown terms\nBrand Watch: named verified sale, source, exclusions and digest preference\nNo V1 global search, Best Price, Genie or automatic checkout.',
'product_ui':'V2/target product view: model -> exact variant -> independently evidenced seller offers\nRows separate cash due, conditional later benefit, delivery and freshness.\nSynthetic comparison in the PDF: seller B cash due $121.80 / $5 contingent;\nseller A $125.45; seller C incomplete because shipping/tax are unknown.\nAn incomplete total cannot win a verified delivered-cost ranking.',
'identity':'Product line -> generation/model -> observed exact variant -> independent seller offers\nEach offer has listing/context and observation history.\nBundles, accessories, compatible products and substitutes use typed relations;\nnone of those relations automatically means the same exact variant.',
'identity_bridge':'V1 retailer A: local product -> local variant -> immutable local observations\nV1 retailer B: separate local product -> local variant -> separate observations\nV2-only sidecar: candidate evidence -> contradiction checks -> accepted canonical assignment\nThe additive bridge preserves V1 row IDs, local history, saved intent and reversibility.',
'acquisition':'Receive -> validate URL/destination -> authorize source use -> plan bounded work\n-> acquire -> extract -> normalize/resolve for the enabled release -> publish\nSide states: needs input, policy/access block, partial, failed, canceled.\nAn accepted intake is not an indexed catalog or a qualified tracking capability.',
'deployment':'Clients -> authenticated typed API -> module-owned commands\nModules: source/catalog/search; pricing/workspace; monitoring/commerce\nPostgreSQL: authoritative records + durable jobs + transactional outbox\nSeparate evidence and secret stores; isolated acquisition/notification/model workers\nAdapters never acquire policy-changing or purchasing authority from untrusted page text.',
'purchase':'EXT-EXECUTION only: prepare -> quote -> approve -> reserve -> submit -> confirm\nAn uncertain submission -> OUTCOME_UNKNOWN -> reconcile merchant and payment state\nOnly after reconciliation may an authorized next action proceed.\nCancellation and return are separate commands, not a blind retry or database rollback.',
'work':'V1 B01-B06: foundations / capture / sources / scheduling\n-> B07-B12: alerts / wallet / sales / extension / ledger / operations\n-> B13-B14: independent hardening / ten-shopper beta\nB15: separate Q5 + Q10 program; B16: V2 bridge/decision-compression contract\nW01-W36 preserve the full target inventory. W and B estimates overlap: do not add.',
'decision_compression':'Shopping mission -> broad product/seller search -> canonicalize and qualify routes -> evaluate cost, delivery, returns, benefits and confidence -> recommended route + materially different alternative + Show all.\nMaximize breadth internally; minimize decision burden externally.',
'route_parity':'Merchant A: lower sticker / weaker amenities. Merchant B: higher sticker / stronger delivery, returns or warranty.\nBasket/partner may add a disclosed rebate or qualified protection while the merchant remains seller of record.\nNormalized Route A+ / B+ compare user cash, future value, amenities, obligor and residual risk. Proxy sale is a later separate role.'}
def header(title,bid,role):
 return f'# {title}\n\nDocument baseline: **{bid}**\nSpecification: SH-SPEC-001 Rev 1.3.0 | Source PRD: Basket V1.2 | Date: 5 October 2026\n\n{role}\n\nStatus: complete working design plus scoped preview/reference implementation; not an operated or deployed product. This is one of exactly three generated project-knowledge files. Source originals are unchanged.\n\n'
def block(path,language=None):
 p=ROOT/path; content=p.read_text();assert content.endswith('\n'),path
 language=language or {'json':'json','yaml':'yaml','sql':'sql','ts':'typescript','py':'python','md':'markdown','txt':'text'}.get(p.suffix[1:],'text')
 return f'\n## Native source: {path}\n\n<!-- FILE-BEGIN: {path} SHA256: {sha(content.encode())} -->\n````{language}\n{content}````\n<!-- FILE-END: {path} -->\n'
def make_master(bid):
 text=(ROOT/'docs/specification.md').read_text().split('# Appendix A.')[0].strip()
 def replace(m):
  name=m[1]
  if name not in DIAGRAMS:raise ValueError('Missing diagram equivalent: '+name)
  return '\nDiagram equivalent (the PDF provides the rendered figure):\n\n```text\n'+DIAGRAMS[name]+'\n```\n'
 text=re.sub(r'^:::diagram (\w+)\s*$',replace,text,flags=re.M)
 if ':::' in text:raise ValueError('Unexpanded document marker')
 intro='''Read this file for venture definition, release boundaries, subsystem design and operations. Read Document 02 for exact native interfaces. Read Document 03 for all controlled requirements, verification plans, work, source provenance and the replacement map. Source IDs [Ixx]/[Sxx] resolve in Document 03; I03 locators are pages of the unchanged supplied PRD.

The three files are a generated view of one controlled package, not three independent specifications. Neither a legacy target endpoint nor a later qualification profile authorizes V1 runtime behavior. The PDF is an alternative review edition; do not upload duplicate formats by default.

'''
 return header('Basket — master venture, product and system specification',bid,intro)+text+'\n'
NATIVE=[
 'contracts/drop/preview.openapi.json','contracts/drop/capture-handoff.schema.json','release/attestation.schema.json','release/v1.manifest.json','contracts/v1/openapi.yaml','contracts/v1/adapter.interface.ts',
 'db/v1/001_foundation.reference.sql','db/v2/002_identity_bridge.reference.sql',
 'contracts/openapi.yaml','contracts/adapter.interface.ts','db/001_core.reference.sql',
 'data/state_machines.json','reference/basket_v1.py','reference/rules.py','requirements-dev.txt']
def make_contracts(bid):
 intro='''This file contains complete V1 and full-target interface namespaces, each with its schema definitions and internally resolvable references. The target API is NOT the V1 runtime; legacy `/v1` URL spelling there is API versioning, not authorization to ship those product features. The V1 release manifest controls its allowlist and operator roles.

Use native blocks for implementation; the four-backtick fences preserve exact UTF-8 source bytes. FILE-BEGIN hashes allow extraction and verification. This is not a running service. SQL has not executed against PostgreSQL; production authentication, grants, migration and concurrency tests remain required. The offline reference functions demonstrate selected rules and are not production source extractors, billing engines, encryption or durable mail delivery.

Standalone schema files and JSON/YAML duplicates are intentionally not repeated here: both OpenAPI blocks include all of their component schemas once. The engineering archive retains native standalone mirrors for developer tooling. Do not expand that archive into project uploads.

## Navigation by task

| Task | Authoritative native block |
|---|---|
| V1 release boundaries and operator roles | release/v1.manifest.json |
| V1 API and data contracts | contracts/v1/openapi.yaml |
| V1 retailer adaptation | contracts/v1/adapter.interface.ts |
| V1 relational design | db/v1/001_foundation.reference.sql |
| Additive V2 identity migration | db/v2/002_identity_bridge.reference.sql |
| Full-target APIs, not V1 endpoints | contracts/openapi.yaml |
| Full-target relational design | db/001_core.reference.sql |
| Selected offline rules | reference/basket_v1.py and reference/rules.py |

'''
 return header('Basket — consolidated contracts and reference implementation',bid,intro)+''.join(block(x) for x in NATIVE)
def fields(row,keys):return '\n'.join(f'**{label}:** {row.get(key,"Not recorded")}  ' for key,label in keys)
def make_work(bid):
 r=read('data/requirements.json');v=read('data/verification.json');w=read('data/wbs.json');trace={x['requirement_id']:x for x in read('data/traceability.json')}
 intro='''This file contains every controlled requirement, verification plan and work package—not a shortened checklist. Original numbered Basket PRD requirements retain their IDs and page locators. Full-target requirements retain their SH IDs and are restaged, not discarded. B01-B16 and X01-X08 are release/refinement slices overlapping W01-W36; the two work views must not be added as separate budgets.

## Current execution boundary

The current product work is defined, not live-qualified. The design package and selected offline tests are completed artifacts. No merchant adapter has been live-qualified here; no domain was bought, account connected, notification sent, production database run or project file removed. Run results below describe their actual layer only. Normative requirement records remain specified; actual partial implementation and grade receipts are separate in the kit.

## Project-file replacement and retention map

Target active generated knowledge: the three files named 01_Basket_Master_Specification.md, 02_Basket_Contracts_and_Reference.md and 03_Basket_Work_and_Verification.md. Keeping the original PRD in the project makes four files; it must be marked source/historical rather than a conflicting current system baseline. The PDF is for review, not a fourth generated knowledge dependency.

| Existing material | Destination / disposition |
|---|---|
| Shopping_Home_Business_and_Execution_Dossier.pdf | Superseded generated framing; retain in external history if needed, not as the active project definition. |
| Shopping_Home_Venture_Product_System_Specification.pdf | Superseded Rev 1.0; current definition in Document 01 and complete registers here. Archive before removing a confirmed redundant project copy. |
| Shopping_Home_Implementation_Pack.zip; Shopping_Home_Design_and_Implementation_Pack_v1.zip | Historical source packages; do not expand into project knowledge. Preserve outside active knowledge as needed. |
| shopping-companion-prd(7).pdf / Basket V1.2 source | Preserve unchanged. Private code is present in the source; control access. Retain as a labeled source or in the source archive, not as an automatically deleted duplicate. |
| Prior generated Basket consolidated specifications or reconciliation narratives | Replaced by Documents 01 and 03 after checking exact identity, revision and unique edits. Truncated screenshot titles are not deletion targets. |
| Requirements / source traceability / WBS / verification CSV or JSON uploads | Complete controlled content appears here; native mirrors remain in the engineering archive. Confirm no later user edits before retirement. |
| Private Wallet / Reminder / Requirement Applicability / other contract fragments | Full consolidated semantics in Documents 01-02; source-to-work mapping here. Do not delete unrelated or uniquely edited documents by name similarity. |
| Images, raw captures, logs and transient agent status notes | Archive or attach only for the current task; do not make each one a permanent project-knowledge file. |

Replacement sequence: inventory exact live entries; archive originals and unique edits; ensure three slots are available (or use supported in-place replacement); load the three matching-baseline documents; check representative section/requirement/contract retrieval; then retire only confirmed redundant generated entries under the owner's authority. No live project mutation was performed by generating this package. No exact current file count or freed-slot count is asserted.

Future updates replace these stable document identities. Keep the change log below instead of creating one file for every delta or work package. File-count reduction does not imply unlimited context; retrieve by section and stable ID.

## Revision change log

Rev 1.1 reconciles the source V1/V2/V3 product contract, preserves the full target and separate 5+10 program, adds manual Wallet and exact alert semantics, distinguishes F7/FS2/wallet-only references, completes operator API contracts, and introduces the three-file knowledge edition. Originals were not changed. Metadata-only wallet edits retain their reminder schedule so existing windows are not resent.

'''
 out=[header('Basket — complete work, traceability and verification register',bid,intro)]
 out.append('## Recorded local verification\n\n')
 status=read('evidence/verification.json')
 out.append(f"{status.get('passed',status['tests']-status['failures']-status['errors']-status.get('skipped',0))} offline tests passed; {status['failures']} failures; {status['errors']} errors; {status.get('skipped',0)} skipped. Both TypeScript adapter interfaces passed strict noEmit checking. These are reference, schema and package checks, not execution of all {len(v)} verification plans. The exact test sources and machine-readable reports are retained in the engineering archive.\n\n")
 out.append('## Source and conflict dispositions\n\n')
 for x in read('data/reconciliation.json'):
  out.append(f"### {x['id']} — {x['topic']}\n\nSource: {x['source_locator']}. Class: {x['decision_class']}.\n\n{x['disposition']}\n\nStatus: working reconciliation, not signed founder approval.\n\n")
 out.append('## Source-section coverage\n\n| PRD pages | Subject | Reconciled location | Disposition |\n|---|---|---|---|\n')
 for x in read('data/source_section_coverage.json'):out.append(f"| {x['pages']} | {x['source_subject']} | {x['target_sections']} | {x['reconciliation']} |\n")
 out.append('\n## Complete requirement register\n\n')
 for x in r:
  src=x['source'];sl=('page '+str(src['page'])+(' ('+src['locator']+')' if src.get('locator') else '')) if src.get('page') is not None else src.get('locator','Source locator not recorded')
  out.append(f"### {x['id']}\n\n{x['requirement']}\n\nRelease: {x['configuration']}. Section: {x['section']}. Source: {src['id']} / {src['kind']} / {sl}.\n\nVerification: {', '.join(x['verification'])}. Work: {', '.join(trace[x['id']]['work_packages'])}. Status: {x['status']}; full-requirement qualification evidence: not established; see current kit partial implementation receipts.\n\n")
 out.append('## Complete verification-plan register\n\n')
 for x in v:
  out.append(f"### {x['id']} — {x['title']}\n\nSetup: {x['setup']}\n\nAcceptance: {x['acceptance']}\n\nNegative cases: {x['negative_cases']}\n\nEvidence: {x['evidence']}\n\nConfiguration: {x['configuration']}. Status: {x['status']}.\n\n")
 out.append('## Complete ordered work breakdown\n\nPlanning estimates are human hours, not elapsed delivery dates. B01-B14 totals 444–892 h. B15 adds a separately selected 40–80 h qualification slice; B16 is a 32–64 h V2 bridge slice. Full-target W01-W36 is an overlapping 1,732–3,512 h view. Do not sum the B, W and X refinement views. Replace estimates after inspecting the actual repository and measuring live integration/operating work.\n\n')
 for x in sorted(w,key=lambda x:(0 if x['id'].startswith('B') else 1,x['id'])):
  out.append(f"### {x['id']} — {x['name']}\n\nOwner: {x['owner_role']}. Release/configuration: {x['configuration']}. Status: {x['status']}.\n\nDependencies: {', '.join(x['dependencies']) or 'none'}. Effort: {x['effort_hours_low']}–{x['effort_hours_high']} h. Overlaps: {', '.join(x.get('overlaps',[])) or 'see B-slice overlap mapping'}.\n\nDeliverables: {x['deliverables']}\n\nAcceptance: {x['acceptance']}\n\n")
  out.append('\n'.join(f'{i+1}. {t}' for i,t in enumerate(x['tasks']))+'\n\n')
  out.append('Requirements: '+', '.join(x['requirement_ids'])+'.\n\nVerification: '+', '.join(x['verification'])+'.\n\n')
 out.append('## Agent execution packet\n\n'+(ROOT/'docs/agent-work-packet.md').read_text()+'\n')
 out.append('## Cohorts and source-reported scenarios\n\n')
 out.extend(block(x) for x in ['qualification/cohorts.json','qualification/source_scenarios.json','pilot/PROTOCOL.md','pilot/sample_merchants.py','pilot/frame.template.csv'])
 out.append('## Source register\n\nSource dates and review limits travel with each entry. Provider descriptions do not establish current account access or live retailer compatibility.\n\n')
 for x in read('data/sources.json'):
  out.append(f"### {x['id']} — {x['organization']}\n\n{x['title']}\n\nVersion/date: {x['publication_or_version']}.\n\nUse: {x['design_use']}\n\nReview: {x.get('review_status','As recorded')}.\n\n")
  if x['url']:out.append(f"Source: {x['url']}\n\n")
 out.append('## Input file provenance\n\nOriginal input bytes were not changed and are not republished inside this derivative package.\n\n')
 out.append(block('data/input_provenance.json'))
 return ''.join(out)
def build(output):
 output.mkdir(parents=True,exist_ok=True)
 unexpected=[p for p in output.iterdir() if p.is_file() and p.name not in NAMES]
 if unexpected:raise ValueError('Output must contain only the three knowledge documents; unexpected: '+str(unexpected))
 bid,ins=baseline()
 texts=[make_master(bid),make_contracts(bid),make_work(bid)]
 for name,text in zip(NAMES,texts):(output/name).write_text(text)
 manifest={'baseline_id':bid,'spec_revision':'1.2','source_prd':'Basket V1.2','knowledge_file_budget':3,'files':[{'name':n,'bytes':(output/n).stat().st_size,'sha256':sha((output/n).read_bytes())} for n in NAMES],'semantic_inputs':ins,'original_files_mutated':False,'live_project_mutations':False,'embedded_native_paths':NATIVE}
 (ROOT/'data/knowledge_manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
 print(json.dumps({k:manifest[k] for k in ['baseline_id','knowledge_file_budget','files']},indent=2))
if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--output',type=Path,default=ROOT/'project_knowledge');build(parser.parse_args().output)
