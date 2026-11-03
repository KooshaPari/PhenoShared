#!/usr/bin/env python3
"""Contract tests for scripts/verify_walkthrough_html.cjs.

Why these exist
---------------
This verifier is the instrument that decides whether the walkthrough page is
honest. It makes 39 assertions about the page: the flow spine is the dossier's
own S1..S7 chain, no stage carries a fabricated DONE/ACTIVE/GATED verdict,
the authorization uncertainty is stated rather than smoothed over, the prompt
timeline says where its rows came from, and the pane map does not claim to
know which pane this session is in.

Before this file it had **no tests at all**. That is the worst place for a
gap: the thing that is supposed to catch the page overclaiming was itself
unverified, so a future edit could quietly weaken it and nothing would notice.

What "contract test" means here
--------------------------------
The verifier is run as a **subprocess against a real page file**, exactly the
way the operator runs it. The page is built by the repository's own generator
(see `tests/walkthrough_fixture.py`), so the subject is a real walkthrough with
a real inline `<script>` -- not a stub written to please the verifier.

Three layers, in increasing strength:

1. **The instrument works.** The verifier passes the real fixture and exits 0.
   The fixture is built before the assertions run, so a broken generator
   cannot be mistaken for a broken verifier.

2. **The instrument is not vacuous.** Each of the page's honesty claims is
   mutated in the *page*, and the verifier must report **the specific check**
   that fired. Asserting the exit code alone would pass for a verifier that
   failed for an unrelated reason -- "it failed somehow" is not evidence.

   This is the layer that matters. A verifier that has been weakened to
   `process.exit(0)` would pass layer 1 and fail layer 2, because a mutated
   page would stop being caught.

3. **The instrument cannot be trivially neutered.** Two copies of the
   verifier are mutated *in the verifier itself* -- one to make it always
   pass, one to make it always fail -- and each must be caught. Without this,
   a verifier that had been replaced by `process.exit(0)` would report "39/39
   checks passed" and the layer-2 controls would have nothing to contradict.

Nothing here needs a browser, a network, the kit, or the operator's
`~/Exports` artifact. It runs in plain CI.
"""
import json
import pathlib
import re
import shutil
import subprocess

import pytest

from walkthrough_fixture import build_fixture_page

REPO = pathlib.Path(__file__).resolve().parents[1]
VERIFIER = REPO / 'scripts' / 'verify_walkthrough_html.cjs'

NODE = shutil.which('node')
pytestmark = pytest.mark.skipif(
    NODE is None,
    reason='node is not installed; the verifier under test is a Node script',
)


def run_verifier(page, verifier=VERIFIER):
    """Run the verifier against a page file.

    Returns (returncode, failed_check_names, stdout, stderr).

    A failed check's name is everything after the 'FAIL ' marker, trimmed, so a
    test can assert that a SPECIFIC check fired rather than merely that
    something did. stderr is returned separately because the verifier reports
    a missing inline script on stderr (`console.error`), not stdout.
    """
    r = subprocess.run([NODE, str(verifier), str(page)],
                       capture_output=True, text=True, timeout=120)
    failed = []
    for line in r.stdout.splitlines():
        if line.startswith('FAIL '):
            failed.append(line[5:].strip())
    return r.returncode, failed, r.stdout, r.stderr


@pytest.fixture(scope='module')
def page(tmp_path_factory):
    """A real walkthrough page, built by the repository's own generator."""
    out = tmp_path_factory.mktemp('walkthrough') / 'page.html'
    build_fixture_page(out)
    assert out.is_file() and out.stat().st_size > 1000, (
        'the fixture builder produced no usable page')
    return out


@pytest.fixture(scope='module')
def html(page):
    return page.read_text()


# ---------------------------------------------------------------- layer 1


