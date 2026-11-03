#!/usr/bin/env python3
"""pytest wrapper for scripts/o03_wrong_target_control.py.

Thin by design: the controls live in the script, which must run against the
kit's own interpreter with no third-party dependencies. This file calls the
single `run_controls()` and parametrises over the results, so there is one
definition of each refusal and CI runs the same code the host runs.

Skips cleanly when the kit is absent. A skip says "not measured here", not
"passed".
"""
import importlib.util
import os
import pathlib

import pytest

REPO = pathlib.Path(__file__).resolve().parents[1]
HARNESS = REPO / "scripts" / "o03_wrong_target_control.py"
KIT_ROOT = pathlib.Path(os.environ.get(
    "KIT_ROOT", "/home/kooshapari/browser-qualification/20261028-enabled-kit"))
WORKER = KIT_ROOT / "public_suite" / "worker.py"

pytestmark = pytest.mark.skipif(
    not WORKER.is_file(),
    reason=f"kit worker not present at {WORKER}; set KIT_ROOT to the kit path",
)

# `skipif` suppresses the TESTS; the controls run at import so they can be
# parametrised, which is before any marker is consulted. Without this explicit
# module-level skip an absent kit raised SystemExit and pytest reported
# INTERNALERROR -- a missing subject reported as a broken harness.
if not WORKER.is_file():
    pytest.skip(
        f"kit worker not present at {WORKER}; set KIT_ROOT to the kit path",
        allow_module_level=True,
    )


def _load_harness():
    spec = importlib.util.spec_from_file_location("o03_wrong_target_control",
                                                  HARNESS)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


h = _load_harness()

RESULTS = h.run_controls()
NAMES = [r[0] for r in RESULTS]


def test_the_control_harness_measured_something():
    assert RESULTS, "run_controls() returned no results"


def test_every_control_is_exercised():
    assert len(RESULTS) >= 13, (
        "expected at least 13 controls, got %d: %r" % (len(RESULTS), NAMES))


@pytest.mark.parametrize("name,ok,detail", RESULTS, ids=NAMES)
def test_control_passes(name, ok, detail):
    assert ok, "%s -- %s" % (name, detail)


def test_the_wrong_target_refusals_are_actually_present():
    """The refusal cases must stay under measurement.

    Deleting them would leave the suite green: the accept cases would still
    pass and the suite would claim the wrong-target guard is qualified while
    nothing checks it.
    """
    joined = " | ".join(NAMES)
    for required in ("navigation to a wrong TARGET host is refused",
                     "navigation to an attacker lookalike host is refused",
                     "a task outside the granted authority is refused",
                     "the granted navigation is accepted"):
        assert required in joined, (
            "the %r control is missing: %r" % (required, NAMES))
