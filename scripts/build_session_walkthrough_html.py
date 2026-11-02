#!/usr/bin/env python3
"""Build the browser-qualification session walkthrough HTML.

Self-contained, single file, no external assets. Every fact on the page is
read from a committed artifact or from the live workspace at build time:

  reports/state-forward-v1/verdict-tree.json          25 rows x 4 dimensions
  reports/state-forward-v1/unfinished-obligations.json 36 obligations
  reports/state-forward-v1/dossier.json                forward DAG, horizons
  reports/state-forward-v1/evidence/20261028-trial5-*   the single verified trial
  reports/state-forward-v1/evidence/20261028-trial6-*   the 3-repeat suite
  git log                                              the repository record
  herdr api snapshot / herdr pane list                 the live workspace

The evidence-reading helpers live in walkthrough_evidence.py and the page
shell in walkthrough_template.py, so this module stays a thin assembler.
"""
import json
import os
import pathlib
import sys
from datetime import datetime, timezone

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))

import prompt_timeline as _pt
import walkthrough_evidence as ev
import walkthrough_sections as _sections
from build_dag_graph_html import render as render_graph
from dag_graph_model import parse_forward_dag
from dag_graph_model import parse_horizons as parse_forecast_horizons
from walkthrough_template import HTML_TEMPLATE, PAGE_CSS
# ---- WBS / PERT programme plan (parsed from the committed plan doc) ----
import wbs_pert_plan as _wbs  # noqa: E402


def render_wbs_rows():
    return _wbs.render_wbs_table()


def render_pert_rows():
    return _wbs.render_pert_table()


REPO = pathlib.Path('/Users/kooshapari/CodeProjects/Phenotype/repos/phenoreg-browser-audit')
OUT = pathlib.Path('/Users/kooshapari/Exports/browser-qualification-walkthrough.html')

# The live workspace, resolved from the environment by the evidence module.
# This module used to carry its own hardcoded 'wA' copy, which drifted from
# the one in walkthrough_evidence.py and pointed at a workspace that no longer
# existed. One source of truth for the live id; the attributed (historical)
# workspace and pane stay separate and fixed.
from walkthrough_evidence import ATTRIBUTED_PANE as ATTRIBUTED_PANE  # noqa: E402
from walkthrough_evidence import SPACE_ID as SPACE_ID  # noqa: E402

SCALE = 6  # pixels per herdr grid unit

VERDICT_COLOR = {
    'PASS': '#2e7d32', 'FAIL': '#c62828', 'NOT_RUN': '#8e24aa',
    'UNKNOWN': '#546e7a', 'STALE': '#f57c00', 'BLOCKED': '#e65100',
    'NOT_APPLICABLE': '#78909c', '?': '#546e7a',
}
VERDICT_GLYPH = {
    'PASS': '#', 'FAIL': 'F', 'NOT_RUN': '-', 'UNKNOWN': '?',
    'STALE': 'S', 'BLOCKED': 'B', 'NOT_APPLICABLE': 'N', '?': '?',
}
STATE_COLOR = {'UNKNOWN': '#546e7a'}

TL_TAG_CLASS = {ev.CONFIRMED: 'conf', ev.UNCLEAR: 'unc', ev.NOT_ESTABLISHED: 'unc',
                ev.NOT_APPLICABLE: 'na'}


def esc(s):
    return (str(s).replace('&', '&amp;').replace('<', '&lt;')
            .replace('>', '&gt;').replace('"', '&quot;'))


def read_json(rel):
    return json.loads((REPO / rel).read_text())


def parse_horizon_table(dossier):
    """The 7 horizons with their engineering / parallel / risk columns.

    This is the dossier's own horizon table, which is where the PERT
    three-point values live.
    """
    out = []
    for section in dossier['sections']:
        for table in section.get('tables', []):
            for row in table.get('rows', []):
                if not (isinstance(row, list) and row):
                    continue
                head = str(row[0])
                if ':' not in head:
                    continue
                label, name = head.split(':', 1)
                label, name = label.strip(), name.strip()
                if label not in ('30min', '1hour', '4hours', '24hours', 'CVP',
                                 'MVP', 'Maturefullintent'):
                    continue
                out.append({
                    'label': label, 'name': name,
                    'eng': str(row[1]) if len(row) > 1 else '',
                    'par': str(row[2]) if len(row) > 2 else '',
                    'risk': str(row[3]) if len(row) > 3 else '',
                })
    return out


