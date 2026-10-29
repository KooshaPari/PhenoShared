#!/usr/bin/env python3
"""Direct tests for the kit's authorized-scope guard.

Why this file exists
--------------------
`enforce_authorized_scope` is defined at `public_suite/worker.py:99` and is
referenced nowhere else in the kit, so no test called it by name. Its behaviour
was covered only indirectly, through the public-suite tests. That is the wrong
shape for a guard whose entire job is to refuse things: a guard that is never
called with a forbidden input is a guard nobody has seen refuse.

This file lives in the AUDIT repository, not in the kit, deliberately. Adding it
to the kit would change the kit tree, and the kit tree is pinned by
`recon/kit-input-manifest-20261029.tsv`. An audit instrument must be able to
measure its subject without altering it.

How it runs
-----------
    KIT_ROOT=/home/kooshapari/browser-qualification/20261028-enabled-kit \
      python3 -m pytest tests/test_authorized_scope.py -q

Every test SKIPS when the kit is not importable, so this does not break CI on a
machine that has no kit. A skip is honest: it says "not measured here", it does
not claim a pass.

Each rejection is paired with an acceptance, so a guard that refuses everything
fails just as loudly as one that refuses nothing.
"""
import importlib
import os
import sys

import pytest

KIT_ROOT = os.environ.get(
    'KIT_ROOT',
    '/home/kooshapari/browser-qualification/20261028-enabled-kit')


def _load_guard():
    """Import the kit's worker module, or skip if the kit is absent."""
    kit = KIT_ROOT
    if not os.path.isdir(kit):
        pytest.skip('kit root not present: %s' % kit, allow_module_level=True)
    for p in (kit, os.path.join(kit, 'public_suite')):
        if p not in sys.path:
            sys.path.insert(0, p)
    try:
        mod = importlib.import_module('public_suite.worker')
    except Exception as exc:                       # noqa: BLE001
        pytest.skip('cannot import the kit worker: %s' % exc,
                    allow_module_level=True)
    if not hasattr(mod, 'enforce_authorized_scope'):
        pytest.skip('kit worker has no enforce_authorized_scope',
                    allow_module_level=True)
    return mod.enforce_authorized_scope


guard = _load_guard()

FORM = {'id': 'form', 'site': 'https://httpbin.org/forms/post'}


# ---------------------------------------------------------------- acceptances
# If any of these start raising, the guard has become too strict and the granted
# task can no longer run. These are the positive controls.

@pytest.mark.parametrize('argv', [
    ['open', 'https://httpbin.org/forms/post'],
    ['fill', 'input[name=custname]', 'Ada'],
    ['check', 'input[value=cheese]'],
    ['click', 'button[type=submit]'],
    ['wait', '500'],
    ['focus', 'input[name=custtel]'],
    ['press', '1'],
    ['press', '8'],
    ['press', '3'],
    ['press', '0'],
])
def test_granted_commands_are_permitted(argv):
    guard(FORM, argv)          # must not raise


# ----------------------------------------------------------------- rejections
# Each of these must raise. A guard that lets any of them through is broken.

def test_unknown_task_id_is_refused():
    with pytest.raises(RuntimeError):
        guard({'id': 'todos', 'site': 'https://httpbin.org/'},
              ['open', 'https://httpbin.org/'])


def test_wrong_site_host_is_refused():
    with pytest.raises(RuntimeError):
        guard({'id': 'form', 'site': 'https://example.com/forms/post'},
              ['open', 'https://example.com/forms/post'])


def test_command_outside_allowlist_is_refused():
    with pytest.raises(RuntimeError):
        guard(FORM, ['eval', 'document.body.innerHTML="x"'])


def test_navigation_to_another_host_is_refused():
    with pytest.raises(RuntimeError):
        guard(FORM, ['open', 'https://example.com/'])


@pytest.mark.parametrize('key', ['Enter', 'Tab', '9', 'a', ''])
def test_press_keys_outside_the_granted_set_are_refused(key):
    # 'Enter' matters most: a bare Enter would submit the form early, which is
    # why every press key is checked rather than the verb alone.
    with pytest.raises(RuntimeError):
        guard(FORM, ['press', key])


@pytest.mark.parametrize('argv', [
    ['get', 'text', 'body'],
    ['screenshot', 'out.png'],
    ['capture', 'anything'],
])
def test_capture_commands_are_refused(argv):
    with pytest.raises(RuntimeError):
        guard(FORM, argv)


def test_localhost_target_is_refused():
    # SSRF-shaped input: the granted host is httpbin.org, never loopback.
    with pytest.raises(RuntimeError):
        guard(FORM, ['open', 'http://127.0.0.1:8080/forms/post'])


# ------------------------------------------------------------------ ordering
# The guard must refuse on the FIRST disqualifying property it meets, and must
# not be satisfiable by supplying a good verb with a bad target (or vice versa).

def test_good_verb_with_bad_target_still_refused():
    with pytest.raises(RuntimeError):
        guard(FORM, ['open', 'https://evil.example/forms/post'])


def test_bad_verb_with_good_target_still_refused():
    with pytest.raises(RuntimeError):
        guard(FORM, ['upload', 'https://httpbin.org/forms/post'])
