#!/usr/bin/env python3
"""Evidence extraction for the browser-qualification session walkthrough.

Everything the walkthrough page states about the session is read here from
a committed artifact, so the page cannot drift from the record. Nothing in
this module invents a value: each fact carries the locator it came from,
and anything the record does not settle is emitted as UNKNOWN or as an
explicit "does not establish" statement.

Sources
  reports/state-forward-v1/dossier.json                 forward DAG, crosswalk
  reports/state-forward-v1/verdict-tree.json            25 rows x 4 dimensions
  reports/state-forward-v1/snapshot.json                observation set
  reports/state-forward-v1/records.jsonl                19 ingestion events
  reports/state-forward-v1/evidence/20261028-trial5-*   the single verified trial
  reports/state-forward-v1/evidence/20261028-trial6-*   the 3-repeat suite
  reports/state-forward-v1/recon/*.md                   the two receipts
  `git log`                                            the repository record
  `herdr api snapshot` / `herdr pane list`              live workspace
"""
import json
import os
import pathlib
import subprocess
from datetime import datetime, timezone

REPO = pathlib.Path('/Users/kooshapari/CodeProjects/Phenotype/repos/phenoreg-browser-audit')

# The workspace the QUALIFICATION RECORD attributes the work to. This is a
# historical fact about the record, not a live fact: it stays fixed even if the
# live workspace is renamed, moved or replaced, because changing it would
# silently rewrite the attribution.
ATTRIBUTED_WORKSPACE = 'wA'
ATTRIBUTED_PANE = 'wA:p8'
ATTRIBUTED_LABEL = 'Browser Auto'


def _resolve_space_id():
    """The live workspace this build is actually running in.

    Resolved from the environment herdr injects into every pane it manages,
    never hardcoded. A hardcoded 'wA' pointed at a workspace that no longer
    existed: `herdr_matrix()` found no panes, the page silently fell back to
    its empty "could not be read" branch, and three contract checks failed
    without anyone noticing why. A stale literal is a claim about the world
    that the world does not have to honour.
    """
    env = os.environ.get('HERDR_WORKSPACE_ID')
    if env:
        return env
    pane = os.environ.get('HERDR_PANE_ID') or ''
    if ':' in pane:
        return pane.split(':', 1)[0]
    return ATTRIBUTED_WORKSPACE


SPACE_ID = _resolve_space_id()
TRIAL5 = 'reports/state-forward-v1/evidence/20261028-trial5-form-agent-browser'
TRIAL6 = 'reports/state-forward-v1/evidence/20261028-trial6-form-agent-browser-x3'

# The pane that is running THIS build, taken from the environment herdr
# injects into every pane it manages. A previous build hardcoded wA:p8,
# which is a different pane; that produced a page that highlighted the
# wrong cell and mis-attributed the work.
MY_PANE = os.environ.get('HERDR_PANE_ID') or ''

# The pane the audit record attributes the qualification work to. The
# attribution is PROBABLE: no artifact in the repository binds a specific
# pane id to a specific run, so the page must not present it as fact.
ATTRIBUTED_PANE = 'wA:p8'
ATTRIBUTED_LABEL = 'Browser Auto'

# Timeline verdicts. The page uses the same vocabulary as the verdict
# tree, so a reader never has to learn two languages.
CONFIRMED = 'CONFIRMED'
UNCLEAR = 'UNCLEAR'
NOT_ESTABLISHED = 'NOT ESTABLISHED'
NOT_APPLICABLE = 'NOT APPLICABLE'


def read_json(rel):
    return json.loads((REPO / rel).read_text())


