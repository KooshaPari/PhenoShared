#!/usr/bin/env python3
"""Contract tests for scripts/verify_walkthrough_dom.cjs.

Why these exist
---------------
This verifier drives a **real headless Chrome** over the walkthrough page and
sends **real mouse input** through the DevTools Protocol, so the click and the
drag are exercised by the browser's own event pipeline rather than by a
synthetic call. That is the only instrument in the repository that proves the
page's behaviour, not just its markup.

Before this file it had **no tests at all**. The hermetic sibling
(`verify_walkthrough_html.cjs`) was equally untested; that is covered in
`test_verify_walkthrough_html.py`.

The hard part is that this verifier needs a browser
----------------------------------------------------
`verify_walkthrough_dom.cjs` launches Chrome. Chrome is present on the
developer machine and absent on many CI boxes. Two rules follow, and both are
honoured here:

  * **A browser leg that cannot run must SKIP, never pass.** A skip says
    "not measured here". Reporting a browser test as passed on a machine
    with no browser would be a false claim about the page, and the O22
    coverage statement already had to be corrected once for counting a skip
    as a pass.

  * **The parts that need no browser must still run everywhere.** The
    verifier's own preflight -- does it refuse a missing file, does it refuse
    a missing browser, does it fail rather than pass when the page has no
    graph -- is testable without Chrome at all. Those controls run
    unconditionally, so a CI box with no browser still measures something
    real.

What is asserted
----------------
Layer 1: with a browser, the real page passes all 15 checks.
Layer 2: without a browser, the verifier fails **cleanly and loudly** rather
         than crashing with a stack trace or, worse, exiting 0.
Layer 3: the checks are not vacuous -- a page whose graph is broken is caught
         by the specific check that owns it, and a neutered verifier cannot
         report a pass.

Nothing here touches the operator's `~/Exports` artifact: the subject is the
fixture built by `tests/walkthrough_fixture.py`.
"""
import os
import pathlib
import re
import shutil
import subprocess

import pytest

from walkthrough_fixture import build_fixture_page, chrome_binary

REPO = pathlib.Path(__file__).resolve().parents[1]
VERIFIER = REPO / 'scripts' / 'verify_walkthrough_dom.cjs'

NODE = shutil.which('node')
pytestmark = pytest.mark.skipif(
    NODE is None,
    reason='node is not installed; the verifier under test is a Node script',
)


def run_verifier(page, verifier=VERIFIER, env=None, timeout=300):
    """Run the DOM verifier against a page file.

    Returns (returncode, failed_check_names, stdout, stderr).
    """
    e = dict(os.environ)
    if env:
        e.update(env)
    r = subprocess.run([NODE, str(verifier), str(page)],
                       capture_output=True, text=True, timeout=timeout, env=e)
    failed = []
    for line in r.stdout.splitlines():
        if line.startswith('FAIL '):
            failed.append(line[5:].strip())
    return r.returncode, failed, r.stdout, r.stderr


@pytest.fixture(scope='module')
def page(tmp_path_factory):
    """A real walkthrough page, built by the repository's own generator."""
    out = tmp_path_factory.mktemp('walkthrough-dom') / 'page.html'
    build_fixture_page(out)
    assert out.is_file() and out.stat().st_size > 1000, (
        'the fixture builder produced no usable page')
    return out


@pytest.fixture(scope='module')
def html(page):
    return page.read_text()


# ------------------------------------------------------------- layer 2
#
# The no-browser paths. These run everywhere, with or without Chrome.


def test_a_missing_page_is_refused_before_any_browser_launches(page, tmp_path):
    """A missing page must be refused, not silently graded as empty.

    This is checked BEFORE the browser lookup, so it runs on a machine with no
    Chrome at all -- which is the point: it must not depend on the browser.
    """
    missing = tmp_path / 'not-here.html'
    rc, failed, out, err = run_verifier(missing)
    assert rc != 0, 'a missing page was graded as a pass:\n' + out
    assert 'FAIL no such file' in err, (
        'the missing-file refusal was not reported:\nstdout=%r stderr=%r'
        % (out, err))


def test_a_missing_browser_is_refused_cleanly(page):
    """No Chrome must be a clean refusal, not a crash.

    This is the defect this file found. With `CHROME_BIN` pointed at a path
    that does not exist, the verifier used to spawn it and die with an
    unhandled `'error'` event -- a Node stack trace, no message about
    browsers, and a stack that points into Node internals rather than at
    anything the operator can act on.

    The failure has to name the browser it could not find. "it crashed" is
    not a diagnosis.
    """
    rc, failed, out, err = run_verifier(page, env={'CHROME_BIN': '/nonexistent'})
    assert rc != 0, 'a missing browser was graded as a pass:\n' + out
    combined = out + err
    assert 'Chrome' in combined or 'browser' in combined.lower(), (
        'the failure never mentions the browser:\nstdout=%r stderr=%r'
        % (out, err))
    assert 'Error: spawn' not in combined, (
        'the verifier crashed with an unhandled spawn error instead of '
        'refusing cleanly:\nstdout=%r stderr=%r' % (out, err))
    assert 'Unhandled' not in combined, (
        'the verifier died with an unhandled exception:\nstdout=%r stderr=%r'
        % (out, err))


