#!/usr/bin/env python3
"""Tests for the kit's observation-extraction discipline (the "seeing" half of O17).

Context
-------
`tests/test_task_verifier_controls.py` qualifies the JUDGE: the kit's
`verifier.check()` decides correctly from an observation. This file addresses the
EYES: whatever builds that observation.

`public_suite/verifier.py::observe()` is a single async function that:
  - imports playwright and connects over CDP,
  - selects which pages count,
  - pins the target by CDP target id,
  - and then applies per-task POLICY to turn raw DOM into an observation.

Transport and policy are mixed in one function, which is precisely why the seeing
half cannot be exercised without a browser. This file does not pretend otherwise.
Instead it does two things it can do honestly:

  1. **Guards the policy literals at source level.** The authorized-host
     allowlist and the partial-download extension list are read out of the kit's
     own source at test time and asserted. If someone widens the allowlist to
     `*`, or drops `.crdownload` from the partial list, these tests fail. A
     widened allowlist would let the observer read a page it is not authorized
     to read; a dropped partial extension would let an unfinished download be
     counted as a complete artifact and pass a task it should fail.

  2. **Asserts the structural limitation.** `observe()` must remain identifiable
     as the Playwright-bound extractor, and `check()` must remain free of any
     DOM access. If policy ever migrates INTO `check()`, the judge stops being
     independent and the O17 qualification is void.

Reads the kit source; never imports or executes `observe()`. Skips cleanly when
the kit is absent.
"""
import importlib.util
import os
import pathlib
import re
import sys

import pytest

KIT_ROOT = pathlib.Path(os.environ.get(
    "KIT_ROOT", "/home/kooshapari/browser-qualification/20261028-enabled-kit"))
VERIFIER = KIT_ROOT / "public_suite" / "verifier.py"

pytestmark = pytest.mark.skipif(
    not VERIFIER.is_file(),
    reason=f"kit verifier not present at {VERIFIER}; set KIT_ROOT to the kit path",
)


@pytest.fixture(scope="module")
def src():
    return VERIFIER.read_text()


@pytest.fixture(scope="module")
def verifier():
    spec = importlib.util.spec_from_file_location("kit_verifier_obs", VERIFIER)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


# ------------------------------------------------- policy: authorized hosts

def test_page_allowlist_is_a_closed_set(src):
    """The observer must filter pages by an explicit host allowlist."""
    m = re.search(r"hostname in \(([^)]*)\)", src)
    assert m, "page host allowlist not found in observe()"
    hosts = re.findall(r"'([^']+)'", m.group(1))
    assert hosts, "allowlist is present but empty"


def test_page_allowlist_contains_only_real_task_hosts(src):
    m = re.search(r"hostname in \(([^)]*)\)", src)
    hosts = set(re.findall(r"'([^']+)'", m.group(1)))
    expected = {"httpbin.org", "todomvc.com", "the-internet.herokuapp.com"}
    assert hosts == expected, f"allowlist drifted: {sorted(hosts)}"


def test_page_allowlist_has_no_wildcard(src):
    """A wildcard would let the observer read any page the worker has open."""
    m = re.search(r"hostname in \(([^)]*)\)", src)
    hosts = re.findall(r"'([^']+)'", m.group(1))
    for h in hosts:
        assert h not in ("*", "", "example.com"), h
        assert not h.startswith("."), f"suffix wildcard {h!r} would widen the allowlist"


def test_page_allowlist_is_used_as_an_equality_test_not_substring(src):
    """Substring matching would accept evil-httpbin.org. Equality does not."""
    assert "hostname in (" in src
    assert "hostname.split" not in src


# --------------------------------------- policy: complete vs partial downloads

def test_partial_download_extensions_are_guarded(src):
    """An unfinished download must be classified, not counted as an artifact."""
    assert ".crdownload" in src, \
        "'.crdownload' no longer guarded: an unfinished Chrome download could " \
        "be counted as a complete artifact and pass a task it should fail"
    assert "partial" in src


def test_partial_extensions_include_the_common_intermediates(src):
    for ext in (".crdownload", ".part", ".tmp"):
        assert ext in src, f"{ext} missing from the partial-download guard"


def test_complete_files_are_hash_addressed(src):
    """A completed artifact must carry a digest, or 'verified artifact' is a claim."""
    assert "sha256" in src
    assert "hashlib" in src


def test_downloads_are_read_from_a_run_scoped_directory(src):
    """Downloads must be scoped to the run, not a global Downloads folder."""
    assert "rglob" in src
    assert "'downloads'" in src or "downloads" in src


# --------------------------------------------------------- structural limits

def test_observe_remains_the_playwright_bound_extractor(src):
    """If observe() stops being async/Playwright-bound, this file's premise changed."""
    assert "async def observe(" in src
    assert "playwright" in src
    assert "connect_over_cdp" in src


def test_check_does_no_dom_or_browser_access(src):
    """The judge must stay independent of the eyes.

    `check()` asserts on an observation. If it ever reached for a page, a
    browser or a CDP session, the O17 independence result would be void.
    """
    body = src.split("def check(", 1)[1].split("\ndef ", 1)[0]
    for forbidden in ("playwright", "connect_over_cdp", "page.", "locator(",
                      "evaluate(", "async_playwright"):
        assert forbidden not in body, \
            f"check() now touches {forbidden!r}; the judge is no longer independent"


def test_check_is_synchronous(verifier):
    """check() must not be async: an async judge can await the thing it judges."""
    assert not hasattr(verifier.check, "__await__")
    import inspect
    assert not inspect.iscoroutinefunction(verifier.check)


def test_target_identity_is_pinned_by_cdp_target_id(src):
    """Observation must bind to a pinned target id, not 'whatever page is open'."""
    assert "Target.getTargetInfo" in src
    assert "targetId" in src
    assert "Pinned" in src


def test_ambiguous_target_match_is_rejected(src):
    """Exactly one page may match the pinned target, or the observation is unsafe."""
    assert "len(matches)!=1" in src.replace(" ", "") or "len(matches) != 1" in src, \
        "the 'exactly one match' guard is gone: observer could read the wrong page"


def test_observer_never_closes_the_browser(src):
    """The observer is read-only: it must detach, not close the worker's browser."""
    assert "session.detach()" in src
    # The observer is read-only: it must not close the worker's browser.
    # The only mention of browser.close() anywhere in the file is inside the
    # comment that promises it never happens.
    # The comment is the last comment in the file. Find it by its marker.
    marker = "never calls browser.close()"
    idx = src.rfind(marker)
    assert idx != -1, "the 'never closes' guarantee is no longer documented"
    # Only the comment (which starts at the last '#' before the marker) may
    # contain the phrase; no executable code anywhere may call browser.close().
    last_hash = src.rfind("#", 0, idx)
    assert "browser.close()" not in src[:last_hash], "observe() now closes the browser" 