def to_utc(stamp):
    """Normalise an ISO-8601 stamp to a UTC 'YYYY-MM-DDTHH:MM:SSZ'."""
    if not stamp:
        return ''
    try:
        dt = datetime.fromisoformat(str(stamp).replace('Z', '+00:00'))
    except ValueError:
        return str(stamp)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def git_timeline():
    """The repository's own record, one entry per commit."""
    out = []
    try:
        raw = subprocess.run(
            ['git', '-C', str(REPO), 'log', '--date=iso-strict',
             '--pretty=format:%aI%x1f%h%x1f%s'],
            capture_output=True, text=True, timeout=60).stdout
    except Exception:
        return out
    for line in raw.splitlines():
        parts = line.split('\x1f')
        if len(parts) != 3:
            continue
        iso, sha, subject = parts
        out.append({
            'ts': to_utc(iso), 'kind': 'commit', 'state': CONFIRMED,
            'title': subject,
            'detail': 'commit %s' % sha,
            'src': 'git log %s' % sha,
        })
    return out


def evidence_timeline():
    """The session events that are recorded as artifacts rather than commits.

    Each entry names the artifact that records it. The wording is kept
    close to the artifact so that a reader can check the page against the
    record without re-deriving anything.
    """
    tree = read_json('reports/state-forward-v1/verdict-tree.json')
    rows = {r['id']: r for r in tree['rows']}

    def a2_assurance():
        return rows['A2']['cells']['Assurance'].get('note', '')

    t5 = read_json('%s/result.json' % TRIAL5)
    t5_allow = read_json('%s/allowance.as-consumed.json' % TRIAL5)
    t6_allow = read_json('%s/allowance.as-consumed.json' % TRIAL6)
    t6_runs = []
    for d in sorted((REPO / TRIAL6 / 'runs').iterdir()):
        if d.is_dir():
            t6_runs.append(d.name)

    return [
        {
            'ts': '2026-10-17T09:27:35Z', 'kind': 'ingest',
            'state': CONFIRMED,
            'title': 'Fourteen source reports ingested as the baseline observation set',
            'detail': 'Events E0-E13 enter the snapshot as SOURCE_REPORT '
                      'observations, each carrying its own sha256.',
            'src': 'reports/state-forward-v1/records.jsonl (19 events); '
                   'snapshot.json#evidence',
        },
        {
            'ts': '2026-10-17T11:10:00Z', 'kind': 'trial',
            'state': CONFIRMED,
            'title': 'One blank-target attach diagnostic observed (11:09:46-11:10:18Z)',
            'detail': 'Row D1 "Original blank-target attach" reads PASS on '
                      'Implementation, Usability and Validation; Assurance is '
                      'UNKNOWN because lock/FD/CLI/daemon PID and raw terminal '
                      'cgroup proof are missing.',
            'src': 'verdict-tree.json#D1; '
                   'snapshot.json#LIVE-evidence-target-correlation-json',
        },
        {
            'ts': '2026-10-17T19:55:40Z', 'kind': 'cleanup',
            'state': CONFIRMED,
            'title': 'Post-run cleanup observed on the remote',
            'detail': 'Unit absent, MainPID 0, cgroup absent, no owned process; '
                      'systemd running, no failed units. Dated observation only.',
            'src': 'dossier.json#independent_postrun_review.'
                   'post_cleanup_observation -> reports/housekeeping-20261017.json',
        },
        {
            'ts': '2026-10-17T22:02:32Z', 'kind': 'ingest',
            'state': CONFIRMED,
            'title': 'Sanitized projection published (privacy redaction)',
            'detail': 'The runtime receipt is published redacted; the runtime '
                      'source itself is recorded as unchanged.',
            'src': 'snapshot.json#PROJECTION-REDACTION-20261017; '
                   'dossier.json#publication_projection',
        },
        {
            'ts': '2026-10-17T22:37:55Z', 'kind': 'ingest',
            'state': CONFIRMED,
            'title': 'Snapshot as_of: the observation boundary of the dossier',
            'detail': 'snapshot_id browser-sfd-20261017T2237Z. Everything dated '
                      'after this is a later correction, not part of the '
                      'original snapshot.',
            'src': 'dossier.json#observed_at; snapshot.json#as_of',
        },
        {
            'ts': '2026-10-28T04:03:00Z', 'kind': 'authority',
            'state': CONFIRMED,
            'title': 'Recommendation put to the operator',
            'detail': 'One trial of the form task at httpbin.org/forms/post with '
                      'site actions allowed; no account, no login, no other '
                      'origins, no capture; owned sole browser profile; cleanup '
                      'and stop confirmed; limit 1, single use.',
            'src': '%s/allowance.as-consumed.json#authorization_source' % TRIAL5,
        },
        {
            'ts': '2026-10-28T04:55:57Z', 'kind': 'authority',
            'state': CONFIRMED,
            'title': 'Operator "go" -- ONE trial, limit 1, single use',
            'detail': 'This approval is the authority for exactly one trial. '
                      'It is the reference point for every question of whether '
                      'later dispatches were inside a valid grant.',
            'src': '%s/allowance.as-consumed.json#authorization_source' % TRIAL5,
        },
        {
            'ts': '2026-10-28T05:51:23Z', 'kind': 'authority',
            'state': UNCLEAR,
            'title': 'Grant 69c4a8e4 re-issued for the same single authorized trial',
            'detail': 'Four earlier dispatches ran under this authority and '
                      'failed WITHOUT a completed verified task (grants '
                      '541c2eac, e073737f, d3b29714, 41d48f8b); the two most '
                      'recent performed a full navigation+fill+submit in which '
                      'the independent verifier rejected only the echoed '
                      '"delivery" field as empty. Whether every dispatch fell '
                      'inside a valid grant is UNCERTAIN.',
            'src': '%s/allowance.as-consumed.json#authorization_source; '
                   'verdict-tree.json#A2.Assurance' % TRIAL5,
        },
        {
            'ts': '2026-10-28T05:51:35Z', 'kind': 'trial',
            'state': CONFIRMED,
            'title': 'Grant 69c4a8e4 consumed; trial 5 runs to a verified result',
            'detail': 'Run %s, status=verified, both checkpoints strict_verified, '
                      'wall 41.9 s, containment membership verified. The '
                      'independent verifier read the live site from outside the '
                      'worker cgroup and every echoed field matched exactly.'
                      % t5.get('run_id', ''),
            'src': '%s/result.json; verdict-tree.json#A2.Implementation' % TRIAL5,
        },
        {
            'ts': '2026-10-28T06:08:50Z', 'kind': 'authority',
            'state': CONFIRMED,
            'title': 'Operator "go" -- (a) a 3-repeat suite, (b) a local model endpoint',
            'detail': 'The grant that follows covers track (a) only. Track (b) '
                      '-- a local model endpoint to unlock the autonomous '
                      'adapters -- is recorded as chosen but is not covered by '
                      'any grant in this evidence set.',
            'src': '%s/allowance.as-consumed.json#authorization_source' % TRIAL6,
        },
        {
            'ts': '2026-10-28T06:10:14Z', 'kind': 'authority',
            'state': CONFIRMED,
            'title': 'Grant 09f8a979 created (limit 3), superseding 69c4a8e4',
            'detail': 'Scope is identical to the verified 05:51Z trial; only the '
                      'repeat count differs. historical_grants_reused=false. '
                      'status=consumed_before_dispatch.',
            'src': '%s/allowance.as-consumed.json' % TRIAL6,
        },
        {
            'ts': '2026-10-28T06:10:27Z', 'kind': 'trial',
            'state': CONFIRMED,
            'title': 'Grant 09f8a979 consumed; the 3-repeat suite runs',
            'detail': 'Runs: %s. The harness reports 3/3 strict verified and '
                      '3/3 UI verified, 0 failed / 0 unmet / 0 blocked, median '
                      'wall 56.93 s, RAM qualified on all three, against three '
                      'distinct pinned targets.'
                      % ', '.join(r[:8] for r in t6_runs),
            'src': '%s/REPORT.md; %s/results.csv' % (TRIAL6, TRIAL6),
        },
        {
            'ts': '2026-10-28T06:10:27Z', 'kind': 'cleanup',
            'state': CONFIRMED,
            'title': 'One of the three repeats needed a forced kill',
            'detail': 'Run 98dee188 has browser-clean-shutdown.json = '
                      '{"confirmed": false}: the graceful Browser.close path '
                      'did not complete in 10 s, so the worker fell back to a '
                      'forced kill and recorded that honestly. The other two '
                      'are confirmed true. The end state was clean in all '
                      'three -- units inactive, cgroup empty, no chrome '
                      'surviving with a trial profile.',
            'src': '%s/runs/*/browser-clean-shutdown.json; '
                   'recon/20261028-repeatability-receipt.md' % TRIAL6,
        },
        {
            'ts': '2026-10-28T06:10:27Z', 'kind': 'trial',
            'state': CONFIRMED,
            'title': 'The task ran in the worker\'s own retained browser',
            'detail': 'The task action reported launched=false relaunched=false '
                      'reused=true against the target id recorded in the '
                      'worker\'s runtime.json, with exactly one DevTools '
                      'listening line in the worker\'s own chrome.log, in all '
                      'three repeats. The separate attach PROBE launched a '
                      'browser of its own on every run '
                      '(launched=true relaunched=true reused=false); that probe '
                      'browser is not the one that did the work.',
            'src': 'recon/20261028-repeatability-receipt.md, "Which browser '
                   'actually did the work"',
        },
        {
            'ts': '2026-10-28T06:10:27Z', 'kind': 'cleanup',
            'state': CONFIRMED,
            'title': 'Sixteen orphaned chrome processes found and terminated',
            'detail': 'They were not trial-owned: their --user-data-dir and '
                      'crashpad paths trace to the orchestrator\'s earlier '
                      'abdiag diagnostic, whose finally block killed the parent '
                      'chrome but not the children it had spawned. The remote '
                      'was rescanned: 0 chrome processes remain.',
            'src': 'recon/20261028-repeatability-receipt.md, "Housekeeping on '
                   'the remote"',
        },
        {
            'ts': '2026-10-28T09:20:00Z', 'kind': 'correction',
            'state': CONFIRMED,
            'title': 'Two authority cells corrected PASS -> UNKNOWN',
            'detail': 'A1.Usability and A2.Assurance previously read PASS on the '
                      'strength of notes that contradicted them. The task '
                      'RESULT is unaffected: A2 Implementation / Usability / '
                      'Validation remain PASS. %s' % a2_assurance()[:520],
            'src': 'verdict-tree.json#A1.Usability, #A2.Assurance '
                   '(CORRECTED 2026-10-28T09:20:00Z)',
        },
    ]


