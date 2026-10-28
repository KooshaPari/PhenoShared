#!/usr/bin/env python3
"""Interactive node graph renderer for the browser-qualification walkthrough.

Emits a self-contained SVG + tiny inline JS. Nodes are draggable, edges
follow them, clicking a node opens its detail panel. No external libraries.

The node/edge content lives in dag_graph_model.py, which builds it from
committed artifacts. This module only renders.
"""
import json
import pathlib
from datetime import datetime, timezone

from dag_graph_model import build_graph

WIDTH, HEIGHT = 1700, 800


def render():
    nodes, edges, my_pane, panes = build_graph()
    now = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    out = GRAPH_HTML
    for token, value in (
            ('__W__', str(WIDTH)), ('__H__', str(HEIGHT)), ('__NOW__', now),
            ('__NODES_JSON__', json.dumps(nodes, separators=(',', ':'))),
            ('__EDGES_JSON__', json.dumps(edges, separators=(',', ':')))):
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
      <b>flow</b> &mdash; ordering the dossier's section-12 diagram asserts</span>
    <span class="gl-item"><svg class="gl-sw" viewBox="0 0 34 10"><line x1="1" y1="5"
      x2="33" y2="5" stroke="#7a5c1e" stroke-width="1.6"
      stroke-dasharray="1 4"/></svg>
      <b>derived</b> &mdash; the recorded R&rarr;work-package crosswalk, which the
      dossier marks <i>DERIVED_ASSESSMENT_MAPPING_NOT_ACCEPTED_DESIGN</i></span>
    <span class="gl-item"><svg class="gl-sw" viewBox="0 0 34 10"><line x1="1" y1="5"
      x2="33" y2="5" stroke="#2b3440" stroke-width="1"
      stroke-dasharray="3 3"/></svg>
      <b>containment</b> &mdash; group membership, <i>not</i> a dependency</span>
  </div>
  <svg id="dag" viewBox="0 0 __W__ __H__" width="100%" height="660"
       preserveAspectRatio="xMidYMin meet">
    <defs>
      <marker id="ar" viewBox="0 0 10 10" refX="9" refY="5"
              markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M 0 0 L 10 5 L 0 10 z" fill="#6b7280"/>
      </marker>
      <marker id="ard" viewBox="0 0 10 10" refX="9" refY="5"
              markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 0 L 10 5 L 0 10 z" fill="#7a5c1e"/>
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
  var byId = {};
  NODES.forEach(function (n) { byId[n.id] = n; });

  var edgeEls = [], nodeEls = {};

  EDGES.forEach(function (e) {
    var a = byId[e.from], b = byId[e.to];
    if (!a || !b) return;
    var flow = e.kind === 'flow', derived = e.kind === 'derived';
    var path = el('path', {
      fill: 'none',
      stroke: flow ? '#6b7280' : (derived ? '#7a5c1e' : '#2b3440'),
      'stroke-width': flow ? 1.8 : (derived ? 1.2 : 1),
      'stroke-dasharray': flow ? '' : (derived ? '1 4' : '3 3'),
      'marker-end': flow ? 'url(#ar)' : (derived ? 'url(#ard)' : '')
    });
    gE.appendChild(path);
    edgeEls.push({ p: path, a: a, b: b });
  });

  function text(x, y, str, size, fill, weight, anchor) {
    var t = el('text', {
      x: x, y: y, fill: fill, 'font-size': size, 'pointer-events': 'none',
      'text-anchor': anchor || 'start'
    });
    if (weight) t.setAttribute('font-weight', weight);
    t.textContent = str;
    return t;
  }

  NODES.forEach(function (n) {
    var g = el('g', { class: 'gnode', style: 'cursor:grab' });

    if (n.kind === 'stage') {
      var srect = el('rect', {
        x: -n.w / 2, y: -n.h / 2, width: n.w, height: n.h, rx: 7,
        fill: '#151b23', stroke: n.color, 'stroke-width': 2
      });
      g.appendChild(srect);
      g.appendChild(text(-n.w / 2 + 9, -n.h / 2 + 15, n.label, 12, n.color, 700));
      var ly = -n.h / 2 + 29;
      (n.lines || []).forEach(function (ln) {
        g.appendChild(text(-n.w / 2 + 9, ly, ln, 9.5, '#c9d1d9'));
        ly += 11;
      });
    } else if (n.kind === 'row' || n.kind === 'req') {
      var rrect = el('rect', {
        x: 0, y: 0, width: n.w, height: n.h, rx: 5,
        fill: '#1c2430', stroke: '#2b3440', 'stroke-width': 1
      });
      g.appendChild(rrect);
      if (n.cells && n.cells.length) {
        n.cells.forEach(function (c, i) {
          g.appendChild(el('rect', {
            x: 7 + i * 15, y: (n.h - 12) / 2, width: 12, height: 12, rx: 2,
            fill: c.color
          }));
        });
        g.appendChild(text(74, n.h / 2 + 4, n.label, 11.5, '#58a6ff', 700));
        if (n.lines && n.lines[0]) {
          g.appendChild(text(74 + 32, n.h / 2 + 4, n.lines[0], 9.5, '#8b949e'));
        }
      } else {
        g.appendChild(text(8, n.h / 2 + 4, n.label, 11.5, '#58a6ff', 700));
        if (n.lines && n.lines[0]) {
          g.appendChild(text(46, n.h / 2 + 4, n.lines[0], 9.5, '#8b949e'));
        }
      }
    } else if (n.kind === 'pane') {
      g.appendChild(el('rect', {
        x: 0, y: 0, width: n.w, height: n.h, rx: 3,
        fill: n.color, 'fill-opacity': 0.26, stroke: n.color, 'stroke-width': 1.4
      }));
      if (n.w > 44) {
        g.appendChild(text(4, 12, n.label, 8.5, '#e6edf3', 700));
      }
      if (n.h > 22 && n.lines && n.lines[0]) {
        g.appendChild(text(4, 22, n.lines[0], 7, '#8b949e'));
      }
    } else {
      g.appendChild(el('circle', {
        cx: 0, cy: 0, r: n.r || 8, fill: n.color, stroke: '#0e1116',
        'stroke-width': 1.5
      }));
      if (n.label) {
        g.appendChild(text(0, 4, n.label, 9.5, '#e6edf3', 700, 'middle'));
      }
    }

    if (n.state && n.kind !== 'row' && n.kind !== 'req') {
      g.appendChild(text(n.kind === 'stage' ? n.w / 2 - 8 : n.w + 6,
        n.kind === 'stage' ? -n.h / 2 + 15 : 4, n.state, 8.5, '#8b949e'));
    }
    gN.appendChild(g);
    nodeEls[n.id] = g;

    g.addEventListener('mousedown', function (ev) { startDrag(ev, n, g); });
    g.addEventListener('touchstart', function (ev) { startDrag(ev, n, g); }, { passive: false });
    g.addEventListener('click', function (ev) {
      ev.stopPropagation();
      showDetail(n);
    });
  });

  function showDetail(n) {
    det.innerHTML = '';
    var h = document.createElement('div');
    h.className = 'dtitle';
    h.style.color = n.color;
    h.textContent = n.label + (n.lines && n.lines[0] ? '  --  ' + n.lines[0] : '');
    det.appendChild(h);
    var st = document.createElement('span');
    st.className = 'dstate';
    st.style.background = n.color;
    st.textContent = n.state || n.kind.toUpperCase();
    det.appendChild(st);
    var pre = document.createElement('pre');
    pre.textContent = n.detail || '';
    det.appendChild(pre);
  }
  det.addEventListener('click', function () {
    det.innerHTML = '<span class="ph">Click any node for its detail.</span>';
  });

  function nodeEdges(e) {
    // Anchors are computed from the node box, so an edge leaves and enters
    // on the correct side for rows and stages.
    var a = e.a, b = e.b;
    var ac = a.kind === 'row' || a.kind === 'req'
      ? { x: a.x + a.w, y: a.y + a.h / 2 }
      : { x: a.x, y: a.y };
    var bc = b.kind === 'row' || b.kind === 'req'
      ? { x: b.x, y: b.y + b.h / 2 }
      : { x: b.x, y: b.y };
    return [ac, bc];
  }

  function draw() {
    NODES.forEach(function (n) {
      var g = nodeEls[n.id];
      if (!g) return;
      g.setAttribute('transform', 'translate(' + n.x + ',' + n.y + ')');
    });
    edgeEls.forEach(function (e) {
      var p = nodeEdges(e);
      var a = p[0], b = p[1];
      var dx = b.x - a.x, dy = b.y - a.y;
      var d = Math.hypot(dx, dy) || 1;
      var ux = dx / d, uy = dy / d;
      var pad = e.a.kind === 'row' || e.a.kind === 'req' ? 2 : 36;
      var pad2 = e.b.kind === 'row' || e.b.kind === 'req' ? 2 : 38;
      var x1 = a.x + ux * pad, y1 = a.y + uy * pad;
      var x2 = b.x - ux * pad2, y2 = b.y - uy * pad2;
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