def test_a_page_with_no_graph_is_not_a_pass(page, tmp_path):
    """A page that does not contain the graph must fail, not pass.

    The verifier's job is to prove the page works. If the page is empty,
    "no console errors" is trivially true and every other structural check
    should fail rather than be skipped.
    """
    blank = tmp_path / 'blank.html'
    blank.write_text('<html><body><p>not a walkthrough</p></body></html>')
    rc, failed, out, err = run_verifier(blank)
    assert rc != 0, 'a page with no graph was graded as a pass:\n' + out


# ------------------------------------------------------------- layer 1
#
# The browser leg. Skipped where there is no browser, never faked.


@pytest.mark.skipif(
    chrome_binary() is None,
    reason='no Chrome/Edge binary on this host; the browser leg is not '
           'measurable here (a skip is "not measured", never a pass)',
)
def test_the_dom_verifier_passes_the_real_fixture(page):
    """With a real browser, the real page passes every check."""
    rc, failed, out, err = run_verifier(page)
    assert rc == 0, ('the DOM verifier failed on the real fixture:\n'
                     + out + '\n' + err)
    assert failed == [], 'the DOM verifier reported failures:\n' + out
    assert 'DOM PASS' in out, out
    m = re.search(r'(\d+)/(\d+) checks passed', out)
    assert m, 'no summary line in the verifier output:\n' + out
    assert m.group(1) == m.group(2) == '15', (
        'the DOM verifier ran %s checks, not 15' % m.group(2))


@pytest.mark.skipif(
    chrome_binary() is None,
    reason='no Chrome/Edge binary on this host; the browser leg is not '
           'measurable here (a skip is "not measured", never a pass)',
)
def test_the_dom_verifier_reports_no_console_errors(page):
    """The page must load without a console error.

    A JS error in the page's inline script would leave the graph half
    rendered while the DOM still contained the elements the checks look for.
    """
    rc, failed, out, err = run_verifier(page)
    m = re.search(r'PASS no console errors\s+(.*)', out)
    assert m, 'the console-errors check did not report:\n' + out
    assert m.group(1).strip() == 'clean', (
        'the page logged console errors: %r' % m.group(1))


@pytest.mark.skipif(
    chrome_binary() is None,
    reason='no Chrome/Edge binary on this host; the browser leg is not '
           'measurable here (a skip is "not measured", never a pass)',
)
def test_a_page_whose_graph_is_broken_is_caught_by_the_right_check(page, html,
                                                                   tmp_path):
    """A broken graph must be caught by the check that owns it.

    The page's script is mutated so it renders no nodes at all. The DOM
    verifier must fail, and it must fail on the graph check -- not on some
    unrelated console error, which would be a different defect entirely.
    """
    anchor = "NODES.forEach(function (n) {\n    var g = el('g'"
    assert anchor in html, (
        'the page script no longer contains the node-rendering loop; this '
        'control is measuring nothing')
    mutated = html.replace(
        anchor, "NODES.slice(0, 0).forEach(function (n) {\n    var g = el('g'")
    assert mutated != html
    broken = tmp_path / 'broken.html'
    broken.write_text(mutated)

    rc, failed, out, err = run_verifier(broken)
    assert rc != 0, 'a page with no rendered graph was graded as a pass:\n' + out
    assert any('graph rendered nodes' in f for f in failed), (
        'the broken graph was caught by the wrong check: %r' % failed)


@pytest.mark.skipif(
    chrome_binary() is None,
    reason='no Chrome/Edge binary on this host; the browser leg is not '
           'measurable here (a skip is "not measured", never a pass)',
)
def test_a_neutered_dom_verifier_cannot_report_a_pass(page, tmp_path):
    """A DOM verifier whose failure collection was emptied must be caught.

    Without this, a DOM verifier that always reported "DOM PASS 15/15" would
    be indistinguishable from the real one by any test that only looked at
    its summary.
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
    assert rc == 0, ('the neutered verifier did not exit 0; the mutation no '
                     'longer means what this control assumes:\n' + out + err)
    assert 'DOM PASS' in out, out
    assert 'CONTRACT PASS' not in out, out
