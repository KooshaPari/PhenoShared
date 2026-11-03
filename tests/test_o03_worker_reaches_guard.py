#!/usr/bin/env python3
"""pytest wrapper for scripts/o03_worker_reaches_guard.py.

Thin by design: the controls live in the script, which runs the kit's real
worker.act() and must use the kit's own interpreter. This parametrises over the
single result list so there is one definition of each control.

Skips cleanly when the kit is absent. A skip is "not measured here".
"""
import importlib.util
import os
import pathlib

import pytest

REPO = pathlib.Path(__file__).resolve().parents[1]
HARNESS = REPO / "scripts" / "o03_worker_reaches_guard.py"
KIT_ROOT = pathlib.Path(os.environ.get(
    "KIT_ROOT", "/home/kooshapari/browser-qualification/20261028-enabled-kit"))

pytestmark = pytest.mark.skipif(
    not (KIT_ROOT / "public_suite/worker.py").is_file(),
    reason=f"kit worker not present under {KIT_ROOT}; set KIT_ROOT to the kit path",
)

if not (KIT_ROOT / "public_suite/worker.py").is_file():
    pytest.skip(
        f"kit worker not present under {KIT_ROOT}; set KIT_ROOT to the kit path",
        allow_module_level=True,
    )


def _load():
    spec = importlib.util.spec_from_file_location(
        "o03_worker_reaches_guard", HARNESS)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


h = _load()

# Run at IMPORT, not in a fixture. Parametrisation is resolved at collection
# time, before any fixture runs: with the results filled inside a fixture the
# parametrised case had zero cases and pytest reported a skip, so the suite
# would have gone green without ever asserting a control.
h.main()
RESULTS = list(h.RESULTS)


def test_the_harness_measured_something():
    assert RESULTS, "the harness recorded no controls"


@pytest.mark.parametrize("name,ok,detail", RESULTS,
                         ids=[r[0] for r in RESULTS] or ["none"])
def test_control_passes(name, ok, detail):
    assert ok, "%s -- %s" % (name, detail)


def test_both_halves_are_present():
    """Both the refusal and the reach-the-adapter case must exist.

    Deleting the second half would leave the suite green while proving only
    that the worker refuses -- which a worker that crashed on start would also
    do.
    """
    joined = " | ".join(r[0] for r in RESULTS)
    for required in ("refuses a wrong target", "reaches the adapter"):
        assert required in joined, "missing control: %r in %r" % (required, joined)