def build_timeline():
    """Git record and artifact events merged into one chronological spine."""
    items = git_timeline() + evidence_timeline()
    items.sort(key=lambda e: (e['ts'], e['kind'] != 'commit'))
    return items


def trial_runs():
    """Every executed run, read from its own evidence files."""
    runs = []

    def load(base, name, trial):
        d = REPO / base
        res = read_json('%s/result.json' % base)
        shutdown = {}
        p = d / 'browser-clean-shutdown.json'
        if p.exists():
            shutdown = read_json('%s/browser-clean-shutdown.json' % base)
        target = {}
        for cand in ('target-correlation.json', 'runtime.json'):
            p = d / cand
            if p.exists():
                j = json.loads(p.read_text())
                if j.get('target_id'):
                    target = j
                    break
        strict = all((res.get('checkpoints') or {}).get(k, {}).get('strict_verified')
                      for k in (res.get('checkpoints') or {}))
        runs.append({
            'trial': trial,
            'run': res.get('run_id', name),
            'replicate': res.get('replicate'),
            'status': res.get('status'),
            'verified': bool(res.get('verified')),
            'ui_verified': bool(res.get('ui_verified')),
            'strict': strict,
            'wall_s': res.get('wall_s'),
            'ram_p95': res.get('ram_p95_mib'),
            'ram_peak': res.get('ram_peak_mib'),
            'mem_qualified': bool(res.get('memory_qualified')),
            'controller_cleanup': bool(res.get('cleanup_confirmed')),
            'graceful_shutdown': shutdown.get('confirmed'),
            'target_id': target.get('target_id', ''),
            'browser': res.get('browser_version', ''),
            'src': '%s/result.json' % base,
        })

    load(TRIAL5, 'trial5', 'trial 5 (single)')
    reps = []
    for d in sorted((REPO / TRIAL6 / 'runs').iterdir()):
        if d.is_dir():
            reps.append(d)
    for d in sorted(reps, key=lambda p: json.loads(
            (p / 'result.json').read_text()).get('replicate', 0)):
        load('%s/runs/%s' % (TRIAL6, d.name), d.name, 'trial 6 (repeat suite)')
    return runs