def parse_triples(text):
    import re
    m = re.match(r'\s*([\d.]+)\s*/\s*([\d.]+)\s*/\s*([\d.]+)', text)
    if not m:
        return None
    try:
        return [float(x) for x in m.groups()]
    except ValueError:
        return None


def pert(low, likely, high):
    mean = (low + 4 * likely + high) / 6.0
    var = ((high - low) / 6.0) ** 2
    return mean, var ** 0.5


def fmt_num(x):
    return ('%.2f' % x).rstrip('0').rstrip('.')


def horizon_evidence(dossier):
    out = {}
    for fc in dossier.get('forecast_components', []) or []:
        name = str(fc.get('horizon') or '').strip()
        if not name:
            continue
        eff = str(fc.get('aggregate_agent_effort_low_likely_high') or '')
        low = eff.lower()
        if 'engineer-hour' in low:
            unit = 'engineer-hours'
        elif 'engineer-week' in low:
            unit = 'engineer-weeks'
        elif low.startswith('not_estimable'):
            unit = 'NOT_ESTIMABLE'
        else:
            unit = 'UNSTATED'
        out[name] = {'eclass': str(fc.get('estimate_class') or 'NOT_RECORDED'),
                     'units': unit}
    return out


def render_timeline(items):
    """Day-grouped timeline rows."""
    out, day = [], None
    for e in items:
        d = e['ts'][:10] if e['ts'] else 'UNDATED'
        if d != day:
            day = d
            out.append('<div class="tl-day">%s</div>' % esc(d))
        tag = TL_TAG_CLASS.get(e['state'], 'na')
        out.append(
            '<div class="tl-row">'
            '<div class="tl-when">%s</div>'
            '<div class="tl-rail"><span class="tl-dot %s"></span></div>'
            '<div class="tl-body">'
            '<div class="tl-title">%s<span class="tl-tag %s">%s</span></div>'
            '<div class="tl-detail">%s</div>'
            '<div class="tl-src">%s</div>'
            '</div></div>' % (
                esc(e['ts'][11:19] or e['ts']),
                esc(e['kind']), esc(e['title']), tag, esc(e['state']),
                esc(e['detail']), esc(e['src'])))
    return ''.join(out)


def render_runs(runs):
    out = []
    for r in runs:
        def yn(v):
            if v is True:
                return '<span class="yes">yes</span>'
            if v is False:
                return '<span class="no">no</span>'
            return '<span class="unk">not recorded</span>'
        ram = '&mdash;'
        if r['ram_p95'] is not None or r['ram_peak'] is not None:
            ram = '%s / %s MiB%s' % (
                ('%.1f' % r['ram_p95']) if r['ram_p95'] is not None else '?',
                ('%.1f' % r['ram_peak']) if r['ram_peak'] is not None else '?',
                ' <span class="small">(qualified)</span>' if r['mem_qualified'] else '')
        out.append(
            '<tr><td class="small">%s</td><td class="mono">%s</td><td>%s</td>'
            '<td>%s</td><td>%s</td><td>%s</td><td class="mono">%s s</td>'
            '<td class="mono">%s</td><td>%s</td><td>%s</td>'
            '<td class="mono small">%s</td></tr>' % (
                esc(r['trial']), esc(r['run'][:16]), esc(r['replicate']),
                esc(r['status']), yn(r['strict']), yn(r['ui_verified']),
                ('%.1f' % r['wall_s']) if r['wall_s'] is not None else '&mdash;',
                ram, yn(r['controller_cleanup']), yn(r['graceful_shutdown']),
                esc(r['target_id'] or '&mdash;')))
    return ''.join(out)


def render_grants(chain):
    out = []
    for g in chain:
        out.append(
            '<tr><td>%s</td><td class="mono small">%s</td><td class="mono">%s</td>'
            '<td class="small">%s</td><td class="small">%s</td><td class="small">%s</td></tr>'
            % (esc(g['kind']), esc(g['at']), esc(g['nonce']), esc(g['limit']),
               esc(g['status']), esc(g['text'])))
    return ''.join(out)


