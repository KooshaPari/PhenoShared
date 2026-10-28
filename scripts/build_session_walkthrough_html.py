#!/usr/bin/env python3
"""Build the browser-qualification session walkthrough HTML.

Self-contained, single file, no external assets. Reads the canonical audit
records so the numbers cannot drift from the dossier:
  reports/state-forward-v1/verdict-tree.json        (25 rows x 4 dimensions)
  reports/state-forward-v1/unfinished-obligations.json (36 obligations)
  reports/state-forward-v1/dossier.json             (7 DAG horizons + PERT)

The horizon PERT estimates are read from the dossier's own horizon table, so
the HTML carries the canonical three-point estimates rather than a
hand-copied restatement of them.

The herdr pane matrix is read from `herdr api snapshot` so the grid, the
labels and the red highlight reflect the live workspace at build time.
"""
import json
import pathlib
import subprocess
import sys
from datetime import datetime, timezone

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from build_dag_graph_html import render as render_graph

REPO = pathlib.Path('/Users/kooshapari/CodeProjects/Phenotype/repos/phenoreg-browser-audit')
OUT = pathlib.Path('/Users/kooshapari/Exports/browser-qualification-walkthrough.html')

PANE_LABEL = 'Browser Auto'
SPACE_LABEL = 'chats'
SPACE_ID = 'wA'
MY_PANE = 'wA:p8'

VERDICT_COLOR = {
    'PASS': '#2e7d32', 'FAIL': '#c62828', 'NOT_RUN': '#8e24aa',
    'UNKNOWN': '#546e7a', 'STALE': '#f57c00', 'BLOCKED': '#e65100',
    'NOT_APPLICABLE': '#78909c', '?': '#546e7a',
}
VERDICT_GLYPH = {
    'PASS': '#', 'FAIL': 'F', 'NOT_RUN': '-', 'UNKNOWN': '?',
    'STALE': 'S', 'BLOCKED': 'B', 'NOT_APPLICABLE': 'N', '?': '?',
}
STATE_COLOR = {
    'DONE': '#2e7d32', 'GATED': '#e65100', 'ACTIVE': '#1565c0',
    'BLOCKED': '#c62828', 'PENDING': '#546e7a',
    # No horizon state is derivable from the dossier; UNKNOWN renders grey
    # so a reader never mistakes an absent measurement for a green result.
    'UNKNOWN': '#546e7a',
}


def horizon_evidence(dossier):
    """Map horizon label -> (estimate_class, effort units) from the dossier.

    `forecast_components` is the only place the dossier records the class of
    these numbers and the unit their triple is denominated in. Reading both
    from there keeps the page from silently mixing hours with workdays.
    """
    out = {}
    for fc in dossier.get('forecast_components', []) or []:
        name = str(fc.get('horizon') or '').strip()
        if not name:
            continue
        eff = str(fc.get('aggregate_agent_effort_low_likely_high') or '')
        unit = 'UNSTATED'
        low = eff.lower()
        if 'engineer-hour' in low:
            unit = 'engineer-hours'
        elif 'engineer-week' in low:
            unit = 'engineer-weeks'
        elif low.startswith('not_estimable'):
            unit = 'NOT_ESTIMABLE'
        out[name] = {
            'eclass': str(fc.get('estimate_class') or 'NOT_RECORDED'),
            'units': unit,
        }
    return out


def read_json(rel):
    return json.loads((REPO / rel).read_text())


def parse_horizons(dossier):
    """Pull the 7 forward-DAG horizons and their three-point estimates."""
    out = []
    for section in dossier['sections']:
        for table in section.get('tables', []):
            for row in table.get('rows', []):
                if not (isinstance(row, list) and row):
                    continue
                head = str(row[0])
                for tag in ('30min:', '1hour:', '4hours:', '24hours:', 'CVP:',
                            'MVP:', 'Maturefullintent:'):
                    if head.startswith(tag):
                        label = head.split(':', 1)[0]
                        name = head.split(':', 1)[1].strip()
                        eng = str(row[1]) if len(row) > 1 else ''
                        par = str(row[2]) if len(row) > 2 else ''
                        risk = str(row[3]) if len(row) > 3 else ''
                        out.append({
                            'key': tag, 'label': label, 'name': name,
                            'eng': eng, 'par': par, 'risk': risk,
                        })
    seen, uniq = set(), []
    for h in out:
        if h['key'] in seen:
            continue
        seen.add(h['key'])
        uniq.append(h)
    return uniq


