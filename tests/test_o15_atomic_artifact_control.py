#!/usr/bin/env python3
"""pytest wrapper for scripts/o15_atomic_artifact_control.py.

Thin on purpose: the controls live in the script, which must run with the
kit's own interpreter and no third-party dependencies. Installing pytest into
that virtualenv would change the tree pinned by
`kit-input-manifest-20261029.tsv` and break the manifest MATCH. This file calls
the single `run_controls()` and parametrises over its results, so there is one
definition of each property and CI runs the same code the host runs.

Skips cleanly when the kit is absent. A skip is honest: it says "not measured
here", not "passed".
"""
import importlib.util
import os
import pathlib

import pytest

REPO = pathlib.Path(__file__).resolve().parents[1]
HARNESS = REPO / "scripts" / "o15_atomic_artifact_control.py"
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
# INTERNALERROR, which reads as a broken harness rather than a missing subject.
if not WORKER.is_file():
    pytest.skip(
        f"kit worker not present at {WORKER}; set KIT_ROOT to the kit path",
        allow_module_level=True,
    )


def _load_harness():
    spec = importlib.util.spec_from_file_location("o15_atomic_artifact_control",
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
    assert len(RESULTS) >= 7, (
        "expected at least 7 controls, got %d: %r" % (len(RESULTS), NAMES))


@pytest.mark.parametrize("name,ok,detail", RESULTS, ids=NAMES)
def test_control_passes(name, ok, detail):
    assert ok, "%s -- %s" % (name, detail)


def test_the_atomicity_and_durability_controls_are_present():
    """Both halves of "atomic durable artifact" must stay under measurement.

    Delete either and the remaining controls still pass, so the suite would go
    green while claiming a property nobody checks.
    """
    joined = " | ".join(NAMES)
    for required in ("a crash at the real rename leaves the old artifact intact",
                     "DISCRIMINATION: a crash during a naive write corrupts it",
                     "durability gap pinned: the kit never calls fsync"):
        assert required in joined, (
            "the %r control is missing: %r" % (required, NAMES))