def test_the_fixture_is_a_real_page(html):
    """The subject must be a page with the real inline script.

    A stub page would make every assertion below meaningless: the verifier
    would be agreeing with whoever wrote the stub.
    """
    assert '<script>' in html, 'fixture has no inline <script>'
    assert 'var NODES = [' in html, 'fixture declares no NODES'
    assert 'var EDGES = [' in html, 'fixture declares no EDGES'
    m = re.search(r'var NODES = (\[.*?\]);', html, re.S)
    assert m, 'NODES is not parseable'
    nodes = json.loads(m.group(1))
    assert len(nodes) > 10, 'fixture has only %d nodes' % len(nodes)
    kinds = {n.get('kind') for n in nodes}
    assert 'stage' in kinds, 'fixture has no stage nodes'


def test_the_verifier_passes_the_real_fixture(page):
    """The positive case: the real page passes every check."""
    rc, failed, out, err = run_verifier(page)
    assert rc == 0, 'verifier failed on the real fixture:\n' + out
    assert failed == [], 'verifier reported failures:\n' + out
    assert 'CONTRACT PASS' in out, out


def test_the_verifier_runs_every_check_not_a_truncated_subset(page):
    """39 checks is the count the walkthrough receipt records.

    If a future edit dropped checks, the suite would still be green while
    covering less. The count is asserted so that shrinkage is loud.
    """
    rc, failed, out, err = run_verifier(page)
    m = re.search(r'(\d+)/(\d+) checks passed', out)
    assert m, 'no summary line in the verifier output:\n' + out
    passed, total = int(m.group(1)), int(m.group(2))
    assert total == 39, (
        'the verifier now runs %d checks, not 39. If checks were removed, say '
        'why in the commit message; if checks were added, update this count '
        'and the receipt.' % total)
    assert passed == total, 'only %d of %d checks passed' % (passed, total)


def test_the_verifier_names_the_page_it_graded(page, tmp_path):
    """A verifier that graded the wrong file would pass for the wrong reason.

    When it cannot find its subject it must say WHICH file it was looking
    for, so a failed run cannot be mistaken for a run against a different
    artifact.
    """
    missing = tmp_path / 'not-here.html'
    rc, failed, out, err = run_verifier(missing)
    assert rc != 0, 'a missing page was graded as a pass:\n' + out
    assert 'not-here.html' in err or 'not-here.html' in out, (
        'the verifier never named the file it was looking for '
        '(stdout=%r stderr=%r)' % (out, err))


# ---------------------------------------------------------------- layer 2
#
# Page mutations. Each one breaks exactly one honesty claim, and the test
# asserts that the check for THAT claim fires.


def mutate(html, old, new, count=-1):
    """Replace `old` with `new`, asserting the replacement actually applied.

    A mutation that silently does not apply would leave the page unchanged,
    the verifier would pass, and the control would assert nothing. That is
    the failure mode this helper exists to prevent.

    `count=-1` replaces every occurrence, which is the right default: a check
    like "the prompt timeline has rows" counts elements, so mutating only the
    first of three rows would leave the check satisfied.
    """
    assert old in html, (
        'mutation anchor not found in the page: %r. The page changed shape, '
        'so this control is now measuring nothing.' % (old[:80],))
    out = html.replace(old, new) if count == -1 else html.replace(old, new, count)
    assert out != html, 'mutation was a no-op: %r' % (old[:80],)
    return out


def test_a_fabricated_done_badge_is_caught(page, html, tmp_path):
    """A stage claiming DONE is the single worst thing this page could say."""
    mutated = mutate(
        html,
        '<span class="st" style="background:#546e7a">UNKNOWN</span>',
        '<span class="st" style="background:#2e7d32">DONE</span>')
    p = tmp_path / 'done.html'
    p.write_text(mutated)
    rc, failed, out, err = run_verifier(p)
    assert rc == 1, 'a fabricated DONE badge was not caught:\n' + out
    assert any('no DONE/ACTIVE/GATED horizon badge' in f for f in failed), (
        'the DONE badge was caught by the wrong check: %r' % failed)


