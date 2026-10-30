#!/usr/bin/env python3
"""Render the append-only owner DeltaTree; no baseline or admission mutation."""
import copy
import hashlib
import html
import json
import platform
from pathlib import Path
from xml.sax.saxutils import escape

import jsonschema
import reportlab
from reportlab import rl_config
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, Preformatted

rl_config.invariant = 1
ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT / 'docs/state-forward-docket/2026-10-17'
DELTA = BASE / 'deltas/native-launch-20261017'
PDF = ROOT / 'output/pdf/harnessdesk-native-launch-delta-20261017.pdf'


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def validate(d):
    jsonschema.validate(d, json.loads((DELTA / 'delta.schema.json').read_text()))
    baseline = json.loads((BASE / 'records.json').read_text())
    assert sha(BASE / 'records.json') == d['baseline']['records_sha256']
    assert sha(BASE / 'BUILD-MANIFEST.json') == d['baseline']['manifest_sha256']
    assert d['baseline']['membership'] == [g['id'] for g in baseline['goals']]
    assert d['scope']['count'] == len(d['baseline']['membership']) == 15
    assert d['scope']['membership'] == 'UNCHANGED'
    assert [g['id'] for g in d['changes']] == d['scope']['changed_branches'] == ['HD-G01', 'HD-G14']
    assert d['scope']['affected_ancestors'] == ['HD-ROOT']
    for g in d['changes']:
        old = next(x for x in baseline['goals'] if x['id'] == g['id'])
        assert g['parent'] == old['parent'] == 'HD-ROOT'
        assert g['title'] == old['title']
    for e in d['evidence']:
        assert sha(DELTA / e['path']) == e['sha256']
    witness = json.loads((DELTA / 'raw/ephemeral-native-launch-20261017.json').read_text())
    assert d['subject']['tested_built_source'] == witness['source_commit']
    assert d['subject']['artifact'] == witness['app']
    assert d['subject']['bundle_id'] == witness['bundle_id']
    assert d['subject']['artifact_dylib_sha256'] == witness['owned_copy_hashes']['Contents/MacOS/HarnessDesk.debug.dylib']
    assert witness['tests']['passed'] == 3 and witness['tests']['failures'] == 0
    assert witness['strict_verify_exit'] == 0 and witness['survived_five_seconds']
    assert witness['mode_marker_observed'] and witness['cleanup_confirmed']


