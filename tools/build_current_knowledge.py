#!/usr/bin/env python3
"""Generate private, full-content knowledge views from the native kit. Never changes authoritative inputs."""
from __future__ import annotations
import argparse,hashlib,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]

def section(path,raw=False):
    p=ROOT/path;data=p.read_bytes();text=data.decode('utf-8');digest=hashlib.sha256(data).hexdigest()
    header=f'\n\n## Native source: `{path}`\n\nSHA256: `{digest}`\n\n'
    if raw:
        fence='`````'
        while fence in text:fence+='`'
        lang={'json':'json','py':'python','cjs':'javascript','csv':'csv'}.get(p.suffix[1:],'text')
        return header+f'{fence}{lang}\n{text}\n{fence}\n'
    return header+text+'\n'

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--out',required=True);a=ap.parse_args()
    out=Path(a.out).resolve();out.mkdir(parents=True,exist_ok=False)
    version=json.loads((ROOT/'release/current.json').read_text())
    header=f'''# Shopping Home — current project knowledge\n\nDistribution: **{version['kit_id']}**.\n\nPrivate agent/project material, never a consumer deployment. This document embeds complete native source content, not summaries. The inherited SPEC-1.3.0 / DROP-1.3.0 / BC-1.0.0 component baseline is explicitly preserved. Headers naming the prior distribution inside inherited content are historical component context, not a competing active version. Current distribution and additive execution rules are controlled by `release/current.json`, root `AGENTS.md`, and AH-1.0.0. No test result is a production approval.\n\nUse the original native files for execution. Never execute a pasted Markdown code block in place of the controlled source. All embedded sources carry hashes so a later generator can detect stale views.\n'''
    groups={
     '01_Shopping_Home_Master.md':[
      ('release/current.json',True),('AGENTS.md',False),('docs/AGENT_EXECUTION_ADDENDUM.md',False),('docs/VERSION_ADDENDUM.md',False),('START_HERE.md',False),
      ('specification/project_knowledge/01_Basket_Master_Specification.md',False)],
     '02_Shopping_Home_Contracts_And_Agent_Tooling.md':[
      ('agent/DRIVER_PROTOCOL.md',False),('agent/ALPHA_CASEBOOK.md',False),('agent/contract_decisions.json',True),
      ('specification/project_knowledge/02_Basket_Contracts_and_Reference.md',False),
      ('agent/alpha_scenarios.json',True),('agent/fixtures/alpha_base.json',True),('agent/mutation_targets.json',True)],
     '03_Shopping_Home_Work_Trace_And_Verification.md':[
      ('operations/AGENT_START_PROMPT.md',False),('ci/TRUSTED_ITERATION_GUIDE.md',False),('research/FOUNDER_ALPHA_AND_DECISION_SERVICE.md',False),
      ('specification/project_knowledge/03_Basket_Work_and_Verification.md',False),('agent/traceability_matrix.json',True),('agent/test_catalog.json',True),
      ('agent/work_packets.json',True),('agent/suite_manifest.json',True),('agent/coverage_policy.json',True),('agent/changed_path_routing.json',True),('agent/baseline.lock.json',True)]}
    groups['02_Shopping_Home_Contracts_And_Agent_Tooling.md'] += [(p.relative_to(ROOT).as_posix(),True) for p in sorted((ROOT/'tools/agentlib').glob('*.py'))]
    groups['02_Shopping_Home_Contracts_And_Agent_Tooling.md'] += [(f'tools/{n}',True) for n in ['agent_check.py','alpha_acceptance.py','mutation_probe.py','export_trace_views.py','build_current_knowledge.py']]
    groups['02_Shopping_Home_Contracts_And_Agent_Tooling.md'] += [(p.relative_to(ROOT).as_posix(),True) for p in sorted((ROOT/'tests_handoff').glob('*.py'))]
    report=ROOT/'evidence/agent-handoff/VERIFICATION_SUMMARY.md'
    if report.is_file():groups['03_Shopping_Home_Work_Trace_And_Verification.md'].append((report.relative_to(ROOT).as_posix(),False))
    for p in sorted((ROOT/'agent/packets').glob('*.md')):groups['03_Shopping_Home_Work_Trace_And_Verification.md'].append((p.relative_to(ROOT).as_posix(),False))
    for p in sorted((ROOT/'research').glob('*.csv')):groups['03_Shopping_Home_Work_Trace_And_Verification.md'].append((p.relative_to(ROOT).as_posix(),True))
    mapping={}
    for name,files in groups.items():
        text=header+'\n\n'.join(section(p,raw) for p,raw in files)
        (out/name).write_text(text)
        mapping[name]={p:hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p,_ in files}
    # The metadata belongs beside the native engineering inputs, not as a fourth required knowledge upload.
    print(json.dumps({'status':'COMPLETE_VIEWS_GENERATED','output':str(out),'files':mapping},indent=2))
if __name__=='__main__':main()