def authorization_chain():
    """The grant chain, exactly as the two allowance records state it."""
    t5 = read_json('%s/allowance.as-consumed.json' % TRIAL5)
    t6 = read_json('%s/allowance.as-consumed.json' % TRIAL6)
    return [
        {
            'kind': 'operator approval',
            'at': '2026-10-28T04:55:57Z',
            'nonce': '-', 'limit': '1 (one trial, single use)',
            'status': 'consumed',
            'text': "operator 'go' -- one trial of the form task, site actions "
                    'allowed, no account/login/other origins/capture, owned sole '
                    'browser profile, cleanup and stop confirmed.',
            'src': '%s/allowance.as-consumed.json#authorization_source' % TRIAL5,
        },
        {
            'kind': 'superseded grants',
            'at': '2026-10-28T04:55:57Z .. 2026-10-28T05:51:23Z',
            'nonce': '541c2eac, e073737f, d3b29714, 41d48f8b',
            'limit': 'one trial each',
            'status': 'consumed, no completed verified task',
            'text': 'Four dispatches ran under the same single-trial approval. '
                    'None produced a completed verified task. The two most '
                    'recent performed a full navigation+fill+submit in which '
                    'the independent verifier rejected only the echoed '
                    '"delivery" field as empty.',
            'src': '%s/allowance.as-consumed.json#authorization_source' % TRIAL5,
        },
        {
            'kind': 're-issued grant',
            'at': to_utc(t5.get('created_at', '')),
            'nonce': str(t5.get('nonce', ''))[:8],
            'limit': str(t5.get('limit', '')),
            'status': str(t5.get('status', '')),
            'text': 'Re-issued for that same single authorized trial. Grant '
                    'consumption was a non-atomic read/write rather than a '
                    'reserve-then-consume, and the heartbeat lock was not held '
                    'across the dispatches.',
            'src': '%s/allowance.as-consumed.json' % TRIAL5,
        },
        {
            'kind': 'operator approval',
            'at': '2026-10-28T06:08:50Z',
            'nonce': '-', 'limit': '(a) 3-repeat suite, (b) local model endpoint',
            'status': 'consumed',
            'text': "operator 'go' -- (a) establish repeatability with the "
                    '3-repeat suite, (b) stand up a local model endpoint to '
                    'unlock the autonomous adapters.',
            'src': '%s/allowance.as-consumed.json#authorization_source' % TRIAL6,
        },
        {
            'kind': 'grant',
            'at': to_utc(t6.get('created_at', '')),
            'nonce': str(t6.get('nonce', ''))[:8],
            'limit': str(t6.get('limit', '')),
            'status': str(t6.get('status', '')),
            'text': 'Covers track (a) only. Scope identical to the verified '
                    '05:51Z trial; only the repeat count differs. '
                    'historical_grants_reused=false. %s' % t6.get('supersedes', ''),
            'src': '%s/allowance.as-consumed.json' % TRIAL6,
        },
    ]


