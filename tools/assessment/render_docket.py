#!/usr/bin/env python3
"""Generate owner-held HarnessDesk reading projections from locked JSON records."""
import argparse
import hashlib
import html
import json
import platform
import re
from pathlib import Path
from xml.sax.saxutils import escape
import reportlab
from reportlab import rl_config
rl_config.invariant = 1
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether
from reportlab.graphics.shapes import Drawing, Rect, String, Line

VERSION = '1.0.4'

def linkify(text):
    """Escape text and link only URL bytes, leaving prose punctuation outside."""
    parts=[]; cursor=0
    for match in re.finditer(r"https?://[^\s<>\"']+",str(text)):
        raw=match.group(); url=raw.rstrip('.,;:!?)')
        parts.append(html.escape(str(text)[cursor:match.start()],quote=True))
        safe=html.escape(url,quote=True)
        parts.append('<a href="'+safe+'">'+safe+'</a>')
        parts.append(html.escape(raw[len(url):],quote=True)); cursor=match.end()
    parts.append(html.escape(str(text)[cursor:],quote=True))
    return ''.join(parts)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(',', ':'), ensure_ascii=False).encode()

def dump(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2, ensure_ascii=True)+'\n')

def diagram(kind, rows):
    d=Drawing(480, 165 if kind=='flow' else 210)
    if kind=='flow':
        labels=['Mac / iPhone','Private bridge','Native ACP adapter','Host-owned session']
        for i,label in enumerate(labels):
            x=4+i*120
            d.add(Rect(x,100,110,42,fillColor=colors.HexColor('#e6eff8'),strokeColor=colors.HexColor('#456078')))
            d.add(String(x+55,118,label,textAnchor='middle',fontSize=8))
            if i<3:d.add(Line(x+110,121,x+120,121,strokeColor=colors.HexColor('#456078')))
        d.add(String(4,70,'Separate: terminal / files / voice / APNs; browser admission remains incomplete',fontSize=9))
        d.add(String(4,48,'Identity: host -> harness -> session -> runtime; pane and request IDs stay distinct',fontSize=9))
        d.add(String(4,26,'Access + app identity + paired device + negotiated capability are independent gates',fontSize=9))
    else:
        d.add(Rect(155,175,170,25,fillColor=colors.HexColor('#173953')))
        d.add(String(240,184,'HD-ROOT / known intent',fillColor=colors.white,textAnchor='middle',fontSize=10))
        for i,row in enumerate(rows):
            col=i%3; y=148-(i//3)*29; x=col*160+3
            d.add(Rect(x,y,154,23,fillColor=colors.HexColor('#eef3f7'),strokeColor=colors.HexColor('#cbd5df')))
            d.add(String(x+5,y+8,row['id']+' '+row['title'][:20],fontSize=7))
    return d

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--records',type=Path,default=Path('docs/state-forward-docket/2026-10-17/records.json'))
    parser.add_argument('--pdf',type=Path,default=Path('output/pdf/harnessdesk-state-forward-docket-20261025.pdf'))
    args=parser.parse_args(); src=args.records.resolve(); root=src.parent; r=json.loads(src.read_text())
    for name,source in r.get('diagrams',{}).items():
        (root/(name+'.mmd')).write_text(source)
    styles=getSampleStyleSheet()
    styles.add(ParagraphStyle(name='BodyHD',fontName='Helvetica',fontSize=10,leading=14,spaceAfter=10,wordWrap='CJK'))
    styles.add(ParagraphStyle(name='SmallHD',fontName='Helvetica',fontSize=8,leading=11,wordWrap='CJK'))
    styles.add(ParagraphStyle(name='CellHD',fontName='Helvetica',fontSize=8,leading=11,wordWrap='CJK'))
    styles['Heading1'].textColor=colors.HexColor('#173953'); styles['Heading1'].fontSize=20;styles['Heading1'].leading=25
    styles['Heading2'].textColor=colors.HexColor('#225c7d');styles['Heading2'].fontSize=13
    def para(text,style='BodyHD'):
        return Paragraph(linkify(text),styles[style])
    story=[]; md=['# HarnessDesk State & Forward Docket','',f"Snapshot: {r['snapshot_id']} | As of: {r['as_of']}",'','Evidence class: owner-held operational assessment with PROPOSED observations; no product acceptance.','']
    web=['<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>HarnessDesk State & Forward Docket</title><style>body{max-width:1000px;margin:3rem auto;padding:0 2rem;font:17px/1.6 system-ui;color:#173953}table{border-collapse:collapse;width:100%;font-size:14px}td,th{border:1px solid #cbd5df;padding:8px;text-align:left;overflow-wrap:anywhere}th{background:#e6eff8}h1,h2{line-height:1.2}section{margin:4rem 0}pre{white-space:pre-wrap}a{color:#126486}</style><main><h1>HarnessDesk State &amp; Forward Docket</h1>']
    def text(s):story.append(para(s));md.extend([s,'']);web.append('<p>'+linkify(s)+'</p>')
    def table(headers, rows, widths=None):
        cells=[[para(x,'CellHD')for x in headers]]+[[para(x,'CellHD')for x in row]for row in rows]
        t=Table(cells,colWidths=widths or [480/len(headers)]*len(headers),repeatRows=1,hAlign='LEFT')
        t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor('#e6eff8')),('GRID',(0,0),(-1,-1),0.3,colors.HexColor('#cbd5df')),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),6),('RIGHTPADDING',(0,0),(-1,-1),6),('TOPPADDING',(0,0),(-1,-1),6),('BOTTOMPADDING',(0,0),(-1,-1),6)]))
        story.extend([t,Spacer(1,12)])
        clean=lambda x:str(x).replace('|','/').replace('\n',' ')
        md.extend(['| '+' | '.join(headers)+' |','| '+' | '.join(['---']*len(headers))+' |']+['| '+' | '.join(clean(x)for x in row)+' |'for row in rows]+[''])
        web.append('<table><thead><tr>'+''.join('<th>'+html.escape(x)+'</th>'for x in headers)+'</tr></thead><tbody>'+''.join('<tr>'+''.join('<td>'+linkify(x)+'</td>'for x in row)+'</tr>'for row in rows)+'</tbody></table>')
    for num,title,paragraphs in r['chapters']:
        if story:story.append(PageBreak())
        story.append(para(num+' / '+title,'Heading1'));md.extend(['## '+num+' / '+title,'']);web.append('<section id="s'+num+'"><h2>'+html.escape(num+' / '+title)+'</h2>')
        for s in paragraphs:text(s)
        if num=='00':
            table(['Axis','Current indicator','Admission limit'],[['Raw implementation','UNKNOWN / UNKNOWN','No complete frozen checkpoint denominator'],['Verified engineering','0 accepted / selected proposed predicates','Current source reports and focused checks are not whole-product acceptance'],['Whole usable journeys','0 accepted receipts observed / 6 known surfaces','No current complete app+adapter+user journey'],['Real user value','0 observed sessions; total actual UNKNOWN','No invented feedback/adoption']], [110,150,220])
            table(['Identity','Value'],[['Baseline source',r['subject']['source_revision']],['Baseline docs',r['subject']['documentation_revision']],['New source / candidate',r['candidate_update']['built_source']+' / '+r['candidate_update']['candidate_revision']],['Artifact','CPU-only; strict sign FAIL; no launch'],['Authority','Docket draft PR660; Master Kit1.1; actual user mandate']], [110,370])
        if num=='01':
            for e in r['changes']:text(e['id']+' | '+e['kind']+' | '+e['new']+' | Earned: '+e['earned']+' | Lost: '+e['lost'])
        if num=='04':table(['Journey','Acceptance observed','Next usable result'],[[j['surface'],'0 receipts / '+j['status'],j['next']]for j in r['journeys']], [115,90,275])
        if num=='05':
            story.append(diagram('flow',[]));text('Accessible diagram: Native client connects to private bridge, then native ACP adapter, then host-owned session. Separate terminal/files streams do not imply structured conversation or control.')
        if num=='06':
            story.append(diagram('goals',r['goals']));text('Accessible goal tree: all HD-G01 through HD-G15 are children of HD-ROOT, with cross-cutting authorization, continuity and release assurance. Membership is proposed known intent.')
            for g in r['goals']:
                group_start=len(story)
                story.append(para(g['id']+' / '+g['title'],'Heading2'));md.extend(['### '+g['id']+' / '+g['title'],'']);web.append('<h3>'+html.escape(g['id']+' / '+g['title'])+'</h3>');text(g['state']);text('Authority: '+g['authority']+' Evidence: '+', '.join(g['evidence_ids']))
                story[group_start:]=[KeepTogether(story[group_start:])]
        if num=='07':
            for f in r['findings']:
                group_start=len(story)
                story.append(para(f['id']+' / '+f['title'],'Heading2'));md.extend(['### '+f['id']+' / '+f['title'],'']);web.append('<h3>'+html.escape(f['id']+' / '+f['title'])+'</h3>')
                table(['Field','Known state'],[['Goal / state',f['goal_id']+' / '+f['status']],['Exact source anchor',f['baseline_revision']+' | '+f['location']],['Behavior / consequence',f['present_behavior_and_consequence']],['Positive closure',f['closure_positive']],['Negative closure',f['closure_negative']],['Owner / dependency',f['owner']+' | '+f['work_id']+' | '+', '.join(f['dependencies'])],['Effort / review',f['effort']+' '+f['review']]], [105,375])
                story[group_start:]=[KeepTogether(story[group_start:])]
        if num=='12':table(['Work','Outcome','Dependencies / prior effort'],[[w['id'],w['outcome'],w['dependencies']+' | '+w['effort_hours_prior']+' prior engineer hours; remaining UNKNOWN']for w in r['work']], [55,240,185])
        if num=='15':table(['Risk','Impact','Current gate'],[['Wrong actor / duplicate mutation','Critical','No ambiguous resend; runtime identity required'],['Browser data exposure','Critical','No browser transport accepted; independent grants'],['File conflict / hung process','High','Containment source; external race/deadline open'],['Signing / GPU / device','High','CPU-only compile proof; runtime unqualified'],['False completion / denominator drift','High','Separate axes and explicit scope restatement']], [160,70,250])
        if num=='16':
            table(['Publication layer','State at input freeze'],[['Owner historical report','PR15 preserved at8e199a6e32f9d5062da98d5da89220b48e9afba1'],['Registry historical projection','PR658 preserved; new immutable projection independently handled'],['Current edition','Local generated; final remote verification is publication.json'],['Safari','Opening receipt separately recorded; no user-read claim']], [135,345])
        if num=='18':
            for e in r['evidence']:table(['Evidence','Identity / limits'],[[e['id'],e['kind']+' | '+e['summary']],['Locator',e['locator']],['SHA256',e['sha256']],['Freshness',e['freshness_rule']]], [150,330])
            text('Historical WorkOS origins (not a fresh API read): '+', '.join(r['origins']))
            text('Historical baseline HTTP observations; the current Vercel probe appears separately below.')
            table(['Hostname','First HTTP','Final HTTP'],[[h['hostname'],str(h['first']),h['final']]for h in r['http']], [300,60,120])
            v=r.get('vercel_observation')
            if v:
                text('Append-only Vercel observations; provider-side alias attachment remains unresolved.')
                d=v['deployment']; env=v['environment_variable_metadata']
                table(['Deployment / environment metadata','Observed value'],[
                    ['Deployment identity',d['id']+' | '+d['hostname']],
                    ['Build identity / routing',d['source_revision']+' | Git ref '+d['git_ref']+' | target '+d['target']],
                    ['Deployment created',d['created_at']],
                    ['Variable metadata',env['name']+' | targets '+', '.join(env['targets'])+' | branch '+env['git_branch']+' | added '+env['created_at']],
                    ['Build linkage','NOT_OBSERVED; the variable metadata is a separate project-level observation and no value or bundle was inspected.']
                ],[155,325])
                api_rows=[]
                for observation in v['observations']:
                    when=observation.get('observed_at')
                    if not when:
                        window=observation['observed_at_window']
                        when=window['start']+' – '+window['end']
                    endpoint=observation['provider_api_endpoint']+' | '+observation['provider_field']
                    if observation.get('domain_filter'):
                        endpoint+=' | domain='+observation['domain_filter']
                    api_rows.append([when,endpoint,', '.join(observation['aliases_listed']) or 'aliases=[]'])
                table(['Observed UTC','API endpoint / response field','Reported value'],api_rows,[83,177,220])
                names=v['observations'][0]['aliases_listed']
                http=v['observations'][0]['http_endpoint_observation']
                http_rows=[[d['hostname'],f"GET {http['deployment_hostname_initial_status']} -> {http['deployment_hostname_redirect_class']} -> {http['deployment_hostname_final_status']} {http['deployment_hostname_final_content_class']}"]]
                http_rows.extend([[name,'GET 404; HEAD 404 (observed 2026-10-18T06:39:24Z)'] for name in names])
                table(['Hostname','HTTP edge observation'],http_rows,[275,205])
                latest=v.get('current_http_observation')
                if latest:
                    latest_rows=[[d['hostname'],f"GET {latest['deployment_hostname']['GET_initial_status']} -> {latest['deployment_hostname']['GET_redirect_class']} -> {latest['deployment_hostname']['GET_final_status']} {latest['deployment_hostname']['GET_final_content_class']}; HEAD {latest['deployment_hostname']['HEAD_status']}"]]
                    latest_rows.extend([[entry['hostname'],f"GET {entry['GET_status']}; HEAD {entry['HEAD_status']} (bodies discarded)"] for entry in latest['aliases']])
                    table(['Latest HTTP observation '+latest['observed_at'],'Status'],latest_rows,[275,205])
                preview=v.get('preview_deployment_update')
                if preview:
                    attempt=preview['deployment_attempt']; workos=preview['workos_application']; metadata=preview['environment_variable_metadata']
                    table(['2026-10-19 Preview report (user-supplied)','Observed value / limit'],[
                        ['Environment metadata',metadata['name']+' | target '+metadata['target']+' | branch '+metadata['git_branch']+' | metadata verified='+str(metadata['metadata_verified'])+' | decrypted='+str(metadata['value_decrypted'])+' | value recorded='+str(metadata['value_recorded'])],
                        ['WorkOS Preview app',workos['name']+' | '+workos['app_id']+' | allowed origin '+workos['allowed_origin']],
                        ['Deployment attempt',attempt['deployment_id']+' | project target '+attempt['project_target']+' | readyState '+attempt['ready_state']+' | build '+attempt['build_state']],
                        ['Source identity','Remote preview-branch checkout '+attempt['remote_preview_branch_checkout_revision']+'; deployment inspection returned gitSource SHA='+str(attempt['git_source_sha_returned_by_deployment_inspection'])+'. No deployment/source identity is asserted.'],
                        ['HTTP',f"GET {attempt['http']['GET_status']}; HEAD {attempt['http']['HEAD_status']} -> {attempt['http']['redirect_class']}"],
                        ['Aliases / cancellation','Alias inventory '+attempt['alias_inventory']['state']+' (MCP '+attempt['alias_inventory']['MCP']+'; CLI '+attempt['alias_inventory']['CLI']+'); remote cancellation '+attempt['remote_cancellation_state']+' after local command '+attempt['command_runtime']+'.'],
                        ['Scope','No retry, production operation, alias mutation, auth bypass, environment value read, screenshot, or app source-code change.']
                    ],[145,335])
                post=v.get('post_deployment_http_observation')
                if post:
                    hosts=[[entry['hostname'],f"GET {entry['GET_status']}; HEAD {entry['HEAD_status']}; Location host {entry['location_host']}"] for entry in post['deployment_hosts']]
                    hosts.extend([[entry['hostname'],f"GET {entry['GET_status']}; HEAD {entry['HEAD_status']}"] for entry in post['historic_alias_hosts']])
                    table(['Post-deployment report '+post['observed_at'],'HTTP edge response'],hosts,[275,205])
                    api=post['alias_api']
                    table(['Alias API report','Reported result'],[[entry['hostname'],entry['result']+'; count='+str(entry['count'])]for entry in api['historic_alias_queries']]+[[api['new_deployment_endpoint']['deployment_id'],api['new_deployment_endpoint']['result']+'; count='+str(api['new_deployment_endpoint']['count'])+'; '+api['new_deployment_endpoint']['endpoint']]], [275,205])
                    text('Limit: Response bodies were not examined. These endpoint-specific responses do not establish application-content reachability, global provider routing state, alias deletion, or complete containment.')
                refresh=v.get('latest_provider_refresh')
                if refresh:
                    cli=refresh['cli_inspect']; aliases=refresh['scoped_alias_list']
                    table(['Latest provider refresh '+refresh['observed_at'],'Reported result / claim boundary'],[
                        ['Connector read','HTTP '+str(refresh['connector_get']['status'])],
                        ['CLI inspect',cli['result']+'; '+cli['deployment_id']+'; target '+cli['target']+'; status '+cli['status']+'; '+cli['url']],
                        ['Scoped alias page',str(aliases['returned_entry_count'])+' entries; '+str(aliases['deployment_id_match_count_on_returned_page'])+' deployment-ID matches on this page; global inventory '+aliases['global_inventory']],
                        ['Claim boundary',refresh['claim_boundary']]
                    ],[145,335])
                analysis=v['cause_analysis']
                table(['Client-ID page analysis','Evidence / closure oracle'],[
                    ['Leading hypothesis / confidence',analysis['leading_hypothesis']+' | '+analysis['confidence']],
                    ['Alternatives','; '.join(analysis['alternatives'])],
                    ['Falsifier',analysis['falsifier']],
                    ['Alias attachment',v['provider_alias_attachment']+'; HTTP 404s do not prove provider unbinding or complete containment.'],
                    ['Historical e73 attribution',v['historical_note_conflict']]
                ],[145,335])
            freeze=r.get('locked_role_refresh')
            if freeze:
                table(['Locked-role refresh boundary','State'],[
                    ['Status',freeze['status']],
                    ['Frozen snapshot',freeze['frozen_snapshot_id']+' / '+freeze['frozen_as_of']],
                    ['Reason',freeze['reason']],
                    ['Next action',freeze['next_action']]
                ],[145,335])
            for s in r['limitations']:text('Limitation: '+s)
        web.append('</section>')
    web.append('</main></html>'); (root/'DOCKET.md').write_text('\n'.join(md));(root/'DOCKET.html').write_text('\n'.join(web))
    args.pdf.parent.mkdir(parents=True,exist_ok=True)
    def footer(canvas,doc):
        canvas.saveState();canvas.setFont('Helvetica',8);canvas.setFillColor(colors.HexColor('#456078'));canvas.drawString(48,27,'HarnessDesk | proposed known-intent baseline | no product acceptance');canvas.drawRightString(564,27,str(doc.page));canvas.restoreState()
    doc=SimpleDocTemplate(str(args.pdf),pagesize=(612,792),leftMargin=48,rightMargin=48,topMargin=45,bottomMargin=48,title='HarnessDesk State & Forward Docket',author='HarnessDesk owner-held assessment')
    doc.build(story,onFirstPage=footer,onLaterPages=footer)
    outputs=[root/'DOCKET.md',root/'DOCKET.html',args.pdf]
    inputs=[p for p in root.rglob('*') if p.is_file() and p.name not in ['BUILD-MANIFEST.json','publication.json','DOCKET.md','DOCKET.html','README.md']]+list(Path(__file__).parent.glob('*.py'))
    repo_root=Path(__file__).resolve().parents[2]
    manifest={'renderer_version':VERSION,'python':platform.python_version(),'reportlab':reportlab.Version,'source_records_sha256':sha(src),'subject':r['subject'],'candidate_update':r['candidate_update'],'input_files':[{'path':str(p.relative_to(root))if p.is_relative_to(root)else str(p),'sha256':sha(p)}for p in sorted(inputs)],'output_files':[{'path':str(p.resolve().relative_to(repo_root))if p.resolve().is_relative_to(repo_root)else str(p),'sha256':sha(p),'bytes':p.stat().st_size}for p in outputs],'note':'Manifest excludes own bytes; publication receipts append separately. Input JSON canonical; reading projections generated. PDF invariant metadata timestamp is deterministic; actual observation time is records.as_of.'}
    dump(root/'BUILD-MANIFEST.json',manifest)
    print(json.dumps({'pdf':str(args.pdf.resolve()),'sha256':sha(args.pdf),'records':sha(src),'generated':['DOCKET.md','DOCKET.html','BUILD-MANIFEST.json']}))
if __name__=='__main__':main()
