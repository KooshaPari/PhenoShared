#!/usr/bin/env python3
"""Graph model for the browser-qualification walkthrough.

The node/edge model, built entirely from committed artifacts. The renderer
lives in build_dag_graph_html.py; this module only decides WHAT the graph
contains, never how it looks.

The graph has four layers, and every edge in it is traceable to a committed
artifact:

  * the forward-DAG spine, parsed out of the dossier's own section-12
    diagram (7 stages, 6 ordering edges, no invented associations)
  * the requirement crosswalk, R01-R15 -> work packages, exactly as the
    dossier's `requirement_crosswalk` records it (the dossier marks that
    mapping DERIVED_ASSESSMENT_MAPPING_NOT_ACCEPTED_DESIGN, so the edges
    are drawn as derived, not as flow)
  * the 25 owner-tree rows, grouped by kind
  * the live herdr pane matrix at its real geometry

Edges are limited to three kinds:

  flow        -- an ordering the dossier asserts
  derived     -- the recorded crosswalk mapping
  containment -- group membership

There is deliberately no "association" edge kind. The previous build
invented horizon-to-owner links that no artifact asserts; they are gone.
Nothing in this module reads a colour or a state that it cannot cite.
"""
import json
import pathlib

import walkthrough_evidence as ev

REPO = ev.REPO
SPACE_ID = ev.SPACE_ID
MY_PANE = ev.MY_PANE
ATTRIBUTED_PANE = ev.ATTRIBUTED_PANE

VERDICT_COLOR = {
    'PASS': '#2e7d32', 'FAIL': '#c62828', 'NOT_RUN': '#8e24aa',
    'UNKNOWN': '#546e7a', 'STALE': '#f57c00', 'BLOCKED': '#e65100',
    'NOT_APPLICABLE': '#78909c', '?': '#546e7a',
}
NEUTRAL = '#30363d'
MIXED = '#4a5568'


def read_json(rel):
    return json.loads((REPO / rel).read_text())


def wrap(text, width):
    """Greedy word wrap. Keeps the diagram's wording verbatim."""
    words, lines, cur = text.split(), [], ''
    for w in words:
        if cur and len(cur) + 1 + len(w) > width:
            lines.append(cur)
            cur = w
        else:
            cur = (cur + ' ' + w) if cur else w
    if cur:
        lines.append(cur)
    return lines


def parse_forward_dag(dossier):
    """Extract the forward-DAG stages from the dossier's section 12 diagram.

    The diagram is an ASCII spine: one stage per line, separated by a
    `|` and a `v`. Reading it instead of re-typing it means the graph
    cannot drift from the dossier.
    """
    for section in dossier['sections']:
        if section['id'] != '12':
            continue
        raw = section.get('diagram') or ''
        stages = []
        for line in raw.splitlines():
            s = line.strip()
            if not s or s in ('|', 'v') or set(s) <= set('| v'):
                continue
            stages.append(' '.join(s.split()))
        return stages
    return []


def parse_horizons(dossier):
    """The 7 forward-DAG horizons, read from `forecast_components`."""
    out = []
    for fc in dossier.get('forecast_components', []) or []:
        name = str(fc.get('horizon') or '').strip()
        if not name:
            continue
        out.append({
            'key': name,
            'label': name,
            'name': str(fc.get('outcome') or ''),
            'elapsed': str(fc.get('elapsed_critical_path') or ''),
            'rework': str(fc.get('integration_rework') or ''),
            'review': str(fc.get('human_review') or ''),
            'wait': str(fc.get('external_wait') or ''),
            'contention': str(fc.get('contention_assumptions') or ''),
            'eclass': str(fc.get('estimate_class') or 'NOT_RECORDED'),
            'effort': str(fc.get('aggregate_agent_effort_low_likely_high') or ''),
        })
    return out


def stage_state(text):
    """A stage badge, only where the dossier's own stage text asserts one.

    The dossier records no per-stage gate field, so a stage that asserts
    nothing stays UNKNOWN. The one exception is the stage whose own
    wording carries 'OBSERVED PASS'; that is the dossier speaking, not
    this script.
    """
    if 'OBSERVED PASS' in text:
        return 'PASS (observed)'
    return 'UNKNOWN'