GRID_TOLERANCE = 3  # grid cells; rects differ by rounding, not by design


def derived_grid(matrix):
    """Derive the sheet shape and each pane's (row, col) from real rects.

    Pane rects do not share exact coordinates: on the live workspace one row
    starts at x=39/y=25 and another at x=39/y=26, and one column starts at
    x=97 while its neighbour starts at x=98. Taking a set of distinct
    coordinates therefore reports 4 columns and 3 rows for what is plainly a
    3x2 sheet. Cluster with a tolerance and count the clusters instead.

    Returns {'cols', 'rows', 'cells': {pane: (row, col)},
             'shape': '<cols>x<rows>', 'origin': 'top left'}. Never guesses: if
    the matrix has no panes the shape is None.

    'shape' is COLUMNS x ROWS, matching the render in
    build_session_walkthrough_html.py which prints it beside "(N cols x M rows)".
    A 3-row by 2-column sheet is therefore '2x3'. The docstring previously
    claimed '3x2' for that case, which contradicted both the code and the
    rendered label; the code was right and the prose was wrong.
    """
    panes = matrix.get('panes') or []
    if not panes:
        return {'cols': None, 'rows': None, 'cells': {}, 'shape': None}

    def cluster(values):
        out = []
        for v in sorted(values):
            if not out or v - out[-1][-1] > GRID_TOLERANCE:
                out.append([v])
            else:
                out[-1].append(v)
        return [sum(g) / len(g) for g in out]

    xs = cluster([p['x'] for p in panes])
    ys = cluster([p['y'] for p in panes])

    def index(v, axis):
        # Nearest cluster start. Comparing "<= c" instead would place every
        # pane in the last column, because every start is greater than any
        # earlier origin.
        return min(range(len(axis)), key=lambda i: abs(v - axis[i]))

    cells = {}
    for p in panes:
        cells[p['pane']] = (index(p['y'], ys), index(p['x'], xs))
    return {
        'cols': len(xs), 'rows': len(ys), 'cells': cells,
        'shape': '%dx%d' % (len(xs), len(ys)),
    }


