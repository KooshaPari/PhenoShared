#!/usr/bin/env python3
"""Interactive o-o style node graph for the browser-qualification walkthrough.

Emits a self-contained SVG + tiny inline JS. Nodes are draggable, edges
follow them, clicking a node opens its detail panel. No external libraries.

The graph has three layers:
  * the 7 forward-DAG horizons as a left-to-right spine
  * the 25 owner-tree rows grouped by kind (D witnesses, A authority, W goals)
  * the live herdr pane matrix as a side cluster

Everything is derived from the canonical audit records, so the graph cannot
drift from the dossier.
"""
import json
import pathlib
import subprocess
import sys
from datetime import datetime, timezone

REPO = pathlib.Path('/Users/kooshapari/CodeProjects/Phenotype/repos/phenoreg-browser-audit')
SPACE_ID = 'wA'
MY_PANE = 'wA:p8'

VERDICT_COLOR = {
    'PASS': '#2e7d32', 'FAIL': '#c62828', 'NOT_RUN': '#8e24aa',
    'UNKNOWN': '#546e7a', 'STALE': '#f57c00', 'BLOCKED': '#e65100',
    'NOT_APPLICABLE': '#78909c', '?': '#546e7a',
}
STATE_COLOR = {
    'DONE': '#2e7d32', 'GATED': '#e65100', 'ACTIVE': '#1565c0',
    'BLOCKED': '#c62828', 'PENDING': '#546e7a',
    # Grey, deliberately: an absent measurement must never read as green.
    'UNKNOWN': '#546e7a',
}

HORIZON_ORDER = ['30min:', '1hour:', '4hours:', '24hours:', 'CVP:', 'MVP:',
                  'Maturefullintent:']
HORIZON_STATE = {
    # The dossier records NO per-horizon state or gate field: only
    # `estimate_class`, which is identical for all seven horizons. Any
    # DONE / ACTIVE / GATED colour here would be an authored opinion wearing
    # an evidence badge, so every horizon renders UNKNOWN until a gate record
    # actually exists. Do not reintroduce per-horizon verdicts without a
    # cited field to read them from.
    '30min:': 'UNKNOWN', '1hour:': 'UNKNOWN', '4hours:': 'UNKNOWN',
    '24hours:': 'UNKNOWN', 'CVP:': 'UNKNOWN', 'MVP:': 'UNKNOWN',
    'Maturefullintent:': 'UNKNOWN',
}


def read_json(rel):
    return json.loads((REPO / rel).read_text())


def esc(s):
    return (str(s).replace('&', '&amp;').replace('<', '&lt;')
            .replace('>', '&gt;').replace('"', '&quot;'))


def parse_horizons(dossier):
    out = []
    for section in dossier['sections']:
        for table in section.get('tables', []):
            for row in table.get('rows', []):
                if not (isinstance(row, list) and row):
                    continue
                head = str(row[0])
                for tag in HORIZON_ORDER:
                    if head.startswith(tag) and tag not in [o['key'] for o in out]:
                        out.append({
                            'key': tag,
                            'label': head.split(':', 1)[0],
                            'name': head.split(':', 1)[1].strip(),
                            'eng': str(row[1]) if len(row) > 1 else '',
                            'par': str(row[2]) if len(row) > 2 else '',
                            'risk': str(row[3]) if len(row) > 3 else '',
                        })
    return out


def herdr_cells():
    labels = {}
    try:
        raw = subprocess.run(['herdr', 'pane', 'list'], capture_output=True,
                             text=True, timeout=60).stdout
        for p in json.loads(raw)['result']['panes']:
            if p.get('workspace_id') == SPACE_ID:
                labels[p['pane_id']] = p
    except Exception:
        pass
    try:
        raw = subprocess.run(['herdr', 'api', 'snapshot'], capture_output=True,
                             text=True, timeout=60).stdout
        snap = json.loads(raw)['result']['snapshot']
    except Exception:
        return []
    layout = None
    for L in snap.get('layouts', []):
        if any(p.get('pane_id', '').startswith(SPACE_ID + ':') for p in L.get('panes', [])):
            layout = L
            break
    if layout is None:
        return []
    xs = sorted({p['rect']['x'] for p in layout['panes']} |
                {p['rect']['x'] + p['rect']['width'] for p in layout['panes']})
    ys = sorted({p['rect']['y'] for p in layout['panes']} |
                {p['rect']['y'] + p['rect']['height'] for p in layout['panes']})
    cells = []
    for p in layout['panes']:
        r = p['rect']
        meta = labels.get(p.get('pane_id'), {})
        cells.append({
            'pane': p.get('pane_id'),
            'row': ys.index(r['y']), 'col': xs.index(r['x']),
            'label': meta.get('label') or '(unlabeled)',
            'title': (meta.get('terminal_title') or '').strip(),
            'status': meta.get('agent_status') or 'unknown',
            'mine': p.get('pane_id') == MY_PANE,
        })
    return cells


