#!/usr/bin/env python3
"""pytest wrapper for scripts/o03_refusal_control.py.

Why this file is thin
---------------------
The controls live in `scripts/o03_refusal_control.py`, which must run with no
third-party dependencies: it exercises the kit's real `broker.py` in the kit's
own interpreter, and installing pytest into that virtualenv would change the
tree pinned by `kit-input-manifest-20261029.tsv` and break the manifest MATCH.
The instrument must not damage its subject.

So this file does not re-implement any control. It calls the single
`run_controls()` and parametrises over the results, which means there is
exactly one definition of each refusal and CI runs the same code the host runs.

Skips cleanly when the kit is not present. A skip is honest: it says "not
measured here", not "passed". Counting a skip as a pass is the specific error
this repo has already corrected once (see the O22 coverage statement).
"""
import importlib.util
import os
import pathlib
import sys

import pytest

REPO = pathlib.Path(__file__).resolve().parents[1]
HARNESS = REPO / "scripts" / "o03_refusal_control.py"
KIT_ROOT = pathlib.Path(os.environ.get(
    "KIT_ROOT", "/home/kooshapari/browser-qualification/20261028-enabled-kit"))
BROKER = KIT_ROOT / "broker.py"

pytestmark = pytest.mark.skipif(
    not BROKER.is_file(),
    reason=f"kit broker not present at {BROKER}; set KIT_ROOT to the kit path",
)

# `skipif` above only suppresses the TESTS. The controls are run once here so
# they can be parametrised, and that call happens at IMPORT time, before any
# marker is consulted. Without this explicit module-level skip, an absent kit
# produced `INTERNALERROR> SystemExit` instead of a clean skip, which is worse
# than useless: it looks like a harness failure rather than a missing subject.
# A skip must say "not measured here".
if not BROKER.is_file():
    pytest.skip(
        f"kit broker not present at {BROKER}; set KIT_ROOT to the kit path",
        allow_module_level=True,
    )


def _load_harness():
    spec = importlib.util.spec_from_file_location("o03_refusal_control", HARNESS)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


h = _load_harness()

RESULTS = h.run_controls()
NAMES = [r[0] for r in RESULTS]


def test_the_control_harness_measured_something():
    """An empty result set would make every parametrised case vanish silently."""
    assert RESULTS, "run_controls() returned no results"


def test_every_control_is_exercised():
    """Every recorded control must have actually run, not been skipped."""
    assert len(RESULTS) >= 8, (
        "expected at least 8 controls, got %d: %r" % (len(RESULTS), NAMES))


@pytest.mark.parametrize("name,ok,detail", RESULTS, ids=NAMES)
def test_control_passes(name, ok, detail):
    assert ok, "%s -- %s" % (name, detail)


def test_the_refusal_cases_are_actually_present():
    """The named O03 refusals must be among the measured controls.

    Without this, deleting a refusal case would leave the suite green: the
    remaining controls would still all pass.
    """
    joined = " | ".join(NAMES)
    for required in ("second write launch is refused",
                     "expired write lease still blocks",
                     "release without a termination attestation is refused"):
        assert required in joined, (
            "the %r refusal is missing from the controls: %r"
            % (required, NAMES))
