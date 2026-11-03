#!/usr/bin/env python3
"""O03 LIVE dispatch: a real headless browser, a real worker, a refused target.

This is the last gap in O03's wrong-target half. The lower controls prove the
guard function refuses (13 controls), and that the worker's own act() reaches
the guard with a real lease (2 controls). Neither launches a browser.

This one does. It is the real dispatch:

  * registers a profile in the kit's real broker and acquires a real write lease
  * writes a real run directory (task.json, worker-config.json, lease.json)
  * runs the kit's real `worker.py --run-dir` as a subprocess
  * the worker launches a real headless Chrome (about:blank) and attaches
  * the first CLI step would be `open <wrong host>`, and the guard must refuse
    it BEFORE the adapter is spawned

Safety: the task's site is deliberately a host outside the granted authority, so
the refusal happens before any navigation. Chrome starts at `about:blank` and
never leaves it. No site is contacted, no page is read, nothing is written.

How the absence of navigation is proved
---------------------------------------
The worker appends to `cli-events.jsonl` for every adapter command it actually
spawns. If the guard refuses before spawning, that file is absent or empty. That
is a positive record of "no external command ran", not an absence of evidence.

Usage:
    KIT_ROOT=... python3 scripts/o03_live_dispatch.py

Exit 0 when the live worker refuses and no adapter command was spawned.
"""
import json
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile
import time
import uuid

KIT_ROOT = pathlib.Path(os.environ.get(
    "KIT_ROOT", "/home/kooshapari/browser-qualification/20261028-enabled-kit"))
SUITE = KIT_ROOT / "public_suite"
WORKER = SUITE / "worker.py"
BROKER = KIT_ROOT / "broker.py"
ADAPTER = KIT_ROOT / ".tools" / "agent-browser-linux-x64"
CHROME = pathlib.Path(
    "/home/kooshapari/browser-qualification/20261011-0143-agent-browser/"
    "browser/chrome-linux64/chrome")
PY = KIT_ROOT / ".venv-runner" / "bin" / "python3"

RESULTS = []


def record(name, ok, detail=""):
    RESULTS.append((name, ok, detail))
    print("%s %s%s" % ("PASS" if ok else "FAIL", name,
                       ("  -- " + detail) if detail else ""))
    return ok


