#!/usr/bin/env python3
"""Render the owner-held typed dossier to Markdown, HTML and paginated PDF."""
import hashlib, html, json, pathlib, sys, re
from build_identity import build_identity
from xml.sax.saxutils import escape
from build_docket_cockpit import render_cockpit
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, Preformatted
ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = ROOT / 'reports/state-forward-v1'
def digest(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def linked(text, pdf=False):
    parts=re.split(r'(https?://[^\s<>]+)',str(text))
    return ''.join(('<link href="'+escape(x,{'\"':'&quot;'})+'" color="#005d85">'+escape(x)+'</link>' if pdf else '<a href="'+html.escape(x,quote=True)+'">'+html.escape(x)+'</a>') if x.startswith(('http://','https://')) else escape(x) for x in parts)
def build():
    source = BASE / 'dossier.json'
    d = json.loads(source.read_text())
    d['sections'] = [s for s in d['sections'] if int(s['id']) < 19] + render_cockpit(d, BASE)
    (BASE/'snapshot.json').write_text(json.dumps(d['sfd_snapshot'],indent=2)+'\n')
    (BASE/'records.jsonl').write_text('\n'.join(json.dumps(x) for x in d['events'])+'\n')
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(name='SmallCell', fontName='Helvetica', fontSize=7.4, leading=10, spaceAfter=3))
    styles.add(ParagraphStyle(name='BodyText2', fontName='Helvetica', fontSize=10, leading=14, spaceAfter=9))
    styles.add(ParagraphStyle(name='Code2', fontName='Courier', fontSize=7.6, leading=10))
    story=[]; md=[]; hs=[]
    def p(text, sty='BodyText2'): return Paragraph(linked(text,True), styles[sty])
    for i,s in enumerate(d['sections']):
        if i: story.append(PageBreak())
        story += [p(s['title'],'Heading1'), p(d['snapshot_id']+' | '+d['observed_at'],'SmallCell'), Spacer(1,10)]
        md += ['# '+s['title'], '']
        hs += ['<section id="'+s['id']+'"><h1>'+html.escape(s['title'])+'</h1>']
        for b in s.get('paragraphs',[]):
            story.append(p(b)); md += [b,'']; hs += ['<p>'+linked(b)+'</p>']
        if s.get('diagram'):
            story += [Preformatted(s['diagram'],styles['Code2']),Spacer(1,10)]
            md += ['```text',s['diagram'],'```','']; hs += ['<pre>'+html.escape(s['diagram'])+'</pre>']
        for table in s.get('tables',[]):
            cols = table['columns']; rows = table['rows']
            cells = [[Paragraph('<font color="white">'+escape(str(x))+'</font>',styles['SmallCell']) for x in cols]] + [[p(str(x),'SmallCell') for x in r] for r in rows]
            weights=table.get('widths',[1]*len(cols)); avail=A4[0]-88
            t=Table(cells,colWidths=[avail*w/sum(weights) for w in weights],repeatRows=1,hAlign='LEFT')
            t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor('#17334b')),('TEXTCOLOR',(0,0),(-1,0),colors.white),('VALIGN',(0,0),(-1,-1),'TOP'),('GRID',(0,0),(-1,-1),.3,colors.HexColor('#ccd5df')),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,colors.HexColor('#f0f4f7')]),('LEFTPADDING',(0,0),(-1,-1),6),('RIGHTPADDING',(0,0),(-1,-1),6),('TOPPADDING',(0,0),(-1,-1),5),('BOTTOMPADDING',(0,0),(-1,-1),5)]))
            # Paragraph styles control color, so use explicit white text on header.
            for c,x in enumerate(cols): cells[0][c]=Paragraph('<font color="white">'+escape(str(x))+'</font>',styles['SmallCell'])
            story += [t,Spacer(1,12)]
            md += ['| '+' | '.join(cols)+' |','| '+' | '.join(['---']*len(cols))+' |']
            md += ['| '+' | '.join(str(x).replace('|','/') for x in r)+' |' for r in rows]; md += ['']
            hs += ['<table><thead><tr>'+''.join('<th>'+html.escape(c)+'</th>' for c in cols)+'</tr></thead><tbody>']
            hs += ['<tr>'+''.join('<td>'+linked(str(x))+'</td>' for x in r)+'</tr>' for r in rows]; hs += ['</tbody></table>']
        for link in s.get('links',[]):
            label=link['label'];url=link['url']
            story.append(Paragraph('<link href="'+escape(url,{'\"':'&quot;'})+'" color="#005d85">'+escape(label)+'</link>',styles['SmallCell']))
            md += ['['+label+']('+url+')','']
            hs += ['<p><a href="'+html.escape(url,quote=True)+'">'+html.escape(label)+'</a></p>']
        hs += ['</section>']
    (BASE/'ASSESSMENT.md').write_text('\n'.join(md))
    css='body{font:16px/1.55 system-ui,sans-serif;max-width:1100px;margin:3rem auto;padding:0 2rem;color:#17334b}section{margin:4rem 0}table{border-collapse:collapse;width:100%;font-size:14px}td,th{border:1px solid #cbd5df;padding:9px;text-align:left;vertical-align:top}th{background:#17334b;color:white}pre{background:#eef3f7;padding:18px;overflow:auto}h1{border-bottom:3px solid #35799b;padding-bottom:12px}a{color:#005d85}@media print{section{break-before:page}}'
    (BASE/'ASSESSMENT.html').write_text('<!doctype html><html lang="en"><meta charset="utf-8"><title>Browser project State and Forward Docket</title><style>'+css+'</style><body><nav>'+''.join('<a href="#'+s['id']+'">'+html.escape(s['title'])+'</a><br>' for s in d['sections'])+'</nav>'+''.join(hs)+'</body></html>')
    pdf=ROOT/'output/pdf/browser-state-forward-docket.pdf'
    def footer(canvas,doc):
        canvas.setFont('Helvetica',8); canvas.setFillColor(colors.HexColor('#566575'))
        canvas.drawString(44,26,'Browser / Computer Use | evidence-bound project docket')
        canvas.drawRightString(A4[0]-44,26,str(doc.page))
    SimpleDocTemplate(str(pdf),pagesize=A4,rightMargin=44,leftMargin=44,topMargin=40,bottomMargin=44,title='Browser Project State and Forward Docket',author='KooshaPari / Codex',invariant=1).build(story,onFirstPage=footer,onLaterPages=footer)
    out={'schema_version':'1.1.0','snapshot_id':d['snapshot_id'],**build_identity(ROOT),'source_sha256':digest(source),'generator_sha256':digest(pathlib.Path(__file__)),'python_version':sys.version,'reportlab_version':__import__('reportlab').Version,'outputs':{str(x.relative_to(ROOT)):digest(x) for x in [BASE/'ASSESSMENT.md',BASE/'ASSESSMENT.html',BASE/'VERDICT-TREE.md',BASE/'verdict-tree.json',pdf]}}
    (BASE/'build.json').write_text(json.dumps(out,indent=2)+'\n')
    pub=dict(d['publication_source']);pub.update(snapshot_id=d['snapshot_id'],source_sha256=out['source_sha256'],build_parent=d['repo_input_commit'],artifact_sha256=out['outputs'])
    (BASE/'publication.json').write_text(json.dumps(pub,indent=2)+'\n')
    (BASE/'claims.json').write_text(json.dumps(d['claims'],indent=2)+'\n')
    (BASE/'requirement-crosswalk.json').write_text(json.dumps(d['requirement_crosswalk'],indent=2)+'\n')
    (BASE/'unfinished-obligations.json').write_text(json.dumps(d['unfinished_obligations'],indent=2)+'\n')
    print(json.dumps(out,indent=2))
if __name__=='__main__': build()