def build_graph():
    tree = read_json('reports/state-forward-v1/verdict-tree.json')
    dossier = read_json('reports/state-forward-v1/dossier.json')
    cross = dossier.get('requirement_crosswalk') or []
    stages = parse_forward_dag(dossier)
    horizons = parse_horizons(dossier)
    dims = tree['dimensions']
    rows_by_id = {r['id']: r for r in tree['rows']}

    nodes, edges = [], []

    # ---- forward-DAG spine: the dossier's own diagram ----
    # The horizon pairing is POSITIONAL: the dossier lists the horizons in
    # the same order as the diagram's stages but records no field that
    # joins them. The pairing is therefore labelled as positional wherever
    # it is shown, and is never used to assert a dependency.
    for i, text in enumerate(stages):
        h = horizons[i] if i < len(horizons) else None
        st = stage_state(text)
        detail = ['STAGE %d of %d (dossier section 12 diagram, verbatim):' % (i + 1, len(stages)),
                  '  ' + text, '']
        if h:
            detail += [
                'POSITIONAL horizon pairing (the dossier records no field that',
                'joins a horizon to a stage; the pairing is by order only):',
                '  horizon: %s' % h['label'],
                '  outcome: %s' % h['name'],
                '  elapsed critical path: %s' % h['elapsed'],
                '  aggregate agent effort: %s' % h['effort'],
                '  estimate class: %s' % h['eclass'],
                '',
            ]
        if st == 'PASS (observed)':
            d1 = rows_by_id.get('D1')
            if d1:
                detail.append('Dossier-recorded status for this stage: OBSERVED PASS.')
                detail.append('Bearing row D1 "%s" verdicts:' % d1['intent'])
                for d in dims:
                    c = d1['cells'][d]
                    detail.append('  %-13s %-10s src=%s' % (
                        d, c['verdict'], c.get('source') or 'NOT_RECORDED'))
                detail.append('')
        detail.append('STAGE GATE: the dossier records no per-stage gate field, so no')
        detail.append('DONE / ACTIVE / GATED verdict can be derived for this stage.')
        nodes.append({
            'id': 'S%d' % (i + 1), 'kind': 'stage', 'x': 110 + i * 238, 'y': 108,
            'w': 224, 'h': 66, 'label': 'S%d' % (i + 1),
            'lines': wrap(text, 30),
            'color': VERDICT_COLOR['PASS'] if st != 'UNKNOWN' else VERDICT_COLOR['UNKNOWN'],
            'state': st, 'detail': '\n'.join(detail),
        })
        if i:
            edges.append({'from': 'S%d' % i, 'to': 'S%d' % (i + 1),
                           'kind': 'flow', 'label': ''})

    # ---- requirement crosswalk (recorded, and recorded as derived) ----
    authority = ''
    if cross:
        authority = str(cross[0].get('authority') or '')
    nodes.append({
        'id': 'G_R', 'kind': 'group', 'x': 200, 'y': 214, 'w': 16, 'h': 16,
        'label': 'Requirements', 'lines': [],
        'color': NEUTRAL, 'state': '',
        'detail': 'Requirement crosswalk R01-R15\n\n'
                  'Source: dossier.json#requirement_crosswalk (also\n'
                  'reports/state-forward-v1/requirement-crosswalk.json)\n\n'
                  'Authority stamp on every row:\n  %s\n\n'
                  'The R -> work-package edges below are therefore drawn as\n'
                  'DERIVED, not as flow: the dossier states this mapping is\n'
                  'derived assessment analysis, not an accepted design.' % authority,
    })
    for i, req in enumerate(cross):
        rid = req['requirement']
        y = 248 + i * 30
        wps = [w for w in (req.get('work_packages') or []) if w in rows_by_id]
        nodes.append({
            'id': 'R_' + rid, 'kind': 'req', 'x': 110, 'y': y, 'w': 200, 'h': 24,
            'label': rid, 'lines': [str(req.get('title') or '')[:26]],
            'color': NEUTRAL, 'state': 'DERIVED',
            'detail': '%s %s\n\nwork packages: %s\njourneys: %s\nassurance families: %s\n\n'
                      'rationale: %s\n\nauthority: %s\nsource: %s @ %s' % (
                          rid, req.get('title', ''),
                          ', '.join(req.get('work_packages') or []),
                          ', '.join(req.get('journeys') or []),
                          ', '.join(req.get('assurance') or []),
                          req.get('rationale', ''),
                          req.get('authority', ''),
                          (req.get('source') or {}).get('path', ''),
                          (req.get('source') or {}).get('revision', '')[:12]),
        })
        for w in wps:
            edges.append({'from': 'R_' + rid, 'to': 'N_' + w,
                           'kind': 'derived', 'label': '',
                           'authority': str(req.get('authority') or '')})

    # ---- owner tree rows ----
    groups = [('A', 'Authority gates', 900, 470), ('D', 'Bounded witnesses', 900, 248),
              ('W', 'Mature goals', 520, 248)]
    for prefix, gname, gx, gy in groups:
        rows = [r for r in tree['rows'] if r['id'].startswith(prefix)]
        if not rows:
            continue
        nodes.append({
            'id': 'G_' + prefix, 'kind': 'group', 'x': gx + 20, 'y': gy - 22,
            'w': 16, 'h': 16, 'label': gname, 'lines': [],
            'color': NEUTRAL, 'state': '',
            'detail': '%s: %d rows' % (gname, len(rows)),
        })
        for j, r in enumerate(rows):
            cells = []
            counts = {}
            for d in dims:
                v = r['cells'][d]['verdict']
                cells.append({'v': v, 'color': VERDICT_COLOR.get(v, '#546e7a')})
                counts[v] = counts.get(v, 0) + 1
            # A row is never collapsed to one badge: the four dimension
            # verdicts stay visible as four squares, and the state text
            # names the composition.
            if counts.get('PASS', 0) == len(dims):
                colour, state = VERDICT_COLOR['PASS'], '4/4 PASS'
            elif counts.get('FAIL', 0):
                colour, state = VERDICT_COLOR['FAIL'], 'FAIL'
            elif counts.get('BLOCKED', 0):
                colour, state = VERDICT_COLOR['BLOCKED'], 'BLOCKED'
            elif counts.get('NOT_RUN', 0):
                colour, state = VERDICT_COLOR['NOT_RUN'], 'NOT RUN'
            else:
                colour = MIXED
                state = ' '.join('%d×%s' % (n, v) for v, n in sorted(counts.items()))
            nid = 'N_' + r['id']
            detail = ['%s -- %s' % (r['id'], r['intent']), '']
            for d in dims:
                c = r['cells'][d]
                detail.append('  %-13s %-10s src=%s' % (
                    d, c['verdict'], c.get('source') or 'NOT_RECORDED'))
                if c.get('note'):
                    detail.append('      %s' % c['note'])
                detail.append('')
            nodes.append({
                'id': nid, 'kind': 'row', 'x': gx, 'y': gy + j * 30,
                'w': 250, 'h': 24, 'label': r['id'],
                'lines': [r['intent'][:30]], 'cells': cells,
                'color': colour, 'state': state, 'detail': '\n'.join(detail),
            })
            edges.append({'from': 'G_' + prefix, 'to': nid,
                           'kind': 'containment', 'label': ''})

    # ---- herdr pane cluster, at its real geometry ----
    hd = ev.herdr_matrix()
    panes = hd.get('panes') or []
    if panes:
        area = hd.get('area') or {'x': 0, 'y': 0, 'width': 155, 'height': 50}
        scale = 1.8
        base_x, base_y = 1230, 248
        nodes.append({
            'id': 'G_pane', 'kind': 'group', 'x': base_x - 16, 'y': base_y - 26,
            'w': 16, 'h': 16, 'label': 'Local-chats', 'lines': [],
            'color': NEUTRAL, 'state': '',
            'detail': 'herdr workspace %s\n%d panes\narea x=%s y=%s w=%s h=%s\n'
                      'drawn to scale at %sx' % (
                          SPACE_ID, len(panes), area.get('x'), area.get('y'),
                          area.get('width'), area.get('height'), scale),
        })
        for c in panes:
            tag = 'THIS SESSION' if c['mine'] else (
                'PROBABLE' if c['attributed'] else c['status'].upper())
            colour = '#ff5252' if c['mine'] else (
                '#e8b04b' if c['attributed'] else '#3fb950')
            lines = ['x=%d y=%d w=%d h=%d' % (c['x'], c['y'], c['w'], c['h'])]
            if c['attributed']:
                lines.append('attributed (probable)')
            nodes.append({
                'id': 'P_' + c['pane'].replace(':', '_'), 'kind': 'pane',
                'x': base_x + c['x'] * scale, 'y': base_y + c['y'] * scale,
                'w': max(10.0, c['w'] * scale), 'h': max(10.0, c['h'] * scale),
                'label': c['label'][:18], 'lines': lines,
                'color': colour, 'state': tag,
                'detail': 'pane %s\nlabel: %s\nagent: %s\nstatus: %s\nterminal: %s\n\n'
                          'real rect: x=%d y=%d width=%d height=%d' % (
                              c['pane'], c['label'], c['agent'], c['status'],
                              c['title'], c['x'], c['y'], c['w'], c['h']),
            })
            edges.append({'from': 'G_pane', 'to': 'P_' + c['pane'].replace(':', '_'),
                           'kind': 'containment', 'label': ''})

    return nodes, edges, MY_PANE, panes