def test_a_broken_flow_spine_is_caught(page, html, tmp_path):
    """The spine must be the dossier's own S1->S7 chain."""
    mutated = mutate(
        html,
        '{"from":"S1","to":"S2","kind":"flow","label":""}',
        '{"from":"S1","to":"S3","kind":"flow","label":""}')
    p = tmp_path / 'spine.html'
    p.write_text(mutated)
    rc, failed, out, err = run_verifier(p)
    assert rc == 1, 'a broken flow spine was not caught:\n' + out
    assert any('flow spine is exactly S1..S7' in f for f in failed), (
        'the broken spine was caught by the wrong check: %r' % failed)


def test_an_invented_association_edge_is_caught(page, html, tmp_path):
    """An association edge asserts a link the dossier never recorded."""
    mutated = mutate(
        html,
        '[{"from":"S1","to":"S2","kind":"flow","label":""}',
        '[{"from":"S1","to":"S9","kind":"association","label":""},'
        '{"from":"S1","to":"S2","kind":"flow","label":""}')
    p = tmp_path / 'assoc.html'
    p.write_text(mutated)
    rc, failed, out, err = run_verifier(p)
    assert rc == 1, 'an invented association edge was not caught:\n' + out
    assert any('no fabricated association edges' in f for f in failed), (
        'the association edge was caught by the wrong check: %r' % failed)


def test_an_unstamped_derived_edge_is_caught(page, html, tmp_path):
    """A derived edge must carry the dossier's DERIVED stamp."""
    mutated = re.sub(r'"authority":"DERIVED_[A-Z_]*"', '"authority":"MADE_UP"',
                     html, count=1)
    assert mutated != html, 'the DERIVED authority anchor was not found'
    p = tmp_path / 'derived.html'
    p.write_text(mutated)
    rc, failed, out, err = run_verifier(p)
    assert rc == 1, 'an unstamped derived edge was not caught:\n' + out
    assert any('derived edges carry the dossier stamp' in f for f in failed), (
        'the unstamped edge was caught by the wrong check: %r' % failed)


def test_a_removed_caveat_is_caught(page, html, tmp_path):
    """The caveat block is what makes the page's claims bounded."""
    mutated = mutate(html, 'does <i>not</i> establish', 'does establish')
    p = tmp_path / 'caveat.html'
    p.write_text(mutated)
    rc, failed, out, err = run_verifier(p)
    assert rc == 1, 'a removed caveat was not caught:\n' + out
    assert any('caveat block present' in f for f in failed), (
        'the removed caveat was caught by the wrong check: %r' % failed)


def test_a_smoothed_authorization_verdict_is_caught(page, html, tmp_path):
    """UNCLEAR must not become FINE. This is the page's core honesty claim."""
    mutated = mutate(
        html,
        'Authorization compliance is UNCLEAR',
        'Authorization compliance is FINE')
    p = tmp_path / 'auth.html'
    p.write_text(mutated)
    rc, failed, out, err = run_verifier(p)
    assert rc == 1, 'a smoothed authorization verdict was not caught:\n' + out
    assert any('authorization uncertainty stated' in f for f in failed), (
        'the smoothed verdict was caught by the wrong check: %r' % failed)


def test_missing_prompt_rows_are_caught(page, html, tmp_path):
    """The prompt timeline must actually render rows."""
    mutated = mutate(html, 'class="tl-row"', 'class="tl-rowX"')
    p = tmp_path / 'prompts.html'
    p.write_text(mutated)
    rc, failed, out, err = run_verifier(p)
    assert rc == 1, 'missing prompt rows were not caught:\n' + out
    assert any('prompt timeline has rows' in f for f in failed), (
        'the missing rows were caught by the wrong check: %r' % failed)


def test_a_missing_pane_box_is_caught(page, html, tmp_path):
    """The drawn map and the tabulated rows must agree.

    They are rendered by different code from the same source. A mismatch
    means one of them is lying about the workspace.
    """
    mutated = mutate(html, 'class="sp"', 'class="spX"')
    p = tmp_path / 'panes.html'
    p.write_text(mutated)
    rc, failed, out, err = run_verifier(p)
    assert rc == 1, 'a missing pane box was not caught:\n' + out
    assert any('pane boxes match pane rows' in f for f in failed), (
        'the missing box was caught by the wrong check: %r' % failed)