def parse_triples(text):
    """Pull a leading 'a/b/c' three-point estimate out of a cell."""
    import re
    m = re.match(r'\s*([\d.]+)\s*/\s*([\d.]+)\s*/\s*([\d.]+)', text)
    if not m:
        return None
    try:
        return [float(x) for x in m.groups()]
    except ValueError:
        return None


def pert(low, likely, high):
    """PERT expected time and standard deviation for a 3-point estimate."""
    mean = (low + 4 * likely + high) / 6.0
    var = ((high - low) / 6.0) ** 2
    return mean, var ** 0.5


def herdr_matrix():
    """Read the live workspace grid so the matrix is not hand-drawn.

    Two sources are merged. `herdr api snapshot` carries the pane GEOMETRY
    (rect) but not the labels; `herdr pane list` carries the labels,
    terminal titles and agent status but no rect. The snapshot is
    authoritative for position, the pane list for identity.
    """
    labels = {}
    try:
        raw = subprocess.run(['herdr', 'pane', 'list'], capture_output=True,
                             text=True, timeout=60).stdout
        for p in json.loads(raw)['result']['panes']:
            if p.get('workspace_id') == SPACE_ID:
                labels[p['pane_id']] = p
    except Exception as exc:
        labels = {'__error__': str(exc)}

    try:
        raw = subprocess.run(['herdr', 'api', 'snapshot'], capture_output=True,
                             text=True, timeout=60).stdout
        snap = json.loads(raw)['result']['snapshot']
    except Exception as exc:
        return {'error': str(exc), 'cells': [], 'rows': 0, 'cols': 0}

    layout = None
    for L in snap.get('layouts', []):
        if any(p.get('pane_id', '').startswith(SPACE_ID + ':') for p in L.get('panes', [])):
            layout = L
            break
    if layout is None:
        return {'error': 'layout not found', 'cells': [], 'rows': 0, 'cols': 0}

    area = layout['area']
    # Derive a grid from the distinct pane edges.
    xs = sorted({p['rect']['x'] for p in layout['panes']} |
                {p['rect']['x'] + p['rect']['width'] for p in layout['panes']})
    ys = sorted({p['rect']['y'] for p in layout['panes']} |
                {p['rect']['y'] + p['rect']['height'] for p in layout['panes']})
    cells = []
    for p in layout['panes']:
        r = p['rect']
        col = xs.index(r['x'])
        row = ys.index(r['y'])
        meta = labels.get(p.get('pane_id'), {})
        cells.append({
            'pane': p.get('pane_id'), 'row': row, 'col': col,
            'label': meta.get('label') or '(unlabeled)',
            'title': (meta.get('terminal_title') or '').strip(),
            'status': meta.get('agent_status') or 'unknown',
            'agent': meta.get('agent') or '-',
            'mine': p.get('pane_id') == MY_PANE,
        })
    return {
        'cells': cells,
        'rows': len(ys) - 1,
        'cols': len(xs) - 1,
        'area': area,
        'xs': xs, 'ys': ys,
    }


def esc(s):
    return (str(s).replace('&', '&amp;').replace('<', '&lt;')
            .replace('>', '&gt;').replace('"', '&quot;'))