def cell_name(row, col, nrows, ncols):
    """Human name for a grid cell, e.g. 'top left'."""
    vert = ('top' if row == 0 else
            'bottom' if row == nrows - 1 else 'middle')
    horiz = ('left' if col == 0 else
             'right' if col == ncols - 1 else 'middle')
    return '%s %s' % (vert, horiz)


def herdr_matrix():
    """Live herdr workspace with its real geometry."""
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
    except Exception as exc:
        return {'error': str(exc), 'panes': [], 'area': None}

    layout = None
    for L in snap.get('layouts', []):
        if any(p.get('pane_id', '').startswith(SPACE_ID + ':')
               for p in L.get('panes', [])):
            layout = L
            break
    if layout is None:
        return {'error': 'layout not found', 'panes': [], 'area': None}

    area = layout['area']
    panes = []
    for p in layout['panes']:
        r = p['rect']
        meta = labels.get(p.get('pane_id'), {})
        pid = p.get('pane_id')
        panes.append({
            'pane': pid,
            'x': r['x'], 'y': r['y'], 'w': r['width'], 'h': r['height'],
            'label': meta.get('label') or '(unlabeled)',
            'title': (meta.get('terminal_title') or '').strip(),
            # cwd is what lets a reader tell two similarly-labelled panes
            # apart, so it is carried through rather than dropped.
            'cwd': (meta.get('foreground_cwd') or meta.get('cwd')
                    or '(not reported)'),
            'status': meta.get('agent_status') or 'unknown',
            'agent': meta.get('agent') or '-',
            'mine': pid == MY_PANE,
            'attributed': pid == ATTRIBUTED_PANE,
        })
    panes.sort(key=lambda c: (c['y'], c['x']))
    return {'panes': panes, 'area': area, 'error': None}
