#!/usr/bin/env python3
"""O03: does the RUNNING worker reach the guard, or only the guard exist?

Why this exists
---------------
`scripts/o03_wrong_target_control.py` proves that
`worker.py::enforce_authorized_scope` refuses a wrong target. That is a
statement about a function. It does not show that the worker's own execution
path actually reaches that function, or that a refusal stops the work before
anything external runs.

This closes that gap without a browser and without touching a network. It runs
the kit's real `worker.act()` coroutine with a stub adapter binary, a REAL
broker lease, and a real run directory, and observes:

  1. **Wrong target:** act() raises before the adapter binary is invoked at
     all. The stub's argv log is EMPTY, so nothing external was started.
  2. **Granted target:** the same harness DOES invoke the stub, proving the
     worker path works and the guard is not simply blocking everything.

Both halves are required. Without (2), (1) could be satisfied by a worker that
crashes on start.

What this is not
----------------
No browser, no CDP, no page, no HTTP request. The stub binary is a shell script
that records its argv and exits 0; it never opens a socket. So this says
nothing about browsers, and nothing about site writes. It answers one narrow
question: is the guard reachable from the running worker, and does it stop the
work before the adapter runs?

Usage:
    KIT_ROOT=/home/kooshapari/browser-qualification/20261028-enabled-kit \\
      python3 scripts/o03_worker_reaches_guard.py

Exit 0 when both halves behave as required.
"""
import asyncio
import importlib.util
import json
import os
import pathlib
import shutil
import stat
import sys
import tempfile
import traceback

KIT_ROOT = pathlib.Path(os.environ.get(
    "KIT_ROOT", "/home/kooshapari/browser-qualification/20261028-enabled-kit"))
WORKER = KIT_ROOT / "public_suite" / "worker.py"
BROKER = KIT_ROOT / "broker.py"

RESULTS = []

STUB = """#!/bin/sh
# Records the argv it was given, then succeeds. Opens no socket.
printf '%s\\n' "$*" >> "$STUB_LOG"
exit 0
"""


def record(name, ok, detail=""):
    RESULTS.append((name, ok, detail))
    print("%s %s%s" % ("PASS" if ok else "FAIL", name,
                       ("  -- " + detail) if detail else ""))
    return ok


def load(path, name):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def make_granted_task():
    """The granted form task, exactly as the 2026-10-28/11-03 scope states."""
    return {
        "id": "form",
        "site": "https://httpbin.org/forms/post",
        "profile": "public-blank",
        "mode": "write",
        "timeout_s": 60,
        "stages": [{"id": "echo", "goal": "Fill the granted form."}],
        "expected": {
            "custname": "Benchmark User", "custtel": "5550101234",
            "custemail": "bench@example.test", "size": "medium",
            "topping": ["cheese", "mushroom"], "delivery": "18:30",
            "comments": "Public benchmark only",
        },
        "enabled": True,
    }


async def drive(worker, task, run_dir, stub, stub_log):
    """Run the real act() and report whether the stub was ever invoked."""
    candidate = {"id": "agent-browser", "binary": str(stub)}
    config = {"browser_executable": "/bin/true", "step_limit": 8}
    runtime = {"ws_url": "ws://stub.invalid/devtools", "cli_socket_dir": str(run_dir)}
    # The stub writes to $STUB_LOG. act() inherits os.environ for the child, so
    # the variable must be set HERE. Without it the stub writes to an empty
    # path, the log stays empty, and half 1 would "pass" because nothing was
    # ever recorded -- a control satisfied by a broken measurement.
    os.environ["STUB_LOG"] = str(stub_log)
    stub_log.write_text("")
    raised, message = None, ""
    try:
        await worker.act(candidate, config, task, "echo", runtime, run_dir)
    except Exception as exc:
        raised, message = type(exc).__name__, str(exc)[:160]
    invoked = stub_log.read_text().strip()
    return raised, message, invoked


def main():
    for p in (WORKER, BROKER):
        if not p.is_file():
            print("kit not present at %s; set KIT_ROOT to the kit path" % p,
                  file=sys.stderr)
            return 2

    worker = load(WORKER, "kit_worker_o03rt")
    broker_mod = load(BROKER, "kit_broker_o03rt")

    root = pathlib.Path(tempfile.mkdtemp(prefix="o03worker-"))
    try:
        # Real broker, real lease, isolated state root.
        src = root / "profile-src"
        src.mkdir()
        (src / "Preferences").write_text("{}\n")
        broker_mod.Broker(root / "state").register(
            "public-blank", "acct-o03-worker", str(src), True)
        b = broker_mod.Broker(root / "state")
        lease = b.acquire("public-blank", "write", "o03-worker", 120,
                          ["https://httpbin.org/"])

        run_dir = root / "run"
        run_dir.mkdir()
        (run_dir / "lease.json").write_text(json.dumps({
            "id": lease["id"], "token": lease["token"],
            "state_root": str(root / "state")}))

        stub = root / "stub-adapter.sh"
        stub.write_text(STUB)
        stub.chmod(stub.stat().st_mode | stat.S_IEXEC)
        stub_log = root / "stub-argv.log"

        try:
            # ---- half 1: WRONG TARGET is refused before any adapter run ----
            wrong = make_granted_task()
            wrong["site"] = "https://example.com/forms/post"
            raised, message, invoked = asyncio.run(
                drive(worker, wrong, run_dir, stub, stub_log))
            ok = (raised == "RuntimeError" and "outside the granted authority" in message
                  and invoked == "")
            record("the running worker refuses a wrong target", ok,
                   "raised %s: %s | adapter argv log: %r"
                   % (raised, message, invoked))

            # ---- half 2: the GRANTED target DOES reach the adapter ---------
            good = make_granted_task()
            raised, message, invoked = asyncio.run(
                drive(worker, good, run_dir, stub, stub_log))
            record("the same harness reaches the adapter for the granted target",
                   invoked != "",
                   "adapter invoked with: %r (act then raised %s)"
                   % (invoked.splitlines()[0] if invoked else "", raised or "nothing"))

        finally:
            b.release(lease["id"], lease["token"], True)

    except Exception:
        traceback.print_exc()
        record("harness completed", False, "unexpected exception")
    finally:
        shutil.rmtree(root, ignore_errors=True)

    failed = [r for r in RESULTS if not r[1]]
    print("\n%d/%d controls passed" % (len(RESULTS) - len(failed), len(RESULTS)))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
