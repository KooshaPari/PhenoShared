#!/usr/bin/env python3
"""pytest wrapper for scripts/o03_live_dispatch.py.

This runs a REAL headless Chrome and a REAL worker process. It is skipped
unless the kit, the adapter binary and the browser are all present, because
there is nothing to measure otherwise.

Skips cleanly. A skip is "not measured here".
"""
import importlib.util
import os
import pathlib

import pytest

REPO = pathlib.Path(__file__).resolve().parents[1]
HARNESS = REPO / "scripts" / "o03_live_dispatch.py"
KIT_ROOT = pathlib.Path(os.environ.get(
    "KIT_ROOT", "/home/kooshapari/browser-qualification/20261028-enabled-kit"))

REQUIRES = [
    KIT_ROOT / "public_suite" / "worker.py",
    KIT_ROOT / "broker.py",
    KIT_ROOT / ".tools" / "agent-browser-linux-x64",
]

pytestmark = pytest.mark.skipif(
    not all(p.exists() for p in REQUIRES),
    reason=f"kit/adapter not present under {KIT_ROOT}; set KIT_ROOT to the kit path",
)

if not all(p.exists() for p in REQUIRES):
    pytest.skip(
        f"kit/adapter not present under {KIT_ROOT}; set KIT_ROOT to the kit path",
        allow_module_level=True,
    )


def _load():
    spec = importlib.util.spec_from_file_location("o03_live_dispatch", HARNESS)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_the_live_dispatch_refuses():
    """The live worker refuses and spawns no adapter command.

    Called directly rather than at import: this launches a browser and takes
    seconds, so it must not run during collection of the rest of the suite.
    """
    h = _load()
    assert h.main() == 0, "live dispatch controls failed: %r" % (h.RESULTS,)
    names = [r[0] for r in h.RESULTS]
    for required in ("the refusal names the granted authority",
                     "no adapter command was spawned",
                     "a real browser was actually launched"):
        assert required in names, "missing control: %r" % required