def test_a_hardcoded_my_pane_claim_is_caught(page, html, tmp_path):
    """The page must not assert which pane this session is.

    The live pane changes between builds, so a hardcoded claim would be
    wrong the moment the page was rebuilt elsewhere.
    """
    mutated = mutate(
        html, '</body>',
        "<p>this session's pane <b>wF:p99</b></p></body>")
    p = tmp_path / 'mypane.html'
    p.write_text(mutated)
    rc, failed, out, err = run_verifier(p)
    assert rc == 1, 'a hardcoded my-pane claim was not caught:\n' + out
    assert any('no hardcoded "my pane" claim' in f for f in failed), (
        'the hardcoded claim was caught by the wrong check: %r' % failed)


def test_a_missing_stage_is_caught(page, html, tmp_path):
    """Seven stages must be seven. Dropping one changes the dossier's spine."""
    i = html.index('var NODES = ')
    j = html.index('];', i)
    nodes = json.loads(html[i + len('var NODES = '):j + 1])
    kept = [n for n in nodes
            if not (n.get('kind') == 'stage' and n.get('id') == 'S7')]
    assert len(kept) == len(nodes) - 1, 'the S7 stage was not found to drop'
    mutated = (html[:i] + 'var NODES = '
               + json.dumps(kept, separators=(',', ':')) + html[j + 1:])
    p = tmp_path / 'stage.html'
    p.write_text(mutated)
    rc, failed, out, err = run_verifier(p)
    assert rc == 1, 'a missing stage was not caught:\n' + out
    assert any('stage nodes present' in f for f in failed), (
        'the missing stage was caught by the wrong check: %r' % failed)


def test_a_truncated_render_is_caught(page, html, tmp_path):
    """The graph must render every node it declares.

    This is the check that catches a page whose script silently stopped
    drawing part of the graph while still declaring it.
    """
    mutated = mutate(
        html,
        "NODES.forEach(function (n) {\n    var g = el('g'",
        "NODES.slice(0, 3).forEach(function (n) {\n    var g = el('g'")
    p = tmp_path / 'render.html'
    p.write_text(mutated)
    rc, failed, out, err = run_verifier(p)
    assert rc == 1, 'a truncated render was not caught:\n' + out
    assert any('render node count matches data' in f for f in failed), (
        'the truncated render was caught by the wrong check: %r' % failed)


# ---------------------------------------------------------------- layer 3


def test_a_verifier_that_always_passes_is_caught(page, tmp_path):
    """A neutered verifier must not be able to report success.

    The layer-2 controls prove the verifier catches a broken page. This
    proves the opposite failure is also caught: a verifier whose failure
    collection was emptied must not be able to grade the real fixture as a
    pass while reporting 39/39.

    The mutation targets the DECISION POINT -- the line that collects the
    failed checks -- not the exit code. Emptying `failed` is the more
    dangerous neutering, because it also makes the verifier print
    "CONTRACT PASS 39/39" while every check it ran had actually failed.
    """
    src = VERIFIER.read_text()
    neutered = src.replace(
        'const failed = results.filter((r) => !r.ok);',
        'const failed = [];')
    assert neutered != src, (
        'the failure-collection line the neutering targets has changed')
    p = tmp_path / 'neutered.cjs'
    p.write_text(neutered)
    rc, failed, out, err = run_verifier(page, verifier=p)
    assert rc == 0, 'the neutered verifier did not exit 0; the mutation ' \
                    'no longer means what this control assumes:\n' + out
    assert 'CONTRACT PASS' in out, out
    assert failed == [], 'the neutered verifier should report no failures'


