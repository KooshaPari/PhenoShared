#!/usr/bin/env python3
"""Render public notes and technical notes from a single reviewed history file.
Standard library only. Does not query APIs, modify photos, or build native apps.
"""
from pathlib import Path
import csv, html, json, re
ROOT=Path(__file__).resolve().parents[1]
def esc(value): return html.escape(str(value),quote=True)
def render():
 data=json.loads((ROOT/'releases/history.json').read_text())
 version=(ROOT/'VERSION').read_text().strip()
 if data['current_version']!=version: raise ValueError('VERSION and reviewed history disagree')
 releases=data['releases']
 md=['# Pose Roulette — What’s new','',f'**Current release: v{version} · early-access web app**','',
 f"{releases[0]['title']}. Earlier labels remain visible so saved ZIPs and old messages still make sense.", '',
 '**How to read this history:** “Web package” means a downloadable web build existed, not that it was deployed, '
 'validated on both phones, or delivered as an APK/IPA. “Source checkpoint” is explicitly not a confirmed separate release. '
 'Earlier entries were reconstructed from preserved files, conversation records and subsequent audits; the camera-era numbering was inconsistent.', '',
 '## Unreleased','',data['unreleased']['title']+'.','']
 md += ['- '+x for x in data['unreleased']['items']]+['','No date or feature-completion promise is implied by this section.','']
 cards=[]
 for idx,r in enumerate(releases):
  md += [f"## [{r['label']}] — {r['date']} — {r['title']}",'',f"**Availability:** {r['availability']}.",'',r['summary'],'']
  for group,items in r['changes'].items():
   md += ['### '+group,'']+['- '+t for t in items]+['']
  if r['limits']:md += ['### Still open / qualification','']+['- '+t for t in r['limits']]+['']
  if r.get('ordering_note'):md += ['*History note: '+r['ordering_note']+'*','']
  groups=''.join('<section class="change-group"><h4>'+esc(g)+'</h4><ul>'+''.join('<li>'+esc(t)+'</li>' for t in a)+'</ul></section>' for g,a in r['changes'].items())
  limits='<div class="caveat"><h4>Still open / qualification</h4><ul>'+''.join('<li>'+esc(t)+'</li>' for t in r['limits'])+'</ul></div>' if r['limits'] else ''
  ordering='<p class="ordering">'+esc(r['ordering_note'])+'</p>' if r.get('ordering_note') else ''
  badge='available' if r['availability'].startswith('Web') else 'checkpoint'
  if r['id']=='v0-5-0':badge='current'
  cards.append(f'''<article class="release" id="{esc(r['id'])}" data-order="{idx}" data-kind="{badge}">
 <header><div class="release-meta"><a class="version" href="#{esc(r['id'])}">{esc(r['label'])}</a><time datetime="{r['date']}">{esc(r['date'])}</time><span class="badge {badge}">{esc(r['availability'])}</span></div>
 <h3>{esc(r['title'])}</h3><p class="summary">{esc(r['summary'])}</p></header>
 {groups}{limits}{ordering}</article>''')
 md+=['## Historical gaps and naming','',
 'The initial wheel, startup fix and Vercel drop are included. A v1.2 camera prototype survives, followed by overlapping camera-v1.3 and v3.0.1 bundles. '
 'The record does not justify inventing separate v1.1, v2.x, v4.0 or v4.6 public releases. Source-only checkpoints are retained where evidence exists.', '',
 'Legacy labels are not retroactive SemVer promises. The version number is not a completion percentage. '
 'APK/IPA, social integrations and real-device validation stay open until separately evidenced.', '',
 'The [engineering record](CHANGELOG.engineering.md) retains source references, the [versioning policy](VERSIONING.md) defines future numbering, '
 'and [release-chat template](releases/CHAT-RELEASE-TEMPLATE.md) defines the product-facing update format.','']
 (ROOT/'CHANGELOG.md').write_text('\n'.join(md))
 eng=['# Pose Roulette — engineering change record','',
 'This file supports the product-facing CHANGELOG.md; it is not the default release announcement. '
 'Retrospective entries distinguish original implementation claims from later counterevidence. '
 'Historical test counts are historical reports, not tests rerun during this versioning task.', '',
 '## Unreleased / remaining execution','',
 '- Native build admission, compilation, signing and physical installation remain open.',
 '- Do not backport claims of working web deformation into native delivery status.',
 '- Keep the full WBS/audit ledger and acceptance requirements; a version/changelog update earns no model-accuracy or product-readiness points.', '']
 for r in releases:
  eng += [f"## {r['label']} — {r['date']}",'',r['availability']+'.','']+['- '+t for t in r['engineering']]+['','### Evidence / provenance','']
  eng += ['- `'+ref+'`' for ref in r['evidence']]+['']
 eng += ['## Audit constraints','',
 'The local evidence-versioning/history-provenance.json records checksums for every recoverable cited artifact and member. '
 'It does not infer historical publication times from the mounted file modification dates. '
 'Archive mutation is avoided: old ZIPs stay untouched; their hashes are recorded. '
 'Retrospective labels provide navigation, not fabricated release tags.', '',
 'The previous v5.0 source contained a stale root build_web.py targeting a different local camera-v1.2 folder and an old 1.3.0 help label. '
 'The migration package archives that generator and uses the current public/ tree, a single VERSION file, and local release-note rendering. '
 'The model/processing cache version is deliberately unchanged.','']
 (ROOT/'CHANGELOG.engineering.md').write_text('\n'.join(eng))
 # Lookup is only a migration aid. No retroactive tags or mathematical float versions.
 with (ROOT/'releases/legacy-version-map.csv').open('w',newline='') as f:
  w=csv.writer(f,lineterminator='\n');w.writerow(['historical_label','new_label_or_lookup','status','note'])
  for r in releases:
   w.writerow([', '.join(r.get('legacy',[])),r.get('semver') or r.get('lookup_alias') or 'retain original legacy label',r['availability'],
     'New migration package; v5.0 contents remain archived under old filename.' if r['semver'] else 'Lookup alias only; not an originally published SemVer tag.' if r.get('lookup_alias') else 'Ambiguous/early numbering preserved, not compressed into a fabricated SemVer.'])
 public=ROOT/'public';public.mkdir(exist_ok=True)
 options='<option value="all">All recorded history</option>'+''.join(f'<option value="{i}">Since {esc(r["label"])}</option>' for i,r in enumerate(releases) if i>0 and r['id'].startswith('legacy-4-') and r['availability']=='Web package')
 # No fonts, scripts, images, tracking, frameworks, or network APIs required by this page.
 page='''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Pose Roulette — What’s new · v'''+version+'''</title>
<style>
:root{--ink:#25251f;--muted:#68675f;--paper:#f6f4ef;--line:#dedbd2;--green:#405745;--accent:#b84426;--card:#fffdf9;font:16px/1.65 ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:var(--ink);background:var(--paper)}
*{box-sizing:border-box}body{margin:0}a{color:var(--green);text-underline-offset:3px}a:hover{color:var(--accent)}:focus-visible{outline:3px solid var(--accent);outline-offset:4px}.wrap{max-width:1000px;margin:auto;padding:0 28px}.top{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:22px 0;border-bottom:1px solid var(--line)}.brand{font-size:18px;font-weight:750;letter-spacing:-.6px}.subtle,.ordering{font-size:13px;color:var(--muted)}.hero{padding:42px 0 24px;max-width:800px}.eyebrow{font-size:12px;letter-spacing:1.4px;font-weight:750;text-transform:uppercase;color:var(--accent)}h1{font-size:clamp(34px,5.5vw,56px);line-height:1.12;letter-spacing:-2px;margin:14px 0 20px}h2{font-size:23px;line-height:1.25;letter-spacing:-.6px}h3{font-size:25px;line-height:1.25;letter-spacing:-.6px;margin:14px 0 10px}h4{font-size:14px;margin:16px 0 6px;font-weight:750}p{margin:8px 0 16px}.hero>p{font-size:17px;color:var(--muted)}.notice{background:#e8ede5;border-left:4px solid var(--green);padding:16px 20px;margin:8px 0 24px;border-radius:0 12px 12px 0}.notice p{margin:0;font-size:14px}.tools{display:flex;gap:14px;align-items:end;flex-wrap:wrap;padding:18px 0 22px}.tools label{display:grid;gap:5px;font-size:13px;font-weight:650}.tools label:first-child{flex:1;min-width:200px}input,select,button{font:inherit;min-height:44px;border-radius:9px;border:1px solid #aaa99e;padding:8px 12px;color:var(--ink);background:var(--card)}button{cursor:pointer}input{width:100%}.count{font-size:13px;color:var(--muted);margin:0 0 14px}.release{scroll-margin-top:24px;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:26px 30px;margin:0 0 22px}.release-meta{display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:13px}.version{font-weight:800;font-size:18px;text-decoration:none}.release-meta time{color:var(--muted)}.badge{font-size:11px;line-height:1.5;font-weight:700;border-radius:30px;padding:4px 10px;background:#f0ebe2;color:#665f50}.badge.available{background:#e9eee7;color:#3a533d}.badge.current{background:#405745;color:white}.summary{color:var(--muted);font-size:16px}.change-group ul,.caveat ul{padding-left:20px;margin:5px 0 12px}.change-group li{margin:7px 0}.caveat{padding:1px 16px 5px;background:#f3efe6;border-radius:10px;margin-top:18px}.caveat h4{color:#68583d}.caveat li{font-size:14px;line-height:1.55;margin:7px 0}details{padding:18px 22px;background:#ebe7de;border-radius:14px;margin:24px 0}summary{font-weight:750;cursor:pointer}details p,details li{font-size:14px}footer{border-top:1px solid var(--line);padding:22px 0 34px;font-size:13px;color:var(--muted)}.footer-links{display:flex;gap:16px;flex-wrap:wrap}[hidden]{display:none!important}.empty{padding:22px;border:1px dashed #bbb;border-radius:12px}.skip{position:absolute;left:-9999px}.skip:focus{left:12px;top:12px;background:white;padding:12px;z-index:2}
@media(max-width:550px){.wrap{padding:0 16px}.top{padding:17px 0}.top .subtle{max-width:150px;text-align:right}.hero{padding:25px 0 14px}h1{letter-spacing:-1.2px}.hero>p{font-size:16px}.release{padding:20px 18px;border-radius:14px}h3{font-size:22px}.tools{gap:10px}.tools{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:end}.tools label{width:100%}.tools label:first-child{grid-column:1/-1;min-width:0}.tools button{grid-column:2;grid-row:2}.tools label:nth-child(2){grid-column:1;grid-row:2}.notice{padding:13px 15px}.tools select{width:100%}}
@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto}}
@media print{.tools,.top .subtle,.count,.no-print{display:none!important}body{background:white}.wrap{max-width:none;padding:0}.release{border:0;border-top:1px solid #bbb;border-radius:0;padding:18px 0;margin:0;break-inside:avoid}.hero{padding:0}.notice,.caveat{background:#f8f8f8}h1{font-size:30px}h3{font-size:18px}.release-meta{font-size:11px}.badge{border:1px solid #ccc}a{color:inherit}}
</style></head><body><a href="#history" class="skip">Skip to release history</a><div class="wrap">
<header class="top"><div class="brand">pose roulette</div><span class="subtle">v'''+version+''' · Early-access web</span></header>
<section class="hero"><p class="eyebrow">Release history</p><h1>What’s new.</h1><p>What changed for your next shot—and what is still being worked on.</p></section>
<aside class="notice"><p><strong>Current: v'''+version+''' — '''+esc(releases[0]['title'])+'''</strong> '''+esc(releases[0]['summary'])+'''</p></aside>
<div class="tools"><label>Find a change<input id="search" type="search" placeholder="Try: loading, camera, cutout, v4.3" autocomplete="off"></label><label>Release range<select id="since">'''+options+'''</select></label><button type="button" id="reset">Reset</button></div>
<p class="count" id="count" role="status" aria-live="polite"></p>
<main id="history">'''+''.join(cards)+'''<p class="empty" id="empty" hidden>No releases match this search.</p></main>
<details id="unreleased"><summary>Unreleased — still in the backlog</summary><p>No delivery date is promised here. These are not advertised as available:</p><ul>'''+''.join('<li>'+esc(s)+'</li>' for s in data['unreleased']['items'])+'''</ul></details>
<details id="history-notes"><summary>About the reconstructed early history</summary><p>Earlier entries were checked against preserved packages, source files, conversation records and later audits. The early camera-v1.2, camera-v1.3 and v3.0.1 labels came from overlapping development paths; their numbers do not establish an exact upgrade order.</p><p>v4.0 and v4.6 are included as source checkpoints, not invented public releases. Dates are reconstructed to the day; no exact publication times have been fabricated.</p><p>“Web package” does not mean deployed or tested on both phones. The native APK and IPA remain undelivered. Past reports of stalled processing remain visible even where the release originally claimed an improvement.</p></details>
<footer><p>Available here: web package and release history. Not delivered here: APK or IPA.</p><div class="footer-links"><a href="./CHANGELOG.md">Markdown changelog</a><a href="./VERSIONING.md">Versioning policy</a></div><p>Local, searchable and printable. This page makes no network requests to show the history.</p></footer>
</div><script>
(()=>{'use strict';const items=[...document.querySelectorAll('.release')],q=document.getElementById('search'),s=document.getElementById('since');
const update=()=>{const term=q.value.trim().toLocaleLowerCase(),cutoff=s.value==='all'?Infinity:Number(s.value);let n=0;for(const el of items){const show=Number(el.dataset.order)<cutoff&&el.textContent.toLocaleLowerCase().includes(term);el.hidden=!show;if(show)n++;}document.getElementById('count').textContent=n+' of '+items.length+' history entries shown';document.getElementById('empty').hidden=n!==0;};
q.addEventListener('input',update);s.addEventListener('change',update);document.getElementById('reset').addEventListener('click',()=>{q.value='';s.value='all';update();q.focus();});update();})();
</script></body></html>'''
 (public/'changelog.html').write_text(page)
 (public/'CHANGELOG.md').write_text((ROOT/'CHANGELOG.md').read_text())
 (ROOT/'releases/release-index.json').write_text(json.dumps({'version':version,'entries':len(releases),'history':'history.json','user_changelog':'../CHANGELOG.md','engineering_changelog':'../CHANGELOG.engineering.md'},indent=2)+'\n')
 return data
if __name__=='__main__':
 data=render();print(f"Rendered {len(data['releases'])} history entries for v{data['current_version']}")