def build():
    tree = read_json('reports/state-forward-v1/verdict-tree.json')
    dossier = read_json('reports/state-forward-v1/dossier.json')
    obs_doc = read_json('reports/state-forward-v1/unfinished-obligations.json')
    obligations = obs_doc if isinstance(obs_doc, list) else obs_doc.get('unfinished_obligations', [])
    horizons = parse_horizons(dossier)
    hev = horizon_evidence(dossier)
    for h in horizons:
        meta = hev.get(h['label']) or {}
        h['eclass'] = meta.get('eclass') or 'NOT_RECORDED'
        h['units'] = meta.get('units') or 'UNSTATED'
    matrix = herdr_matrix()
    graph_html = render_graph()

    counts = tree.get('verdict_counts', {})
    total_cells = sum(len(r['cells']) for r in tree['rows'])

    # ---- horizon cards with PERT ----
    horizon_rows = []
    for h in horizons:
        t = parse_triples(h['eng'])
        if t:
            mean, sd = pert(*t)
            pert_txt = ('PERT &micro;=%s  &sigma;=%s  (from %s/%s/%s)' % (
                ('%.2f' % mean).rstrip('0').rstrip('.'),
                ('%.2f' % sd).rstrip('0').rstrip('.'),
                h['eng'].split(';')[0].split('/')[0].strip(),
                h['eng'].split(';')[0].split('/')[1].strip(),
                h['eng'].split(';')[0].split('/')[2].strip()))
        else:
            mean, sd, pert_txt = None, None, 'NOT_ESTIMABLE'
        # The dossier carries NO per-horizon state or gate field. Only
        # `estimate_class` exists, and it is the same string for every
        # horizon. So no DONE / ACTIVE / GATED verdict can be derived from
        # evidence here; asserting one would be fabrication. Emit the
        # forecast's own class string and leave qualification UNKNOWN.
        state = 'UNKNOWN'
        horizon_rows.append({
            'h': h, 'mean': mean, 'sd': sd, 'pert': pert_txt, 'state': state,
            'eclass': h.get('eclass') or 'NOT_RECORDED',
            'units': h.get('units') or 'UNSTATED',
        })

    # ---- tree matrix ----
    dims = tree['dimensions']
    tree_rows = []
    for r in tree['rows']:
        cells = []
        for dim in dims:
            c = r['cells'][dim]
            cells.append({
                'v': c['verdict'],
                'g': VERDICT_GLYPH.get(c['verdict'], '?'),
                'color': VERDICT_COLOR.get(c['verdict'], '#546e7a'),
                'note': (c.get('note') or '').replace('"', "'"),
                'src': (c.get('source') or ''),
            })
        tree_rows.append({'id': r['id'], 'i': r['intent'], 'cells': cells})

    # ---- obligations ----
    obl = []
    for o in obligations:
        t = parse_triples(o.get('effort_low_likely_high', ''))
        pert_txt = 'NOT_ESTIMABLE'
        if t:
            mean, sd = pert(*t)
            pert_txt = '&micro;=%s &sigma;=%s' % (
                ('%.2f' % mean).rstrip('0').rstrip('.'),
                ('%.2f' % sd).rstrip('0').rstrip('.'))
        obl.append({
            'id': o['id'], 't': o.get('title', ''),
            'e': o.get('effort_low_likely_high', ''), 'o': o.get('owner', ''),
            'p': o['closure_oracle']['positive'],
            'n': o['closure_oracle']['negative'],
            'pert': pert_txt,
        })

    now = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')

    # ---- matrix cells ----
    mrows = []
    for row in range(matrix.get('rows', 0)):
        line = []
        for col in range(matrix.get('cols', 0)):
            c = next((x for x in matrix['cells']
                      if x['row'] == row and x['col'] == col), None)
            if c is None:
                line.append('<div class="cell empty"></div>')
            else:
                cls = 'cell mine' if c['mine'] else 'cell'
                badge = {'working': 'WORK', 'idle': 'IDLE', 'done': 'DONE',
                         'unknown': '—'}.get(c['status'], c['status'].upper())
                line.append(
                    '<div class="%s"><div class="cl">%s</div>'
                    '<div class="ct">%s</div><div class="cb">%s</div></div>' % (
                        cls, esc(c['label']), esc(c['title'][:70]), badge))
        mrows.append('<div class="mrow">%s</div>' % ''.join(line))

    matrix_html = (
        '<div class="matrix-wrap">'
        '<div class="matrix-title">Local-%s &nbsp;&middot;&nbsp; %d&times;%d grid '
        '&nbsp;&middot;&nbsp; <span class="mine-key">%s</span> is me</div>'
        '%s</div>' % (
            esc(SPACE_LABEL), matrix.get('rows', 0), matrix.get('cols', 0),
            esc(PANE_LABEL), ''.join(mrows)))

    # ---- summary counters ----
    summary = []
    for dim in dims:
        c = counts.get(dim, {})
        summary.append('<div class="kpi"><div class="kl">%s</div>%s</div>' % (
            esc(dim),
            ''.join('<span class="chip" style="background:%s">%s %d</span>' % (
                VERDICT_COLOR.get(k, '#546e7a'), k, v)
                for k, v in sorted(c.items(), key=lambda kv: -kv[1]))))

    body_rows = []
    for tr in tree_rows:
        tds = ''.join(
            '<td class="v" style="background:%s" title="%s">%s</td>' % (
                c['color'], esc(c['note'][:400]), c['g'])
            for c in tr['cells'])
        body_rows.append(
            '<tr><td class="rid">%s</td><td class="rint" title="%s">%s</td>%s</tr>' % (
                esc(tr['id']), esc(tr['i']), esc(tr['i']), tds))

    hz = []
    for row in horizon_rows:
        h = row['h']
        hz.append(
            '<tr class="hz"><td><span class="st" style="background:%s">%s</span></td>'
            '<td class="hname">%s<br><span class="hsub">%s</span></td>'
            '<td class="hm">%s</td><td class="hm">%s</td><td class="hm">%s</td>'
            '<td class="pert">%s<br><span class="hsub">units: %s &middot; '
            'class: %s</span></td></tr>' % (
                STATE_COLOR[row['state']], row['state'], esc(h['label']),
                esc(h['name']), esc(h['eng']), esc(h['par']), esc(h['risk']),
                row['pert'], esc(row['units']), esc(row['eclass'])))

    ob = []
    for o in obl:
        ob.append(
            '<tr><td class="rid">%s</td><td class="rint">%s</td>'
            '<td class="pert">%s</td><td class="own">%s</td>'
            '<td class="orc">%s<br><span class="neg">NEG: %s</span></td></tr>' % (
                esc(o['id']), esc(o['t']), o['pert'], esc(o['o']),
                esc(o['p']), esc(o['n'])))

    # The template contains literal JS braces (from the embedded graph), so
    # str.format cannot be used. Plain token replacement is used instead.
    # The A1/A2 sentence is derived, never asserted: an earlier hand-written
    # version claimed both gates were PASS on all four dimensions, which
    # stopped being true once two unsupported cells were corrected.
    a1a2 = []
    for r in tree['rows']:
        if r['id'] not in ('A1', 'A2'):
            continue
        parts = ['%s=%s' % (d, c['verdict']) for d, c in r['cells'].items()]
        n_pass = sum(1 for c in r['cells'].values() if c['verdict'] == 'PASS')
        a1a2.append('<b>%s</b> %d/%d PASS (%s).' % (
            esc(r['id']), n_pass, len(r['cells']), esc(', '.join(parts))))
    a1a2_txt = 'Authority gates today: ' + ' '.join(a1a2) if a1a2 else ''

    out = HTML_TEMPLATE
    for token, value in (('__NOW__', now),
                         ('__A1A2__', a1a2_txt),
                         ('__SPACE__', esc(SPACE_LABEL)),
                         ('__PANE__', esc(PANE_LABEL)),
                         ('__MATRIX__', matrix_html),
                         ('__GRAPH__', graph_html),
                         ('__SUMMARY__', ''.join(summary)),
                         ('__DIMS__', ''.join('<th>%s</th>' % esc(d) for d in dims)),
                         ('__TREE_ROWS__', ''.join(body_rows)),
                         ('__HORIZON_ROWS__', ''.join(hz)),
                         ('__OBL_ROWS__', ''.join(ob)),
                         ('__TOTAL_CELLS__', str(total_cells)),
                         ('__OBS__', str(len(obl))),
                         ('__ROWS__', str(len(tree_rows)))):
        out = out.replace(token, value)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(out)
    print('wrote %s (%d bytes)' % (OUT, len(out)))