def render_matrix(matrix, my_pane):
    """The live workspace drawn to scale, plus an exact-rect readout."""
    if matrix.get('error') or not matrix.get('panes'):
        return ('<div class="scalewrap"><div class="note" style="margin:0">'
                'The herdr workspace could not be read at build time: <code>%s</code>. '
                'This section is deliberately left empty rather than reconstructed '
                'from a remembered grid.</div></div>'
                % esc(matrix.get('error') or 'no panes returned'))
    area = matrix['area']
    W, H = area['width'] * SCALE, area['height'] * SCALE
    grid = ev.derived_grid(matrix)
    boxes, rows = [], []
    for p in matrix['panes']:
        cls = 'sp mine' if p['pane'] == my_pane else (
            'sp prob' if p['pane'] == ATTRIBUTED_PANE else 'sp')
        tag = 'THIS SESSION' if p['pane'] == my_pane else (
            'PROBABLE' if p['pane'] == ATTRIBUTED_PANE else p['status'].upper())
        cell = grid['cells'].get(p['pane'])
        cell_txt = (ev.cell_name(cell[0], cell[1], grid['rows'], grid['cols'])
                    if cell else '-')
        boxes.append(
            '<div class="%s" style="left:%dpx;top:%dpx;width:%dpx;height:%dpx" '
            'title="%s &mdash; %s"><div class="spl">%s</div>'
            '<div class="spg">%s</div></div>' % (
                cls, p['x'] * SCALE, p['y'] * SCALE,
                max(6, p['w'] * SCALE), max(6, p['h'] * SCALE),
                esc(p['pane']), esc(tag), esc(p['label']), esc(tag)))
        rows.append(
            '<tr><td class="mono">%s</td><td>%s</td><td class="mono small">%s</td>'
            '<td class="small">%s</td><td class="mono">%d</td><td class="mono">%d</td>'
            '<td class="mono">%d</td><td class="mono">%d</td>'
            '<td class="small">%s</td><td class="small">%s</td></tr>'
            % (esc(p['pane']), esc(p['label']), esc(p['agent']), esc(p['status']),
               p['x'], p['y'], p['w'], p['h'], esc(cell_txt), esc(tag)))
    head = ('<div class="matrix-title">Local-chats (workspace %s) &nbsp;&middot;&nbsp; '
            'area x=%s y=%s w=%s h=%s &nbsp;&middot;&nbsp; derived sheet '
            '<b>%s</b> (%s cols &times; %s rows) &nbsp;&middot;&nbsp; %d panes &nbsp;&middot;&nbsp; '
            'drawn to scale at %d px per grid unit</div>'
            % (esc(SPACE_ID), esc(area['x']), esc(area['y']),
               esc(area['width']), esc(area['height']),
               esc(grid['shape'] or 'unknown'), esc(grid['cols']),
               esc(grid['rows']),
               len(matrix['panes']), SCALE))
    scale = ('<div class="scale" style="width:%dpx;height:%dpx">%s</div>'
             % (W, H, ''.join(boxes)))
    table = ('<table style="margin-top:14px"><thead><tr>'
             '<th style="width:80px">Pane</th><th>Label</th>'
             '<th style="width:130px">Agent</th><th style="width:90px">Status</th>'
             '<th style="width:40px">x</th><th style="width:40px">y</th>'
             '<th style="width:40px">w</th><th style="width:40px">h</th>'
             '<th style="width:92px">Cell</th>'
             '<th>Attribution</th></tr></thead><tbody>%s</tbody></table>'
             % ''.join(rows))
    # Operator and environment can disagree about which pane this session is.
    # Showing both beats picking the flattering one.
    note = ''
    mine = grid['cells'].get(my_pane) if my_pane else None
    attr = grid['cells'].get(ATTRIBUTED_PANE)
    if attr is None:
        # The attributed pane is NOT in the live workspace. That is a real
        # discrepancy and the page must say so out loud: the PROBABLE
        # attribution points at a pane that no longer exists here, so no cell
        # can be marked for it, and a reader who assumes the attribution was
        # rendered would be misled. The attribution itself stays in the record
        # (see the caveat block); what is missing is its rendering.
        note = (
            '<div class="note"><b>Three readings of &ldquo;which pane is '
            'this session&rdquo;, and they disagree.</b> '
            '(1) The process environment (<code>HERDR_PANE_ID</code>) '
            'reports <b>%s</b>, which the live geometry places at '
            '<b>%s</b>. '
            '(2) The operator&rsquo;s recorded prompt of '
            '2026-10-28T09:52Z says <i>top right</i> of chats. '
            '(3) The operator&rsquo;s instruction while this section was '
            'written says <i>top left</i>, which is <b>%s</b> (%s). '
            'All three are shown rather than one being chosen. '
            'The attributed pane <b>%s</b> is <b>not present in the live '
            'workspace %s</b>, so no cell is marked for it here; the '
            'attribution remains PROBABLE and is recorded in the caveat block '
            'above, but it could not be drawn against this workspace&rsquo;s '
            'geometry. The environment reading stands on its own: it names the '
            'pane this process runs in, corroborated by that pane&rsquo;s '
            'label and working directory, so the session-to-pane binding is '
            'not in doubt.</div>'
            % (esc(my_pane or '(not reported by herdr)'),
               esc(ev.cell_name(mine[0], mine[1], grid['rows'], grid['cols'])
                   if mine else '(not on this sheet)'),
               esc(ATTRIBUTED_PANE),
               esc(ev.cell_name(attr[0], attr[1], grid['rows'], grid['cols'])
                   if attr else '(not on this sheet)'),
               esc(ATTRIBUTED_PANE), esc(SPACE_ID)))
    elif mine and attr:
        mine_name = ev.cell_name(mine[0], mine[1], grid['rows'], grid['cols'])
        attr_name = ev.cell_name(attr[0], attr[1], grid['rows'], grid['cols'])
        if mine != attr:
            # herdr corroborates the environment reading with fields the
            # operator's positional description cannot account for: this pane's
            # label, its cwd, and its terminal title all describe walkthrough
            # work. That does not make the operator wrong; it means their
            # description refers to a different pane than the one this process
            # runs in.
            # Label and cwd are the stable identifiers. The terminal title is
            # the agent's latest activity line and rewrites itself as work
            # proceeds, so it is reported but NOT relied on: a title that reads
            # "walkthrough retry" at one moment reads something else minutes
            # later, and an argument built on it would silently go stale.
            corroboration = ''
            for p in matrix['panes']:
                if p['pane'] == my_pane:
                    corroboration = (
                        ' The environment reading is corroborated by that '
                        'pane&rsquo;s label (%s) and its working directory (%s). '
                        'Its terminal title at build time read %s, but a title '
                        'is the agent&rsquo;s latest activity line and rewrites '
                        'itself, so it is reported and not relied on.'
                        % (esc(p['label']), esc(p['cwd']), esc(p['title'])))
                    break
            note = (
                '<div class="note"><b>Three readings of &ldquo;which pane is '
                'this session&rdquo;, and they disagree.</b> '
                '(1) The process environment (<code>HERDR_PANE_ID</code>) '
                'reports <b>%s</b>, which the live geometry places at '
                '<b>%s</b>. '
                '(2) The operator&rsquo;s recorded prompt of '
                '2026-10-28T09:52Z says <i>top right</i> of chats. '
                '(3) The operator&rsquo;s instruction while this section was '
                'written says <i>top left</i>, which is <b>%s</b> (%s). '
                'All three are shown rather than one being chosen.%s '
                'Read together: the environment names the pane this process '
                'runs in, corroborated by label and cwd and title; the '
                'operator&rsquo;s positional descriptions therefore refer to a '
                'different pane or to the arrangement on their screen. The cell '
                'marking stays PROBABLE for the audit attribution, but the '
                'session-to-pane binding is not in doubt.</div>'
                % (esc(my_pane), esc(mine_name), esc(attr_name),
                   esc(ATTRIBUTED_PANE), corroboration))
    return ('<div class="scalewrap">%s%s%s%s</div>'
            % (head, scale, table, note))


