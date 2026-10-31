#!/usr/bin/env python3
"""pytest wrapper for scripts/task_verifier_controls.py.

Why this file is thin
---------------------
The control cases live in `scripts/task_verifier_controls.py`, which must run with
**no third-party dependencies** — installing pytest into the kit's virtualenv
would change the tree pinned by `kit-input-manifest-20261029.tsv` and break the
manifest MATCH. The instrument must not damage its subject.

An earlier version of this file re-implemented every case in pytest style. That
was a mistake: two parallel implementations of the same controls can drift, and
the drift would be invisible because both would be green independently. This
version parametrises over the single CASES list, so there is exactly one
definition of each control and CI runs the same code the host runs.

Skips cleanly when the kit is not present, so CI on a machine without the kit
does not fail. A skip is honest: it says "not measured here", not "passed".
"""
import importlib.util
import os
import pathlib
import sys

import pytest

REPO = pathlib.Path(__file__).resolve().parents[1]
HARNESS = REPO / "scripts" / "task_verifier_controls.py"
KIT_ROOT = pathlib.Path(os.environ.get(
    "KIT_ROOT", "/home/kooshapari/browser-qualification/20261028-enabled-kit"))

pytestmark = pytest.mark.skipif(
    not (KIT_ROOT / "public_suite" / "verifier.py").is_file(),
    reason=f"kit verifier not present under {KIT_ROOT}; set KIT_ROOT to the kit path",
)


def _load_harness():
    spec = importlib.util.spec_from_file_location("task_verifier_controls", HARNESS)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


h = _load_harness()


@pytest.fixture(scope="module")
def env():
    """The kit verifier module plus the task table, loaded once."""
    return h.load_verifier(), h.load_tasks()


def test_harness_covers_every_task_in_the_task_set(env):
    """A control set that misses a task would report a false all-green."""
    _, tasks = env
    covered = set()
    for name, _fn in h.CASES:
        for task_id in tasks:
            if task_id in name or task_id.replace("_", " ") in name:
                covered.add(task_id)
    # The iframe/download controls name their task's stages, not its id, so map
    # them explicitly rather than pretending the naming covers it.
    if any("iframe" in n or "download" in n for n, _ in h.CASES):
        covered.add("file_iframe")
    missing = set(tasks) - covered
    assert not missing, f"no control exercises: {sorted(missing)}"


@pytest.mark.parametrize("name,case", h.CASES, ids=[n for n, _ in h.CASES])
def test_control(case, env, name):
    verifier, tasks = env
    case(verifier, tasks)


def test_control_count_is_not_silently_shrinking():
    """Guard against a control being deleted to make the suite green."""
    assert len(h.CASES) >= 38, (
        f"only {len(h.CASES)} controls remain (expected at least 38). "
        "Deleting a control is how a weakened verifier passes review.")