HTML_TEMPLATE = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Browser / Computer-Use qualification &mdash; session walkthrough</title>
<style>
  :root {
    --bg:#0e1116; --panel:#161b22; --panel2:#1c2430; --line:#2b3440;
    --ink:#e6edf3; --dim:#8b949e; --accent:#58a6ff;
    --pass:#2e7d32; --fail:#c62828; --unk:#546e7a; --warn:#e65100;
  }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--bg); color:var(--ink);
    font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif; }
  header { padding:26px 32px 18px; border-bottom:1px solid var(--line);
    background:linear-gradient(180deg,#111823,#0e1116); }
  h1 { margin:0 0 6px; font-size:23px; letter-spacing:-.3px; }
  .sub { color:var(--dim); font-size:13px; }
  .sub b { color:var(--accent); }
  .wrap { padding:22px 32px 70px; max-width:1560px; }
  h2 { font-size:15px; text-transform:uppercase; letter-spacing:1.4px;
    color:var(--dim); margin:38px 0 12px; padding-bottom:7px;
    border-bottom:1px solid var(--line); }
  h2:first-of-type { margin-top:8px; }
  .card { background:var(--panel); border:1px solid var(--line);
    border-radius:9px; padding:16px 18px; }
  .kpis { display:flex; gap:12px; flex-wrap:wrap; margin-bottom:8px; }
  .kpi { background:var(--panel); border:1px solid var(--line);
    border-radius:9px; padding:12px 14px; min-width:250px; }
  .kl { font-size:11px; text-transform:uppercase; letter-spacing:1px;
    color:var(--dim); margin-bottom:8px; }
  .chip { display:inline-block; padding:2px 8px; border-radius:11px;
    font-size:11px; font-weight:600; color:#fff; margin:0 4px 4px 0; }
  table { width:100%; border-collapse:collapse; background:var(--panel);
    border:1px solid var(--line); border-radius:9px; overflow:hidden; }
  th { background:var(--panel2); color:var(--dim); font-size:11px;
    text-transform:uppercase; letter-spacing:.9px; text-align:left;
    padding:9px 11px; border-bottom:1px solid var(--line); }
  td { padding:7px 11px; border-bottom:1px solid #222a35; vertical-align:top;
    font-size:13px; }
  tr:last-child td { border-bottom:none; }
  tr:hover td { background:#1b222c; }
  .rid { font-family:ui-monospace,SFMono-Regular,Menlo,monospace;
    font-weight:700; color:var(--accent); width:56px; }
  .rint { color:var(--ink); }
  .v { width:78px; text-align:center; font-weight:700; color:#fff;
    font-family:ui-monospace,Menlo,monospace; }
  .st { display:inline-block; padding:2px 9px; border-radius:11px;
    font-size:11px; font-weight:700; color:#fff; }
  .hname { font-weight:600; }
  .hsub { color:var(--dim); font-weight:400; font-size:11.5px; }
  .hm { color:var(--dim); font-size:12px; max-width:290px; }
  .pert { font-family:ui-monospace,Menlo,monospace; color:#7ee787;
    font-size:12px; white-space:nowrap; }
  .own { color:#d2a8ff; font-size:12px; white-space:nowrap; }
  .orc { color:var(--dim); font-size:12px; max-width:560px; }
  .neg { color:#ff8a80; }
  .matrix-wrap { background:var(--panel); border:1px solid var(--line);
    border-radius:9px; padding:16px; }
  .matrix-title { font-size:12px; color:var(--dim); margin-bottom:11px;
    text-transform:uppercase; letter-spacing:1px; }
  .mine-key { color:#ff5252; font-weight:700; }
  .mrow { display:flex; gap:9px; margin-bottom:9px; }
  .cell { flex:1; min-height:82px; background:var(--panel2);
    border:1px solid var(--line); border-radius:7px; padding:9px 11px; }
  .cell.empty { background:transparent; border-style:dashed; opacity:.3; }
  .cell.mine { background:#3a1414; border:2px solid #ff5252;
    box-shadow:0 0 0 3px rgba(255,82,82,.18), 0 0 22px rgba(255,82,82,.22); }
  .cell.mine .cl { color:#ff8a80; }
  .cl { font-weight:700; font-size:13px; margin-bottom:5px; }
  .ct { color:var(--dim); font-size:11px; font-family:ui-monospace,Menlo,monospace;
    line-height:1.35; word-break:break-word; }
  .cb { display:inline-block; margin-top:6px; font-size:10px; font-weight:700;
    color:#8b949e; border:1px solid var(--line); border-radius:9px;
    padding:1px 7px; }
  .cell.mine .cb { color:#ff8a80; border-color:#7a2b2b; }
  .legend { display:flex; gap:16px; flex-wrap:wrap; margin-top:12px;
    font-size:12px; color:var(--dim); }
  .lg { display:inline-flex; align-items:center; gap:6px; }
  .sw { width:13px; height:13px; border-radius:3px; display:inline-block; }
  .note { color:var(--dim); font-size:12.5px; margin-top:11px;
    padding:11px 14px; background:#12161d; border-left:3px solid var(--warn);
    border-radius:0 6px 6px 0; }
  .note b { color:#ffb74d; }
  code { font-family:ui-monospace,Menlo,monospace; font-size:12px;
    background:#0b0e13; padding:1px 5px; border-radius:4px; color:#a5d6ff; }
  .foot { color:var(--dim); font-size:11.5px; margin-top:34px;
    padding-top:14px; border-top:1px solid var(--line); }
  /* ---- interactive node graph ---- */
  .graph-wrap { background:var(--panel); border:1px solid var(--line);
    border-radius:9px; padding:14px 16px 16px; }
  .graph-head { display:flex; align-items:center; gap:14px; flex-wrap:wrap;
    margin-bottom:8px; }
  .gtitle { font-size:12px; text-transform:uppercase; letter-spacing:1px;
    color:var(--dim); font-weight:700; }
  .ghint { font-size:11.5px; color:#6b7684; }
  .gtools { margin-left:auto; display:flex; align-items:center; gap:9px; }
  .gtools button { background:var(--panel2); color:var(--ink);
    border:1px solid var(--line); border-radius:6px; padding:4px 11px;
    font-size:11.5px; cursor:pointer; }
  .gtools button:hover { border-color:var(--accent); color:var(--accent); }
  .gsz { font-size:11.5px; color:var(--dim); display:flex;
    align-items:center; gap:6px; }
  .gsz input { width:110px; accent-color:#58a6ff; }
  .gedgelegend { display:flex; gap:18px; flex-wrap:wrap; align-items:center;
    padding:7px 12px 9px; border-bottom:1px solid var(--line);
    font-size:11px; color:var(--dim); }
  .gl-item { display:inline-flex; align-items:center; gap:7px; }
  .gl-item b { color:var(--ink); font-weight:600; }
  .gl-item i { font-style:normal; color:#e8b04b; }
  .gl-sw { width:34px; height:10px; flex:0 0 34px; }
  .limits { background:#2a1d10; border:1px solid #7a5c1e;
    border-left:4px solid #e8b04b; border-radius:7px; padding:14px 20px 6px; }
  .limits .lead { margin:0 0 10px; font-size:12.5px; color:#d8c9a8; }
  .limits ol { margin:0 0 12px; padding-left:22px; }
  .limits li { margin:0 0 9px; font-size:12.5px; color:var(--ink);
    line-height:1.55; }
  .limits li b { color:#f0c674; }
  .limits code { background:#1a1409; border:1px solid #4a3a18;
    padding:1px 4px; border-radius:3px; font-size:11px; color:#e8b04b; }
  #dag { display:block; background:#0b0e13; border:1px solid var(--line);
    border-radius:7px; }
  .gdetail { margin-top:11px; background:#0b0e13; border:1px solid var(--line);
    border-radius:7px; padding:11px 14px; min-height:64px; }
  .gdetail .ph { color:#6b7684; font-size:12px; }
  .dtitle { font-weight:700; font-size:13.5px; margin-bottom:5px; }
  .dstate { display:inline-block; padding:1px 9px; border-radius:10px;
    font-size:10px; font-weight:700; color:#fff; margin-bottom:7px; }
  .gdetail pre { margin:0; white-space:pre-wrap; word-break:break-word;
    font:12px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace;
    color:var(--dim); }
</style>
</head>
<body>
<header>
  <h1>Browser / Computer-Use qualification &mdash; session walkthrough</h1>
  <div class="sub">
    Herdr pane <b>__PANE__</b> &nbsp;&middot;&nbsp; Local-<b>__SPACE__</b> space
    &nbsp;&middot;&nbsp; audit <code>KooshaPari/phenoreg-browser-audit</code>
    &nbsp;&middot;&nbsp; main <code>b9bc797&rarr;8ecdd9b</code>
    &nbsp;&middot;&nbsp; generated __NOW__
  </div>
</header>

<div class="wrap">

  <h2 id="limits">Read this first &mdash; what this page does <i>not</i> establish</h2>
  <div class="limits">
    <p class="lead">Every number below is either read from a committed artifact
    or explicitly marked UNKNOWN. This block lists what the underlying work did
    <b>not</b> prove, because the honest part of a qualification record is the
    boundary of its claims.</p>
    <ol>
      <li><b>Single-use authority was not cleanly honoured.</b> The first approval
      was for <i>one</i> trial. Later dispatches were reissued against grants that
      had already been spent, and grant consumption was a non-atomic read/write
      rather than a reserve-then-consume. Whether every dispatch fell inside a
      valid grant is <b>UNCERTAIN</b>, not established. A consumed or expired
      task grant is not continuing runtime authority.</li>
      <li><b>Retained attach is not proven.</b> The attach preflight for each of
      the three repeats reported <code>launched=true</code>,
      <code>relaunched=true</code>, <code>reused=false</code>. Task actions later
      reported reuse with matching target ids. One log line does not exclude a
      second Chrome having launched elsewhere, so "exactly one browser across the
      run" remains <b>UNVERIFIED</b>. The original preflight artifacts are kept
      as-is rather than overwritten.</li>
      <li><b>Cleanup is only partly observed.</b> One worker's graceful-shutdown
      marker was false while controller cleanup was true; the units were
      afterwards observed inactive. That is a later observation, not a
      contiguous clean-shutdown trace.</li>
      <li><b>Three passes are not reliability.</b> 3/3 strict-verified repeats of
      one deterministic replay task on one public endpoint is a bounded result.
      It does not establish autonomous operation, general reliability, adapter
      qualification, or product acceptance.</li>
      <li><b>PERT here is planning judgment.</b> The dossier stamps every horizon
      <code>LOW_LIKELY_HIGH_PLANNING_JUDGMENT_NOT_P50_P90</code>. The
      &mu;/&sigma; shown are arithmetic on those judgments, not measured
      durations and not confidence bounds.</li>
      <li><b>No per-horizon verdict exists.</b> The dossier records no horizon
      state or gate field, so every horizon renders <code>UNKNOWN</code> rather
      than an invented DONE / ACTIVE / GATED.</li>
    </ol>
  </div>

  <h2>Where I am &mdash; herdr workspace matrix</h2>
  __MATRIX__
  <div class="legend">
    <span class="lg"><span class="sw" style="background:#3a1414;border:2px solid #ff5252"></span> me (__PANE__)</span>
    <span class="lg"><span class="sw" style="background:#1c2430;border:1px solid #2b3440"></span> other pane</span>
    <span class="lg"><span class="sw" style="background:transparent;border:1px dashed #2b3440"></span> empty cell</span>
  </div>

  <h2>Forward DAG &mdash; interactive node graph</h2>
  __GRAPH__
  <div class="note">
    <b>Drag any node</b> and its edges follow. <b>Click</b> a node for its
    evidence, oracles and citations. The spine is the 7-horizon forward DAG;
    the three columns are the authority gates, the bounded witnesses and the
    16 mature goals; the cluster on the right is the live herdr workspace,
    with <span class="mine-key">my pane in red</span>.
  </div>

  <h2>Verdict summary &mdash; __ROWS__ rows &times; 4 dimensions = __TOTAL_CELLS__ cells</h2>
  <div class="kpis">__SUMMARY__</div>
  <div class="legend">
    <span class="lg"><span class="sw" style="background:#2e7d32"></span> PASS</span>
    <span class="lg"><span class="sw" style="background:#c62828"></span> FAIL</span>
    <span class="lg"><span class="sw" style="background:#e65100"></span> BLOCKED</span>
    <span class="lg"><span class="sw" style="background:#546e7a"></span> UNKNOWN</span>
    <span class="lg"><span class="sw" style="background:#8e24aa"></span> NOT_RUN</span>
    <span class="lg"><span class="sw" style="background:#78909c"></span> NOT_APPLICABLE</span>
  </div>
  <div class="note">
    <b>Read the cells as counts, not percentages.</b> A cell is a verdict for
    one dimension of one goal, and every non-UNKNOWN cell cites a source
    file. Bounded witnesses never confer whole-product credit. __A1A2__
    The 16 mature goals remain UNKNOWN because each is a complete goal whose
    closure oracle needs more than a bounded witness.
  </div>

  <h2>Forward DAG &mdash; seven horizons, PERT three-point estimates</h2>
  <table>
    <thead><tr>
      <th style="width:88px">State</th><th style="width:330px">Horizon</th>
      <th>Engineering estimate / elapsed</th><th>Parallel work</th>
      <th>Risk &amp; blocking</th><th>PERT</th>
    </tr></thead>
    <tbody>__HORIZON_ROWS__</tbody>
  </table>
  <div class="note">
    <b>PERT</b> &mu; = (low + 4&middot;likely + high) / 6, &sigma; = (high&minus;low)/6.
    The three-point values are the dossier's own, not re-estimates.
    <b>Mature full intent is NOT_ESTIMABLE</b> and stays that way until
    owner, workflow/native/retrieval selection and an actual CVP exist to
    calibrate against; the 2&ndash;4 week floors on the broker, viewer and
    artifact lanes overlap and cannot be summed.
  </div>

  <h2>Owner tree &mdash; every goal, every dimension</h2>
  <table>
    <thead><tr><th style="width:56px">ID</th><th>Goal</th>__DIMS__</tr></thead>
    <tbody>__TREE_ROWS__</tbody>
  </table>
  <div class="note">
    Hover any cell for its note and citation. Glyphs:
    <code>#</code> PASS &middot; <code>F</code> FAIL &middot;
    <code>?</code> UNKNOWN &middot; <code>B</code> BLOCKED &middot;
    <code>-</code> NOT_RUN &middot; <code>N</code> NOT_APPLICABLE.
  </div>

  <h2>Work breakdown &mdash; __OBS__ open obligations</h2>
  <table>
    <thead><tr>
      <th style="width:56px">ID</th><th style="width:270px">Obligation</th>
      <th style="width:130px">PERT</th><th style="width:140px">Owner</th>
      <th>Closure oracle (positive / negative)</th>
    </tr></thead>
    <tbody>__OBL_ROWS__</tbody>
  </table>

  <div class="foot">
    Generated from the canonical audit records in
    <code>reports/state-forward-v1/</code>. The herdr matrix is read live
    from <code>herdr api snapshot</code> at build time. This file is
    regenerated as the session advances.
  </div>
</div>
</body>
</html>
"""


if __name__ == '__main__':
    build()
    sys.exit(0)