def build():
    tree = read_json('reports/state-forward-v1/verdict-tree.json')
    dossier = read_json('reports/state-forward-v1/dossier.json')
    obs_doc = read_json('reports/state-forward-v1/unfinished-obligations.json')
    obligations = obs_doc if isinstance(obs_doc, list) else obs_doc.get('unfinished_obligations', [])
    dims = tree['dimensions']
    my_pane = os.environ.get('HERDR_PANE_ID') or ''

    # ---- horizon cards with PERT ----
    horizons = parse_horizon_table(dossier)
    hev = horizon_evidence(dossier)
    hz_rows = []
    for h in horizons:
        meta = hev.get(h['label']) or {}
        t = parse_triples(h['eng'])
        if t:
            mean, sd = pert(*t)
            pert_txt = ('PERT &micro;=%s &sigma;=%s (from %s/%s/%s)' % (
                fmt_num(mean), fmt_num(sd), t[0], t[1], t[2]))
        else:
            pert_txt = 'NOT_ESTIMABLE'
        hz_rows.append(
            '<tr class="hz"><td><span class="st" style="background:%s">UNKNOWN</span></td>'
            '<td class="hname">%s<br><span class="hsub">%s</span></td>'
            '<td class="hm">%s</td><td class="hm">%s</td><td class="hm">%s</td>'
            '<td class="pert">%s<br><span class="hsub">units: %s &middot; class: %s</span>'
            '</td></tr>' % (
                STATE_COLOR['UNKNOWN'], esc(h['label']), esc(h['name']),
                esc(h['eng']), esc(h['par']), esc(h['risk']), pert_txt,
                esc(meta.get('units') or 'UNSTATED'), esc(meta.get('eclass') or 'NOT_RECORDED')))

    # ---- stage spine and its positional horizon pairing ----
    stages = parse_forward_dag(dossier)
    fcast = parse_forecast_horizons(dossier)
    stage_rows = []
    for i, text in enumerate(stages):
        h = fcast[i] if i < len(fcast) else None
        stage_rows.append(
            '<tr><td class="rid">S%d</td><td>%s</td><td class="mono small">%s</td>'
            '<td class="small">%s</td><td class="small">%s</td></tr>' % (
                i + 1, esc(text),
                esc(h['label']) if h else '&mdash;',
                esc(h['name']) if h else '&mdash;',
                esc(h['elapsed']) if h else '&mdash;'))

    # ---- owner tree ----
    tree_rows = []
    for r in tree['rows']:
        cells = []
        for dim in dims:
            c = r['cells'][dim]
            cells.append({
                'v': c['verdict'], 'g': VERDICT_GLYPH.get(c['verdict'], '?'),
                'color': VERDICT_COLOR.get(c['verdict'], '#546e7a'),
                'note': (c.get('note') or '').replace('"', "'"),
            })
        tree_rows.append({'id': r['id'], 'i': r['intent'], 'cells': cells})
    body_rows = []
    for tr in tree_rows:
        tds = ''.join(
            '<td class="v" style="background:%s" title="%s">%s</td>' % (
                c['color'], esc(c['note'][:400]), c['g'])
            for c in tr['cells'])
        body_rows.append(
            '<tr><td class="rid">%s</td><td class="rint" title="%s">%s</td>%s</tr>' % (
                esc(tr['id']), esc(tr['i']), esc(tr['i']), tds))

    # ---- obligations ----
    ob = []
    for o in obligations:
        t = parse_triples(o.get('effort_low_likely_high', ''))
        pert_txt = 'NOT_ESTIMABLE'
        if t:
            mean, sd = pert(*t)
            pert_txt = '&micro;=%s &sigma;=%s' % (fmt_num(mean), fmt_num(sd))
        ob.append(
            '<tr><td class="rid">%s</td><td class="rint">%s</td>'
            '<td class="pert">%s</td><td class="own">%s</td>'
            '<td class="orc">%s<br><span class="neg">NEG: %s</span></td></tr>' % (
                esc(o['id']), esc(o.get('title', '')), pert_txt,
                esc(o.get('owner', '')),
                esc(o['closure_oracle']['positive']),
                esc(o['closure_oracle']['negative'])))

    # ---- summary counters ----
    summary = []
    for dim in dims:
        c = tree.get('verdict_counts', {}).get(dim, {})
        summary.append('<div class="kpi"><div class="kl">%s</div>%s</div>' % (
            esc(dim),
            ''.join('<span class="chip" style="background:%s">%s %d</span>' % (
                VERDICT_COLOR.get(k, '#546e7a'), k, v)
                for k, v in sorted(c.items(), key=lambda kv: -kv[1]))))

    a1a2 = []
    for r in tree['rows']:
        if r['id'] not in ('A1', 'A2'):
            continue
        parts = ['%s=%s' % (d, c['verdict']) for d, c in r['cells'].items()]
        n_pass = sum(1 for c in r['cells'].values() if c['verdict'] == 'PASS')
        a1a2.append('<b>%s</b> %d/%d PASS (%s).' % (
            esc(r['id']), n_pass, len(r['cells']), esc(', '.join(parts))))
    a1a2_txt = 'Authority gates today: ' + ' '.join(a1a2) if a1a2 else ''

    timeline = ev.build_timeline()
    runs = ev.trial_runs()
    grants = ev.authorization_chain()
    matrix = ev.herdr_matrix()
    now = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')

    # Operator prompts, read from the session record. The record rotates on a
    # server reload without linking the old file as a parent, so the source
    # files are named explicitly. WHALE is this lane's coordinator record and
    # is taken whole; BIRD carries later prompts but also other lanes', so it
    # is keyword-filtered and every adopted row is tagged FILTERED.
    prompt_ids = (os.environ.get('WALKTHROUGH_PROMPT_SESSION') or
                  'session_whale_1792443461926_63c75cba1e079de3,'
                  'session_bird_1792275704969_4171e6d41f816287')
    lane_terms = ['walkthrough', 'html', 'prompt timeline', 'qualification',
                  '3x2', 'design inspira', 'pane', 'dag', 'wbs']
    prompts, prompt_meta = _pt.operator_prompts(
        explicit=prompt_ids.split(','),
        full_sessions=['session_whale_1792443461926_63c75cba1e079de3'],
        filter_keywords=lane_terms)
    prompt_html = _sections.render_prompt_timeline(prompts, prompt_meta)

    out = HTML_TEMPLATE
    for token, value in (
            ('__CSS__', PAGE_CSS),
            ('__NOW__', now),
            ('__PROMPTS__', prompt_html),
            ('__SPACE_ID__', esc(SPACE_ID)),
            ('__ATTRIBUTED_PANE__', esc(ATTRIBUTED_PANE)),
            ('__MY_PANE__', esc(my_pane or '(not reported by herdr)')),
            ('__TL_COUNT__', str(len(timeline))),
            ('__TIMELINE__', render_timeline(timeline)),
            ('__RUN_ROWS__', render_runs(runs)),
            ('__GRANT_ROWS__', render_grants(grants)),
            ('__MATRIX__', render_matrix(matrix, my_pane)),
            ('__GRAPH__', render_graph()),
            ('__STAGE_ROWS__', ''.join(stage_rows)),
            ('__SUMMARY__', ''.join(summary)),
            ('__DIMS__', ''.join('<th>%s</th>' % esc(d) for d in dims)),
            ('__TREE_ROWS__', ''.join(body_rows)),
            ('__HORIZON_ROWS__', ''.join(hz_rows)),
            ('__OBL_ROWS__', ''.join(ob)),
            ('__WBS_ROWS__', render_wbs_rows()),
            ('__PERT_ROWS__', render_pert_rows()),
            ('__WBS_COUNT__', str(len(_wbs.parse_wbs(_wbs.read_plan())))),
            # Node and epic counts are derived from the plan for the same
            # reason the row count is: a typed number is a claim the plan can
            # contradict, and it already did (25 / 34 / 8 were hardcoded in
            # the template and would have gone stale on any plan edit).
            ('__WBS_NODE_COUNT__', str(len(_wbs.wbs_nodes()[0]))),
            ('__WBS_EPIC_COUNT__', str(sum(
                1 for w in _wbs.parse_wbs(_wbs.read_plan())
                if str(w['id']).endswith('.0')))),
            ('__A1A2__', a1a2_txt),
            ('__TOTAL_CELLS__', str(sum(len(r['cells']) for r in tree['rows']))),
            ('__OBS__', str(len(obligations))),
            ('__ROWS__', str(len(tree_rows)))):
        out = out.replace(token, value)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(out)
    print('wrote %s (%d bytes)' % (OUT, len(out)))
    print('  timeline entries: %d' % len(timeline))
    print('  trial runs: %d' % len(runs))
    print('  grants: %d' % len(grants))
    print('  panes: %d' % len(matrix.get('panes', [])))
    print('  this pane: %s' % (my_pane or '(herdr did not report one)'))


if __name__ == '__main__':
    build()
    sys.exit(0)

