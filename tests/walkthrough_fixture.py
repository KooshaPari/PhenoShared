#!/usr/bin/env python3
"""Build a walkthrough page fixture for the .cjs contract tests.

Why this exists
---------------
`scripts/verify_walkthrough_html.cjs` and `scripts/verify_walkthrough_dom.cjs`
are the only two scripts in this repository with **no tests at all**, and they
are the instruments that decide whether the walkthrough page is honest. An
unverified verifier is the worst place for a gap: it is the thing that is
supposed to catch the page overclaiming.

The two verifiers are hard to test naively:

  * `verify_walkthrough_html.cjs` **reads a file and evals its inline script**.
    So the subject must be a real page with a real inline `<script>`, not a
    stub.
  * `verify_walkthrough_dom.cjs` **launches a real browser**. Chrome is
    present on the developer machine but not on every CI box.

Both are handled here, without faking either:

  * The fixture is built by the repository's **own generator**
    (`scripts/build_session_walkthrough_html.py`), with the three genuinely
    live inputs replaced by deterministic stubs: the herdr pane matrix, the
    git/evidence timeline, and the operator prompt record.

    Using the real generator matters. A hand-written HTML fixture would be
    written to satisfy the verifier, which proves only that the verifier
    agrees with the fixture's author. Building the page with the same code
    that builds the published page means the fixture can actually break when
    the page's own content changes -- which is the property worth having.

  * The fixture is written into `tmp_path`, never to `~/Exports`, so a test
    run cannot overwrite the operator's artifact.

Stubs, and why each is safe to stub
-----------------------------------
The three stubbed inputs are exactly the three that are *host state* rather
than *repository content*:

  * `herdr_matrix()` -- reads the live tmux/herdr workspace. It is a
    subprocess call to a binary that may not exist. Stubbing it is not
    dodging a measurement: the page's own honesty claim about pane identity
    is about *which* panes are present, and a synthetic 3-pane sheet
    exercises the same rendering and the same "three readings" reconciliation
    path with the same code.

  * `build_timeline()` -- merges `git log` with the evidence artifacts.
    `git log` is deterministic for a given commit, but it changes every
    commit, so a page built from it is not reproducible and its byte length
    drifts. Stubbing it keeps the fixture deterministic.

  * `operator_prompts()` -- reads the jcode session records from
    `~/.jcode`. Those records rotate on a server reload and are outside the
    repository entirely. The stub supplies the two shapes the page must
    render: one session taken **whole**, one taken **keyword-filtered**.

None of these stubs touches a *claim* the verifiers check. The verifier's
content assertions read the rendered HTML: the flow spine, the stage count,
the honesty claims, the prompt-provenance wording. All of those come from
committed repository content (the dossier, the verdict tree, the template,
the evidence files) and are therefore exercised for real.

The one thing that is NOT reproduced here is the operator's own prompt text.
That is deliberate: the fixture must not depend on a private session record
being present, and it must not put private text into a test artifact.
"""
import pathlib
import sys

REPO = pathlib.Path(__file__).resolve().parents[1]
SCRIPTS = REPO / 'scripts'

if str(SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SCRIPTS))


def _stub_matrix():
    """A deterministic 3-pane herdr sheet.

    Two panes carry an attribution flag so the page exercises all three
    attribution states: THIS SESSION, PROBABLE, and the plain status label.
    """
    return {
        'error': None,
        'area': {'x': 0, 'y': 0, 'width': 60, 'height': 30},
        'panes': [
            {'pane': 'wF:p1', 'label': 'Alpha', 'agent': 'jcode',
             'status': 'working', 'x': 0, 'y': 0, 'w': 20, 'h': 10,
             'cwd': '/tmp', 'title': 'fixture',
             'mine': True, 'attributed': False},
            {'pane': 'wF:p2', 'label': 'Beta', 'agent': 'jcode',
             'status': 'idle', 'x': 20, 'y': 0, 'w': 20, 'h': 10,
             'cwd': '/tmp', 'title': 'fixture',
             'mine': False, 'attributed': True},
            {'pane': 'wF:p3', 'label': 'Gamma', 'agent': 'codex',
             'status': 'idle', 'x': 0, 'y': 10, 'w': 20, 'h': 10,
             'cwd': '/tmp', 'title': 'fixture',
             'mine': False, 'attributed': False},
        ],
    }