def main():
    d = json.loads((DELTA / 'delta.json').read_text())
    validate(d)
    rejected = []
    for label, mutate in [
        ('fake acceptance', lambda x: x['admission'].update(accepted_full_goal_credit=1)),
        ('native SFD mislabel', lambda x: x['admission'].update(sfd_native_snapshot=True)),
        ('wrong witness source', lambda x: x['subject'].update(tested_built_source='0' * 40)),
        ('scope shrink', lambda x: x['scope'].update(count=14)),
    ]:
        bad = copy.deepcopy(d)
        mutate(bad)
        try:
            validate(bad)
        except (AssertionError, jsonschema.ValidationError):
            rejected.append(label)
        else:
            raise AssertionError('negative control accepted: ' + label)
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(name='DeltaBody', fontName='Helvetica', fontSize=9.5,
                              leading=13, spaceAfter=8, wordWrap='CJK'))
    styles.add(ParagraphStyle(name='DeltaSmall', fontName='Helvetica', fontSize=8,
                              leading=10.5, spaceAfter=5, wordWrap='CJK'))
    styles['Heading1'].textColor = colors.HexColor('#173953')
    styles['Heading1'].fontSize = 22
    styles['Heading1'].leading = 27
    styles['Heading2'].textColor = colors.HexColor('#225c7d')
    styles['Heading2'].fontSize = 13
    styles['Heading2'].leading = 17
    story, md, web = [], [], []
    def p(s, small=False):
        story.append(Paragraph(escape(str(s)), styles['DeltaSmall' if small else 'DeltaBody']))
        md.extend([str(s), ''])
        web.append('<p>' + html.escape(str(s)) + '</p>')
    def heading(s, page=False):
        if page:
            story.append(PageBreak())
        story.append(Paragraph(escape(s), styles['Heading1']))
        md.extend(['# ' + s, ''])
        web.append('<section><h1>' + html.escape(s) + '</h1>')
    def sub(s):
        story.append(Paragraph(escape(s), styles['Heading2']))
        md.extend(['## ' + s, ''])
        web.append('<h2>' + html.escape(s) + '</h2>')
    def table(rows, widths=(120, 360)):
        cells = [[Paragraph(escape(str(c)), styles['DeltaSmall']) for c in row] for row in rows]
        t = Table(cells, colWidths=widths, hAlign='LEFT')
        t.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#e6eff8')),
            ('GRID', (0, 0), (-1, -1), .3, colors.HexColor('#cad4df')),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6)]))
        story.extend([t, Spacer(1, 10)])
        clean = lambda c: str(c).replace('|', '/').replace('\n', ' ')
        md.extend(['| ' + ' | '.join(clean(c) for c in rows[0]) + ' |', '| --- | --- |'])
        md.extend('| ' + ' | '.join(clean(c) for c in row) + ' |' for row in rows[1:])
        md.append('')
        web.append('<table>' + ''.join('<tr>' + ''.join('<td>' + html.escape(str(c)) + '</td>' for c in row) + '</tr>' for row in rows) + '</table>')
    heading('HarnessDesk / Native launch delta')
    p('POST-FROZEN SUPPLEMENT | 2026-10-17 | ' + d['record_class'])
    p('One native engineering event adds component proof. It does not admit a complete goal, usable journey, CVP or real user value. The frozen 35-page dossier remains the full reading baseline.')
    table([['Axis', 'Delta and present boundary'],
           ['Raw implementation', 'Advanced: Debug macOS ephemeral selection, volatile app-owned state, connection/deep-link/APNs gates. Complete checkpoint denominator UNKNOWN.'],
           ['Engineering', 'Earned bounded tests/build/signature/process evidence; accepted full-goal credit remains 0; full verdict UNKNOWN.'],
           ['Usable journeys', d['scope']['journeys']],
           ['Real user value', 'NOT_OBSERVED; no qualifying operator/consumer session or feedback receipt.'],
           ['Membership', '15 PROPOSED known branches UNCHANGED. Only HD-G01, HD-G14 and HD-ROOT roll-up are printed. No exhaustive-history or accepted-denominator claim.']])
    sub('Exact source and delivery state')
    table([['Identity', 'Pin'], ['Frozen docs baseline', d['baseline']['commit']],
           ['Tested / built subject', d['subject']['tested_built_source']],
           ['PR21 head / state', d['subject']['pr21_head'] + ' / merged into candidate'],
           ['PR12 candidate', d['subject']['integrated_candidate'] + ' / OPEN draft'],
           ['Default unchanged', d['subject']['default_unchanged']]])
    p('Integration preserves 102 non-document byte/mode/path records. Tests/build are inherited from their exact source, not rerun. Artifact observation remains bound to the owned signed copy.', True)
    heading('Changed branches and ancestor', True)
    tree = 'HD-ROOT  full verdict UNKNOWN; no accepted gain\n|-- HD-G01  bounded signed Debug process-start proof\n`-- HD-G14  bounded local ad-hoc signature proof\nOther 13 goal branches: unchanged by this event'
    story.append(Preformatted(tree, styles['Code']))
    md.extend(['```text', tree, '```', ''])
    web.append('<pre>' + html.escape(tree) + '</pre>')
    for c in d['changes']:
        sub(c['id'] + ' / ' + c['title'])
        table([['Attribution', 'Evidence-bound delta']] + [[k.title(), c[k]] for k in ['before', 'after', 'earned', 'retained', 'lost', 'uncertainty']])
    p('HD-ROOT: unique leaf membership remains fifteen. Both changed leaves share this parent; their component evidence is not counted twice or converted into a product percentage. Numerator/denominator and percentage-point change remain undefined for whole-goal implementation and acceptance.', True)
    heading('Claim ledger / execution and limits', True)
    p('These are material author-reported observations from one pinned originating receipt family. MD, JSON and this PDF are projections, not independent confirmations. No qualification instrument or SFD-native result is admitted.')
    for c in d['claims']:
        sub(c['id'])
        p(c['claim'])
        p('Method: ' + c['method'] + ' Limit: ' + c['limit'], True)
    p('Observation time: 2026-10-17; exact UTC trial interval unavailable in the upstream receipt. Ingestion: ' + d['generated_at'] + '. No timestamp has been inferred from commit time.', True)
    heading('Uncertainty, next action and custody', True)
    for k, values in d['uncertainty'].items():
        sub(k.replace('_', ' ').title())
        for value in values:
            p(value, True)
    sub('Next action / stop rule')
    p(d['next']['action'], True)
    p(d['next']['stop'] + ' ' + d['next']['scope'], True)
    sub('Canonical source, evidence and authority')
    p('delta.json is the sole authoring input. Local schema defines OWNER_REPORTED_COMPONENT_DELTA; it deliberately does not claim native SFD snapshot compatibility. Baseline records and generated role files stay immutable. Hashes prove byte integrity, not observer authenticity.', True)
    p('Authority: Registry draft PR660 at ' + d['authority']['docket_draft_revision'] + '; retained Master Assessment Kit 1.1 at ' + d['authority']['masterkit_repository_revision'] + '.', True)
    p('Baseline records SHA-256: ' + d['baseline']['records_sha256'], True)
    p('Frozen PDF SHA-256: ' + d['baseline']['pdf_sha256'], True)
    for e in d['evidence']:
        p(e['id'] + ' / ' + e['path'], True)
        p('SHA-256 ' + e['sha256'], True)
        url = e['origin']
        story.append(Paragraph('<link href="' + escape(url) + '">Pinned GitHub source</link>', styles['DeltaSmall']))
        md.extend(['[Pinned GitHub source](' + url + ')', ''])
        web.append('<p><a href="' + html.escape(url) + '">Pinned GitHub source</a></p>')
    p('Evaluator: ' + d['evaluator']['id'] + '. ' + d['evaluator']['semantics'], True)
    PDF.parent.mkdir(parents=True, exist_ok=True)
    def footer(canvas, doc):
        canvas.setFont('Helvetica', 8)
        canvas.setFillColor(colors.HexColor('#456078'))
        canvas.drawString(54, 28, 'HarnessDesk | owner component delta | no product acceptance')
        canvas.drawRightString(540, 28, str(doc.page))
    SimpleDocTemplate(str(PDF), pagesize=(594, 842), leftMargin=54, rightMargin=60,
                      topMargin=44, bottomMargin=48, title='HarnessDesk Native Launch Delta').build(story, onFirstPage=footer, onLaterPages=footer)
    (DELTA / 'DELTA.md').write_text('\n'.join(md))
    (DELTA / 'DELTA.html').write_text('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HarnessDesk Native Launch Delta</title><style>body{max-width:960px;margin:3rem auto;padding:0 2rem;color:#173953;font:17px/1.5 system-ui}table{border-collapse:collapse;width:100%}td{border:1px solid #cad4df;padding:8px;overflow-wrap:anywhere}tr:first-child{background:#e6eff8}pre{white-space:pre-wrap}h1{margin-top:3rem}a{color:#126486}</style><main>' + '\n'.join(web) + '</main></html>')
    outputs = [DELTA / 'DELTA.md', DELTA / 'DELTA.html', PDF]
    inputs = [DELTA / 'delta.json', DELTA / 'delta.schema.json', Path(__file__).resolve()] + [DELTA / e['path'] for e in d['evidence']]
    manifest = {'renderer':d['evaluator']['id'], 'python':platform.python_version(),
                'reportlab':reportlab.Version, 'record_class':d['record_class'],
                'positive_checks':'schema, baseline hashes, membership, parents, witness source/artifact/hash and receipt assertions PASS',
                'negative_checks_rejected':rejected,
                'inputs':{str(p.relative_to(ROOT)):sha(p) for p in inputs},
                'outputs':{str(p.relative_to(ROOT)):sha(p) for p in outputs},
                'limits':'Structural/integrity checks only; not independent execution or product acceptance. Manifest excludes itself and later publication/visual QA receipts.'}
    (DELTA / 'BUILD-MANIFEST.json').write_text(json.dumps(manifest, indent=2) + '\n')
    print(json.dumps({'pdf':str(PDF),'sha256':sha(PDF),'positive':'PASS','negative_rejected':rejected}, indent=2))


if __name__ == '__main__':
    main()