def build_graph():
    tree = read_json('reports/state-forward-v1/verdict-tree.json')
    dossier = read_json('reports/state-forward-v1/dossier.json')
    horizons = parse_horizons(dossier)
    dims = tree['dimensions']

    nodes, edges = [], []

    # ---- horizon spine (x from 60, step 190) ----
    hx = 70
    for i, tag in enumerate(HORIZON_ORDER):
        h = next((x for x in horizons if x['key'] == tag), None)
        if h is None:
            continue
        nid = 'H%d' % i
        st = HORIZON_STATE[tag]
        nodes.append({
            'id': nid, 'kind': 'horizon', 'x': hx, 'y': 90,
            'r': 34, 'label': h['label'], 'sub': h['name'][:38],
            'color': STATE_COLOR[st], 'state': st,
            'detail': 'ENGINEERING: %s\n\nPARALLEL: %s\n\nRISK/BLOCKING: %s' % (
                h['eng'], h['par'], h['risk']),
        })
        if i:
            edges.append({'from': 'H%d' % (i - 1), 'to': nid,
                           'kind': 'flow', 'label': ''})
        hx += 190

    # ---- owner tree rows (three columns by kind) ----
    groups = [('A', 'Authority gates', 470), ('D', 'Bounded witnesses', 700),
              ('W', 'Mature goals', 930)]
    for prefix, gname, gx in groups:
        rows = [r for r in tree['rows'] if r['id'].startswith(prefix)]
        if not rows:
            continue
        nodes.append({
            'id': 'G_' + prefix, 'kind': 'group', 'x': gx, 'y': 44,
            'r': 13, 'label': gname, 'sub': '', 'color': '#30363d',
            'state': '', 'detail': '%s: %d rows' % (gname, len(rows)),
        })
        for j, r in enumerate(rows):
            verdicts = [r['cells'][d]['verdict'] for d in dims]
            counts = {}
            for v in verdicts:
                counts[v] = counts.get(v, 0) + 1
            if counts.get('PASS', 0) == 4:
                colour, state = VERDICT_COLOR['PASS'], 'ALL PASS'
            elif counts.get('FAIL', 0):
                colour, state = VERDICT_COLOR['FAIL'], 'FAIL'
            elif counts.get('BLOCKED', 0):
                colour, state = VERDICT_COLOR['BLOCKED'], 'BLOCKED'
            elif counts.get('NOT_RUN', 0):
                colour, state = VERDICT_COLOR['NOT_RUN'], 'NOT RUN'
            else:
                colour, state = VERDICT_COLOR['UNKNOWN'], 'UNKNOWN'
            nid = 'N_' + r['id']
            nodes.append({
                'id': nid, 'kind': 'row', 'x': gx, 'y': 96 + j * 34,
                'r': 13, 'label': r['id'], 'sub': r['intent'][:34],
                'color': colour, 'state': state,
                'detail': '%s -- %s\n\n%s' % (
                    r['id'], r['intent'],
                    '\n'.join('  %-14s %-10s %s' % (
                        d, r['cells'][d]['verdict'],
                        (r['cells'][d].get('note') or '')[:230])
                        for d in dims)),
            })
            edges.append({'from': 'G_' + prefix, 'to': nid,
                           'kind': 'containment', 'label': ''})

    # ---- herdr pane cluster ----
    cells = herdr_cells()
    if cells:
        rows_n = max(c['row'] for c in cells) + 1
        cols_n = max(c['col'] for c in cells) + 1
        base_x = 1240
        base_y = 90
        gx = base_x + (cols_n - 1) * 62
        nodes.append({
            'id': 'G_pane', 'kind': 'group', 'x': gx, 'y': 44,
            'r': 13, 'label': 'Local-chats', 'sub': '', 'color': '#30363d',
            'state': '', 'detail': 'herdr workspace wA: %d panes' % len(cells),
        })
        for c in cells:
            nid = 'P_' + c['pane'].replace(':', '_')
            nodes.append({
                'id': nid, 'kind': 'pane', 'x': base_x + c['col'] * 62,
                'y': base_y + c['row'] * 46, 'r': 11,
                'label': c['label'][:20], 'sub': c['title'][:26],
                'color': '#ff5252' if c['mine'] else '#3fb950',
                'state': ('ME' if c['mine'] else c['status'].upper()),
                'detail': 'pane %s\nlabel: %s\nstatus: %s\nterminal: %s' % (
                    c['pane'], c['label'], c['status'], c['title']),
            })
            edges.append({'from': 'G_pane', 'to': nid,
                           'kind': 'containment', 'label': ''})

    # ---- association edges from the spine into owner groups ----
    # These are NOT dependencies. The dossier states which horizon an owner
    # row belongs to, not that the horizon must finish before the row starts.
    # They are drawn as dotted association links so nobody reads a schedule
    # constraint that no artifact asserts.
    for tag, gid in (('4hours:', 'G_W'), ('24hours:', 'G_W'),
                      ('CVP:', 'G_D')):
        idx = HORIZON_ORDER.index(tag)
        if any(n['id'] == gid for n in nodes):
            edges.append({'from': 'H%d' % idx, 'to': gid,
                           'kind': 'association', 'label': 'association'})

    # ---- the two authority gates feed the tree ----
    for h in ('1hour:', '4hours:'):
        idx = HORIZON_ORDER.index(h)
        for gid in ('G_A',):
            if any(n['id'] == gid for n in nodes):
                edges.append({'from': 'H%d' % idx, 'to': gid,
                               'kind': 'association', 'label': 'association'})

    return nodes, edges


