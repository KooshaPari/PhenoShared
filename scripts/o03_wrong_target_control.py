#!/usr/bin/env python3
"""O03 wrong-target refusal control: the worker's scope guard REFUSES.

What this is
------------
O03's oracle names four rejections: "Wrong target/browser, second launch,
changed contract bytes and missing binding rejected." The second-launch half is
covered by `scripts/o03_refusal_control.py` against the account lock. This file
covers the WRONG-TARGET half, against the guard that actually decides it:
`public_suite/worker.py::enforce_authorized_scope`.

The guard is a pure function of (task, argv). It reads no browser, opens no
page and contacts no site, so this control needs **no operator grant and no
live host**. That matters: O03 was filed under "needs a grant", but its
wrong-target refusal does not, and leaving it blocked would have been a
planning error rather than a real constraint.

Why the real module and not a re-implementation
-----------------------------------------------
The control imports the kit's own `worker.py` and calls its own
`enforce_authorized_scope`. A re-implementation would test this file instead of
the kit, which is the failure mode the O17 controls were written to avoid.

What is proven
--------------
Each case must raise RuntimeError with the guard's own message, so a guard that
refused everything for the wrong reason would not pass:

  1. A task id outside the granted one-task authority is refused.
  2. A host other than the granted host is refused.
  3. Navigation (`open`) to a host other than the granted host is refused.
     This is the wrong-target case proper: the worker is pointed at a page it
     was not authorized to read.
  4. A command verb outside the granted verb set is refused.
  5. A key press outside the granted digit set is refused.
  6. A capture verb is refused even though it is not in the task's verb list,
     because capture is an absolute prohibition rather than a per-task one.
  7. DISCRIMINATION: every command the granted task legitimately needs is
     ACCEPTED. A guard that refused everything would fail these, which is what
     separates "refuses the wrong thing" from "refuses everything".

What is NOT proven
------------------
- No browser was launched and no page opened, so this establishes that the
  DECISION refuses, not that a running worker is stopped at the boundary.
- CDP target pinning (`select_pinned_target`) is a different guard and is not
  exercised here; it needs a live browser with real targets.
- O03 does not close on this.

Usage (host with the kit):
    KIT_ROOT=/home/kooshapari/browser-qualification/20261028-enabled-kit \\
      python3 scripts/o03_wrong_target_control.py

Exit code 0 when every case behaves as required, 1 otherwise.
"""
import importlib.util
import os
import pathlib
import sys
import traceback

KIT_ROOT = pathlib.Path(os.environ.get(
    "KIT_ROOT", "/home/kooshapari/browser-qualification/20261028-enabled-kit"))
WORKER = KIT_ROOT / "public_suite" / "worker.py"

RESULTS = []

# The one granted task, exactly as the 2026-10-28 authorization and this
# session's Q1=A grant describe it.
GRANTED_TASK = {"id": "form", "site": "https://httpbin.org/forms/post"}


def record(name, ok, detail=""):
    RESULTS.append((name, ok, detail))
    print("%s %s%s" % ("PASS" if ok else "FAIL", name,
                       ("  -- " + detail) if detail else ""))
    return ok


def load_guard():
    """Import the kit's real worker module and return the scope guard.

    worker.py's module-level imports are stdlib only; playwright is imported
    inside functions, so importing this starts nothing.
    """
    spec = importlib.util.spec_from_file_location("kit_worker_o03", WORKER)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.enforce_authorized_scope


def expect_refusal(guard, label, task, argv, needle):
    """The guard must raise RuntimeError whose message contains `needle`."""
    try:
        guard(task, argv)
    except RuntimeError as exc:
        msg = str(exc)
        record(label, needle in msg, msg)
        return
    except Exception as exc:  # wrong exception type is also a failure
        record(label, False, "raised %s, not RuntimeError: %s"
               % (type(exc).__name__, exc))
        return
    record(label, False, "the guard ACCEPTED %r; it should have refused" % (argv,))


def expect_accept(guard, label, task, argv):
    """A command the granted task genuinely needs must be allowed."""
    try:
        guard(task, argv)
        record(label, True, "accepted %r" % (argv,))
    except Exception as exc:
        record(label, False, "the guard refused a legitimate command %r: %s"
               % (argv, exc))


def run_controls():
    del RESULTS[:]
    if not WORKER.is_file():
        raise SystemExit("kit worker not present at %s; set KIT_ROOT to the "
                         "kit path" % WORKER)
    guard = load_guard()
    task = GRANTED_TASK
    try:
        # ---- refusals: wrong target / wrong scope -----------------------
        expect_refusal(
            guard, "a task outside the granted authority is refused",
            {"id": "login", "site": "https://the-internet.herokuapp.com/login"},
            ["open", "https://the-internet.herokuapp.com/login"],
            "outside the granted one-task authority")

        expect_refusal(
            guard, "a task whose site host is not the granted host is refused",
            {"id": "form", "site": "https://evil.example/forms/post"},
            ["open", "https://evil.example/forms/post"],
            "outside the granted authority")

        expect_refusal(
            guard, "navigation to a wrong TARGET host is refused",
            task, ["open", "https://example.com/forms/post"],
            "Navigation to example.com is outside the granted authority")

        expect_refusal(
            guard, "navigation to an attacker lookalike host is refused",
            task, ["open", "https://httpbin.org.evil.example/forms/post"],
            "outside the granted authority")

        expect_refusal(
            guard, "a command verb outside the granted set is refused",
            task, ["evaluate", "document.body.innerHTML"],
            "outside the granted authority for form")

        expect_refusal(
            guard, "a key press outside the granted digits is refused",
            task, ["press", "Enter"],
            "outside the granted authority")

        expect_refusal(
            guard, "a capture verb is refused",
            task, ["screenshot", "/tmp/x.png"],
            "outside the granted authority")

        # ---- DISCRIMINATION: legitimate commands are accepted -----------
        expect_accept(guard, "the granted navigation is accepted",
                      task, ["open", "https://httpbin.org/forms/post"])
        expect_accept(guard, "an allowed fill is accepted",
                      task, ["fill", '[name="custname"]', "Benchmark User"])
        expect_accept(guard, "an allowed check is accepted",
                      task, ["check", '[name="topping"][value="cheese"]'])
        expect_accept(guard, "an allowed click is accepted",
                      task, ["click", 'button[type="submit"]'])
        expect_accept(guard, "an allowed digit press is accepted",
                      task, ["press", "1"])
        expect_accept(guard, "an allowed wait is accepted",
                      task, ["wait", "500"])

    except Exception:
        traceback.print_exc()
        record("control harness completed", False, "unexpected exception")

    return RESULTS


def main():
    results = run_controls()
    refused = sum(1 for r in results if not r[1])
    print("\n%d/%d controls passed" % (len(results) - refused, len(results)))
    return 1 if refused else 0


if __name__ == "__main__":
    sys.exit(main())