def wrong_target_task():
    """The granted form task, with the site swapped to an unauthorized host.

    Everything else is the real task: same stages, same expected values. Only
    the host is wrong, which is exactly the wrong-target case.
    """
    return {
        "id": "form",
        "site": "https://example.com/forms/post",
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


def main():
    for p in (WORKER, BROKER, ADAPTER, CHROME, PY):
        if not p.exists():
            print("missing prerequisite: %s" % p, file=sys.stderr)
            return 2

    root = pathlib.Path(tempfile.mkdtemp(prefix="o03live-"))
    try:
        # --- real broker, real profile, real write lease -------------------
        src = root / "profile-src"
        src.mkdir()
        (src / "Preferences").write_text("{}\n")
        reg = subprocess.run(
            [str(PY), str(BROKER), "--root", str(root / "state"),
             "register", "public-blank", "acct-o03-live", str(src), "--stopped"],
            capture_output=True, text=True, timeout=120)
        if reg.returncode != 0:
            record("profile registered in the real broker", False, reg.stderr[:200])
            return 1
        record("profile registered in the real broker", True)

        acq = subprocess.run(
            [str(PY), str(BROKER), "--root", str(root / "state"), "acquire",
             "public-blank", "--mode", "write", "--ttl", "300",
             "--scope", "https://httpbin.org/"],
            capture_output=True, text=True, timeout=120)
        if acq.returncode != 0:
            record("a write lease was acquired", False, acq.stderr[:200])
            return 1
        lease = json.loads(acq.stdout)
        record("a write lease was acquired", True, "lease %s" % lease["id"][:8])

        # --- real run directory -------------------------------------------
        # bus_endpoint.bounded_bus_endpoint() rejects any run name that is not
        # a UUID hex, so the run directory name is part of the worker's
        # contract rather than a free choice. Using "run" made the worker die
        # before it ever looked at the task.
        run_dir = root / uuid.uuid4().hex
        run_dir.mkdir()
        (run_dir / "task.json").write_text(json.dumps(wrong_target_task(), indent=2))
        (run_dir / "worker-config.json").write_text(json.dumps({
            "candidate": {"id": "agent-browser", "binary": str(ADAPTER)},
            "browser_executable": str(CHROME),
            "step_limit": 8,
            "cdp_readiness_timeout_s": 180,
        }, indent=2))
        (run_dir / "lease.json").write_text(json.dumps({
            "id": lease["id"], "token": lease["token"],
            "path": lease["path"], "state_root": str(root / "state")}, indent=2))

        # --- the real worker, in its own process --------------------------
        # worker.checkpoint() blocks until a SUPERVISOR writes
        # ack-<stage>.json, and the supervisor is run.py. This harness is not
        # run.py, so a stub acks the checkpoint. That is a real substitution
        # and it is stated here rather than hidden: the stub acks WITHOUT
        # running the kit verifier, because the subject of this control is the
        # guard's refusal at act(), not the verifier (qualified separately by
        # 27 controls in recon/20261030-o17-task-verifier-controls.md).
        import threading

        def supervisor_stub():
            seen = set()
            deadline = time.monotonic() + 570
            while time.monotonic() < deadline:
                cp = run_dir / "checkpoint.json"
                if cp.exists():
                    try:
                        stage = json.loads(cp.read_text())["stage"]
                    except Exception:
                        time.sleep(0.05)
                        continue
                    if stage not in seen:
                        (run_dir / ("ack-%s.json" % stage)).write_text(
                            json.dumps({"ok": True}))
                        seen.add(stage)
                if (run_dir / "worker-result.json").exists():
                    return
                time.sleep(0.05)

        stub = threading.Thread(target=supervisor_stub, daemon=True)
        stub.start()
        started = time.monotonic()
        proc = subprocess.run(
            [str(PY), str(WORKER), "--run-dir", str(run_dir)],
            capture_output=True, text=True, timeout=600, cwd=str(SUITE))
        elapsed = time.monotonic() - started
        tail = (proc.stdout + proc.stderr).strip().splitlines()
        last = tail[-1][:220] if tail else "(no output)"

        record("the live worker exited non-zero", proc.returncode != 0,
               "exit %s in %.1fs: %s" % (proc.returncode, elapsed, last))
        record("the refusal names the granted authority",
               "outside the granted authority" in (proc.stdout + proc.stderr),
               last)

        # --- proof that nothing external ran ------------------------------
        events = run_dir / "cli-events.jsonl"
        spawned = events.read_text().strip() if events.exists() else ""
        record("no adapter command was spawned", spawned == "",
               ("cli-events.jsonl is absent" if not events.exists()
                else "cli-events.jsonl:\n" + spawned[:300]))

        # --- proof that the browser never left about:blank ----------------
        # chrome.log is where the worker sends Chrome's own output; a navigation
        # to the refused host would leave the hostname in it.
        log = run_dir / "chrome.log"
        chrome_text = log.read_text(errors="replace") if log.exists() else ""
        record("the refused host never appears in Chrome's own log",
               "example.com" not in chrome_text,
               "chrome.log %d bytes, 'example.com' absent"
               % len(chrome_text) if "example.com" not in chrome_text
               else "example.com FOUND in chrome.log")

        record("a real browser was actually launched",
               chrome_text != "" or (run_dir / "runtime.json").exists(),
               "chrome.log %d bytes, runtime.json %s"
               % (len(chrome_text),
                  "present" if (run_dir / "runtime.json").exists() else "absent"))

    except subprocess.TimeoutExpired:
        record("the live worker finished within 600s", False, "timed out")
    finally:
        shutil.rmtree(root, ignore_errors=True)

    failed = [r for r in RESULTS if not r[1]]
    print("\n%d/%d controls passed" % (len(RESULTS) - len(failed), len(RESULTS)))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