def _stub_timeline():
    """One deterministic timeline entry, in the shape render_timeline wants."""
    return [{
        'ts': '2026-11-01T00:00:00Z', 'kind': 'commit', 'state': 'CONFIRMED',
        'title': 'fixture commit', 'detail': 'fixture detail', 'src': 'git',
    }]


def _stub_prompts(window_hours=None, limit=None, explicit=None,
                  full_sessions=None, filter_keywords=None):
    """Two operator prompts plus the provenance the page must render.

    The two source entries carry the two modes the page distinguishes:
    `whole record` and `keyword-filtered`. A fixture that only had one mode
    would let the "provenance declares whole vs filtered" check pass
    vacuously.

    The session ids are the two the generator already names in
    `build_session_walkthrough_html.py`, so the fixture puts nothing new into
    the repository. They must keep the shape
    `session_<word>_<digits>_<hex>`: the verifier's
    "prompt timeline lists no invented session" check matches that shape and
    fails on a page whose source list does not carry it.
    """
    whole = 'session_whale_1792443461926_63c75cba1e079de3'
    filtered = 'session_bird_1792275704969_4171e6d41f816287'
    prompts = [
        {'at': '2026-11-01T00:00:00Z', 'kind': 'operator',
         'text': 'build the walkthrough', 'chars': 21, 'session': whole},
        {'at': '2026-11-01T00:01:00Z', 'kind': 'auto',
         'text': 'tooling notice', 'chars': 13, 'session': whole},
    ]
    meta = {
        'sources': [
            {'session': whole, 'mode': 'whole record', 'prompts': 2,
             'last_write': '2026-11-01T00:01:00Z'},
            {'session': filtered, 'mode': 'keyword-filtered', 'kept': 1,
             'prompts': 5, 'skipped': 4,
             'last_write': '2026-11-01T00:02:00Z'},
        ],
        'last_prompt': '2026-11-01T00:01:00Z',
        'filter_keywords': ['walkthrough'],
    }
    return prompts, meta


def build_fixture_page(out_path):
    """Write a walkthrough page to `out_path` and return the path.

    The page is produced by the repository's real generator. The three live
    inputs are replaced for the duration of the build and restored
    afterwards, so importing this module has no lasting effect on the
    generator's behaviour for other callers.
    """
    import walkthrough_evidence as ev
    import build_session_walkthrough_html as builder
    import prompt_timeline as pt

    saved = {
        'herdr_matrix': ev.herdr_matrix,
        'build_timeline': ev.build_timeline,
        'operator_prompts': pt.operator_prompts,
        'builder_operator_prompts': builder._pt.operator_prompts,
        'out': builder.OUT,
    }
    try:
        ev.herdr_matrix = _stub_matrix
        ev.build_timeline = _stub_timeline
        pt.operator_prompts = _stub_prompts
        builder._pt.operator_prompts = _stub_prompts
        builder.OUT = pathlib.Path(out_path)
        builder.build()
    finally:
        ev.herdr_matrix = saved['herdr_matrix']
        ev.build_timeline = saved['build_timeline']
        pt.operator_prompts = saved['operator_prompts']
        builder._pt.operator_prompts = saved['builder_operator_prompts']
        builder.OUT = saved['out']
    return pathlib.Path(out_path)


def chrome_binary():
    """The Chrome/Edge binary the DOM verifier would use, or None.

    The DOM verifier has its own list; this mirrors it so a test can decide
    whether the browser leg is measurable here instead of finding out by
    watching a subprocess fail.
    """
    import os
    candidates = [os.environ.get('CHROME_BIN')] if os.environ.get('CHROME_BIN') else []
    candidates += [
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
        '/usr/bin/google-chrome',
        '/usr/bin/chromium',
        '/usr/bin/chromium-browser',
    ]
    for c in candidates:
        if c and pathlib.Path(c).exists():
            return c
    return None