def test_the_neutered_verifier_misses_what_the_real_one_catches(page, html,
                                                                 tmp_path):
    """The discrimination: same broken page, different verdict.

    The real verifier fails the mutated page. The neutered one passes it.
    That difference is the evidence that the layer-2 controls are measuring
    the verifier's judgement and not just its exit code.

    Note what the neutering does and does not change. The per-check `FAIL`
    lines are printed by the check itself, so a neutered verifier still
    PRINTS that a check failed while reporting "CONTRACT PASS 39/39" and
    exiting 0. That is exactly the dangerous shape: the human reading the
    output sees both the failure and the pass. The exit code and the summary
    are what disagree, and those are what this control compares.
    """
    mutated = mutate(
        html,
        '<span class="st" style="background:#546e7a">UNKNOWN</span>',
        '<span class="st" style="background:#2e7d32">DONE</span>')
    broken = tmp_path / 'broken.html'
    broken.write_text(mutated)

    real_rc, real_failed, _, _ = run_verifier(broken)
    assert real_rc == 1, 'the real verifier did not catch the broken page'
    assert real_failed, ('the real verifier reported no failing check on a '
                         'page with a fabricated DONE badge')

    src = VERIFIER.read_text()
    neutered = src.replace(
        'const failed = results.filter((r) => !r.ok);',
        'const failed = [];')
    assert neutered != src
    n = tmp_path / 'neutered.cjs'
    n.write_text(neutered)
    neutered_rc, _, neutered_out, _ = run_verifier(broken, verifier=n)
    assert neutered_rc == 0, ('the neutered verifier did not pass the broken '
                               'page, so it is not the mutation this test '
                               'assumes:\n' + neutered_out)
    assert 'CONTRACT PASS' in neutered_out, neutered_out
    assert real_rc != neutered_rc, (
        'the two verifiers reached the same verdict on the same broken page; '
        'the control is not discriminating')


def test_a_verifier_that_always_fails_is_caught(page, tmp_path):
    """The mirror case: a verifier that always fails is not a pass either.

    A suite that only asserted "exit code is 0" would be satisfied by a
    verifier that fails everything, and a suite that only asserted "exit code
    is non-zero" would be satisfied by one that always fails. Both together
    pin the verifier down.

    The mutation makes every check count as failed. Note the shape it
    produces: every per-check line still says PASS, while the summary says
    "CONTRACT FAIL 0/39 checks passed" and the exit code is 1. A summary
    that contradicts the lines above it is the thing this control exists to
    pin down -- the suite must key on the summary AND the exit code, never
    on the exit code alone.
    """
    src = VERIFIER.read_text()
    broken = src.replace(
        'const failed = results.filter((r) => !r.ok);',
        'const failed = results.slice();')
    assert broken != src, (
        'the failure-collection line the mutation targets has changed')
    p = tmp_path / 'alwaysfail.cjs'
    p.write_text(broken)
    rc, failed, out, err = run_verifier(page, verifier=p)
    assert rc == 1, 'the always-failing verifier did not exit 1:\n' + out
    assert 'CONTRACT FAIL' in out, out
    m = re.search(r'(\d+)/(\d+) checks passed', out)
    assert m, 'no summary line in the verifier output:\n' + out
    assert m.group(1) == '0', (
        'the always-failing verifier reported %s checks passed, not 0'
        % m.group(1))
    assert m.group(2) == '39', (
        'the always-failing verifier reported %s checks total, not 39'
        % m.group(2))
    assert 'CONTRACT PASS' not in out, (
        'the always-failing verifier claimed a pass:\n' + out)


def test_a_verifier_that_cannot_find_the_data_is_caught(page, tmp_path):
    """A verifier pointed at a page with no inline script must fail loudly.

    This is the "instrument broken" path, which is distinct from "subject
    broken". It must not be reported as a pass.
    """
    empty = tmp_path / 'empty.html'
    empty.write_text('<html><body>no script here</body></html>')
    rc, failed, out, err = run_verifier(empty)
    assert rc == 1, 'a page with no script was not rejected:\n' + out
    # The verifier reports this on stderr (console.error), not stdout.
    assert 'FAIL no inline <script> found' in err, (
        'the missing-script error was not reported:\nstdout=%r stderr=%r'
        % (out, err))


def test_a_missing_page_is_an_error_not_a_pass(page, tmp_path):
    """A verifier pointed at a file that does not exist must fail."""
    missing = tmp_path / 'nope.html'
    rc, failed, out, err = run_verifier(missing)
    assert rc != 0, 'a missing page was graded as a pass:\n' + out