def render():
    nodes, edges = build_graph()
    W, H = 1620, 900
    now = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')

    node_json = json.dumps(nodes, separators=(',', ':'))
    edge_json = json.dumps(edges, separators=(',', ':'))

    # The template contains literal JS braces, so str.format cannot be used.
    # Plain token replacement is used instead.
    out = GRAPH_HTML
    for token, value in (('__W__', str(W)), ('__H__', str(H)),
                         ('__NOW__', now),
                         ('__NODES_JSON__', node_json),
                         ('__EDGES_JSON__', edge_json)):
        out = out.replace(token, value)
    return out


GRAPH_HTML = r"""<div class="graph-wrap">
  <div class="graph-head">
    <span class="gtitle">Forward DAG &mdash; interactive node graph</span>
    <span class="ghint">drag nodes &middot; click for detail &middot; edges follow</span>
    <span class="gtools">
      <button id="gReset" type="button">reset layout</button>
      <button id="gFit" type="button">fit</button>
      <label class="gsz">zoom
        <input id="gZoom" type="range" min="40" max="160" value="80">
      </label>
    </span>
  </div>
  <div class="gedgelegend">
    <span class="gl-item"><svg class="gl-sw" viewBox="0 0 34 10"><line x1="1" y1="5"
      x2="33" y2="5" stroke="#6b7280" stroke-width="1.8"/></svg>
      <b>flow</b> &mdash; ordering the dossier spine asserts</span>
    <span class="gl-item"><svg class="gl-sw" viewBox="0 0 34 10"><line x1="1" y1="5"
      x2="33" y2="5" stroke="#7a5c1e" stroke-width="1.6"
      stroke-dasharray="1 4"/></svg>
      <b>association</b> &mdash; horizon/owner grouping only, <i>not</i> a dependency</span>
    <span class="gl-item"><svg class="gl-sw" viewBox="0 0 34 10"><line x1="1" y1="5"
      x2="33" y2="5" stroke="#2b3440" stroke-width="1"
      stroke-dasharray="3 3"/></svg>
      <b>containment</b> &mdash; group membership, <i>not</i> a dependency</span>
  </div>
  <svg id="dag" viewBox="0 0 __W__ __H__" width="100%" height="640"
       preserveAspectRatio="xMidYMin meet">
    <defs>
      <marker id="ar" viewBox="0 0 10 10" refX="9" refY="5"
              markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M 0 0 L 10 5 L 0 10 z" fill="#4b5563"/>
      </marker>
      <marker id="arh" viewBox="0 0 10 10" refX="9" refY="5"
              markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M 0 0 L 10 5 L 0 10 z" fill="#6b7280"/>
      </marker>
    </defs>
    <g id="viewport">
      <g id="edges"></g>
      <g id="nodes"></g>
    </g>
  </svg>
  <div id="detail" class="gdetail"><span class="ph">Click any node for its detail.</span></div>
</div>

<script>
(function () {
  var NODES = __NODES_JSON__;
  var EDGES = __EDGES_JSON__;
  // Home coordinates, captured before any drag can mutate n.x / n.y.
  // "reset layout" restores these instead of reloading the page.
  var NODE_HOME = {};
  NODES.forEach(function (n) { NODE_HOME[n.id] = { x: n.x, y: n.y }; });
  var HOME_ZOOM = 80;
  var svg = document.getElementById('dag');
  var gE = document.getElementById('edges');
  var gN = document.getElementById('nodes');
  var gV = document.getElementById('viewport');
  var det = document.getElementById('detail');
  var zoom = document.getElementById('gZoom');

  var NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  // index nodes by id
  var byId = {};
  NODES.forEach(function (n) { byId[n.id] = n; });

  var edgeEls = [], nodeEls = {}, gEls = {};

  EDGES.forEach(function (e) {
    var a = byId[e.from], b = byId[e.to];
    if (!a || !b) return;
    var path = el('path', {
      fill: 'none',
      // flow        = a real ordering asserted by the dossier spine
      // association = grouping only, NOT a schedule constraint
      // containment = parent/child membership, NOT a dependency
      stroke: e.kind === 'flow' ? '#6b7280'
            : (e.kind === 'association' ? '#7a5c1e' : '#2b3440'),
      'stroke-width': e.kind === 'flow' ? 1.8 : 1,
      'stroke-dasharray': e.kind === 'flow' ? ''
            : (e.kind === 'association' ? '1 4' : '3 3'),
      'marker-end': e.kind === 'flow' ? 'url(#ar)' : ''
    });
    gE.appendChild(path);
    edgeEls.push({ p: path, a: a, b: b });
  });

  NODES.forEach(function (n) {
    var g = el('g', { class: 'gnode', style: 'cursor:grab' });
    var circle = el('circle', {
      r: n.r, fill: n.color, stroke: '#0e1116', 'stroke-width': 2
    });
    g.appendChild(circle);
    if (n.kind === 'horizon' || n.kind === 'group') {
      circle.setAttribute('stroke', '#e6edf3');
      circle.setAttribute('stroke-width', n.kind === 'group' ? 1.5 : 2.5);
    }
    if (n.mine) { circle.setAttribute('stroke', '#ff8a80'); circle.setAttribute('stroke-width', 3); }
    var t1 = el('text', {
      x: 0, y: n.kind === 'horizon' ? 5 : 4, 'text-anchor': 'middle',
      fill: '#fff', 'font-size': n.kind === 'horizon' ? 13 : 11,
      'font-weight': 700, 'pointer-events': 'none'
    });
    t1.textContent = n.label;
    g.appendChild(t1);
    if (n.sub) {
      var t2 = el('text', {
        x: 0, y: n.kind === 'horizon' ? 19 : 25, 'text-anchor': 'middle',
        fill: '#8b949e', 'font-size': n.kind === 'horizon' ? 9.5 : 8.5,
        'pointer-events': 'none'
      });
      t2.textContent = n.sub;
      g.appendChild(t2);
    }
    if (n.state) {
      var t3 = el('text', {
        x: n.r + 5, y: 4, fill: '#8b949e', 'font-size': 8.5,
        'pointer-events': 'none'
      });
      t3.textContent = n.state;
      g.appendChild(t3);
    }
    gN.appendChild(g);
    nodeEls[n.id] = g;
    gEls[n.id] = g;

    g.addEventListener('mousedown', function (ev) { startDrag(ev, n, g); });
    g.addEventListener('touchstart', function (ev) { startDrag(ev, n, g); }, { passive: false });
    g.addEventListener('click', function (ev) {
      ev.stopPropagation();
      showDetail(n);
    });
  });

  function showDetail(n) {
    var color = n.color;
    det.innerHTML = '';
    var h = document.createElement('div');
    h.className = 'dtitle';
    h.style.color = color;
    h.textContent = n.label + (n.sub ? '  --  ' + n.sub : '');
    det.appendChild(h);
    var st = document.createElement('span');
    st.className = 'dstate';
    st.style.background = color;
    st.textContent = n.state || n.kind.toUpperCase();
    det.appendChild(st);
    var pre = document.createElement('pre');
    pre.textContent = n.detail || '';
    det.appendChild(pre);
  }
  det.addEventListener('click', function () {
    det.innerHTML = '<span class="ph">Click any node for its detail.</span>';
  });

  function draw() {
    NODES.forEach(function (n) {
      var g = nodeEls[n.id];
      if (g) g.setAttribute('transform', 'translate(' + n.x + ',' + n.y + ')');
    });
    edgeEls.forEach(function (e) {
      var a = e.a, b = e.b;
      var dx = b.x - a.x, dy = b.y - a.y;
      var d = Math.hypot(dx, dy) || 1;
      var ux = dx / d, uy = dy / d;
      var x1 = a.x + ux * (a.r + 2), y1 = a.y + uy * (a.r + 2);
      var x2 = b.x - ux * (b.r + 8), y2 = b.y - uy * (b.r + 8);
      var mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      e.p.setAttribute('d', 'M ' + x1 + ' ' + y1 + ' Q ' + mx + ' ' + my + ' ' + x2 + ' ' + y2);
    });
  }
  draw();

  function startDrag(ev, n, g) {
    ev.preventDefault();
    var svgRect = svg.getBoundingClientRect();
    var vb = svg.viewBox.baseVal;
    var scale = vb.width / svgRect.width;
    var ox = ev.clientX !== undefined ? ev.clientX : ev.touches[0].clientX;
    var oy = ev.clientY !== undefined ? ev.clientY : ev.touches[0].clientY;
    var sx = (ox - svgRect.left) * scale, sy = (oy - svgRect.top) * scale;
    var startX = n.x, startY = n.y;
    g.style.cursor = 'grabbing';

    function move(e2) {
      var cx = e2.clientX !== undefined ? e2.clientX : e2.touches[0].clientX;
      var cy = e2.clientY !== undefined ? e2.clientY : e2.touches[0].clientY;
      n.x = startX + ((cx - svgRect.left) * scale - sx);
      n.y = startY + ((cy - svgRect.top) * scale - sy);
      draw();
    }
    function up() {
      g.style.cursor = 'grab';
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
      window.removeEventListener('touchmove', move);
      window.removeEventListener('touchend', up);
    }
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
    window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', up);
  }

  zoom.addEventListener('input', function () {
    var z = parseInt(zoom.value, 10) / 100;
    gV.setAttribute('transform', 'scale(' + z + ')');
  });
  document.getElementById('gReset').addEventListener('click', function () {
    NODES.forEach(function (n) {
      var h = NODE_HOME[n.id];
      if (h) { n.x = h.x; n.y = h.y; }
    });
    zoom.value = HOME_ZOOM;
    gV.setAttribute('transform', 'scale(' + (HOME_ZOOM / 100) + ')');
    draw();
  });
  document.getElementById('gFit').addEventListener('click', function () {
    zoom.value = HOME_ZOOM;
    gV.setAttribute('transform', 'scale(' + (HOME_ZOOM / 100) + ')');
  });
})();
</script>
"""


if __name__ == '__main__':
    out = render()
    print('graph html: %d bytes' % len(out))
    pathlib.Path('/Users/kooshapari/.jcode/scratch/graph.html').write_text(out)
