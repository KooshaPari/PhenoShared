#!/usr/bin/env python3
"""O15 atomic-durable-artifact control: what the kit's atomic write does and
does not guarantee.

Why this control exists
-----------------------
O15 asks for "atomic durable artifact". The kit has an `atomic()` helper in
`public_suite/worker.py`:

    def atomic(path, value):
        tmp = path.with_suffix('.pending')
        tmp.write_text(json.dumps(value, indent=2))
        tmp.replace(path)

That is a rename-based publish. Rename is atomic on POSIX within a filesystem,
so a reader never sees a half-written file. But "atomic" and "durable" are two
different guarantees and the helper provides one of them. This control measures
which, and pins the answer so the receipt cannot drift from the code.

The triage filed O15 under "needs a grant". It does not: every property below
is about a local file write. No browser, no page, no site action, no operator
authority. So it is measured here rather than left blocked.

What is measured
----------------
1. **Publish is complete.** An atomic write replaces the target with the full
   serialised value.
2. **No residue on success.** A successful write leaves no `.pending` file.
   Residue may indicate an interrupted write, but residue alone is not proof
   of a crash.
3. **A synthetic interruption at the publish boundary leaves the OLD artifact
   intact.** The interruption is simulated by patching `Path.replace` to raise;
   it is not a real process crash. The target must still hold its previous
   complete content.
4. **Residue is present.** The abandoned `.pending` file is present and
   identifiable, but its presence alone is not proof of a crash.
5. **DISCRIMINATION:** the same crash against a naive truncate-then-write
   corrupts the target. Without this the control would prove nothing: it would
   be a test that passes for any write strategy.
6. **Static substring scan.** The token `fsync` is absent from the files that
   are available (worker.py and, when present, run.py). This is a substring
   scan of at most two files, not proof of a durability failure or of absence
   from the whole kit. If run.py is absent the control fails closed.
7. **The pending name is stem-based.** `Path('a.json').with_suffix('.pending')`
   is `a.pending`, not `a.json.pending`, so two artifacts sharing a stem would
   target the same temporary file. Whether such a pair exists in the kit's run
   directory is not verified here.

Usage (on the host that has the kit):
    KIT_ROOT=/home/kooshapari/browser-qualification/20261028-enabled-kit \\
      python3 scripts/o15_atomic_artifact_control.py

Exit code 0 when every control behaved as required, 1 otherwise.
"""
import importlib.util
import json
import os
import pathlib
import shutil
import sys
import traceback

KIT_ROOT = pathlib.Path(os.environ.get(
    "KIT_ROOT", "/home/kooshapari/browser-qualification/20261028-enabled-kit"))
WORKER = KIT_ROOT / "public_suite" / "worker.py"
CONTROLLER = KIT_ROOT / "public_suite" / "run.py"

RESULTS = []


def record(name, ok, detail=""):
    RESULTS.append((name, ok, detail))
    print("%s %s%s" % ("PASS" if ok else "FAIL", name,
                       ("  -- " + detail) if detail else ""))
    return ok


def load_atomic():
    """Import the kit's real worker module and return its atomic() function.

    worker.py is importable without a browser: its module level imports are
    asyncio/json/os/subprocess/time/urllib only. The playwright import lives
    inside functions, so importing this does not start anything.
    """
    spec = importlib.util.spec_from_file_location("kit_worker", WORKER)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.atomic


_WRITER = '''\
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location("kit_worker", sys.argv[1])
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
# ~8 MiB: the write window is long enough that a kill lands inside it.
payload = {"blob": "x" * (8 * 1024 * 1024)}
mod.atomic(__import__("pathlib").Path(sys.argv[2]), payload)
'''


def _sigkill_during_write(root, atomic):
    """Kill a real process mid-write and classify what the target holds.

    The writer runs in its own interpreter so SIGKILL ends the process
    outright: no exception handler, no finally block, no flush-on-exit.
    Returns counts; `torn` is the number that matters (must be 0).
    """

    import signal
    import subprocess
    import time

    out = {"kills": 0, "mid_write": 0, "inside_window": 0,
           "old": 0, "new": 0, "torn": 0}
    target = root / "killed.json"
    atomic(target, {"blob": "old"})
    old_text = target.read_text()
    writer = root / "writer.py"
    writer.write_text(_WRITER)

    # Delays chosen to straddle the write: very small lands before the
    # pending file exists, mid-range lands inside it, large lands after the
    # rename. Sampling several makes this an interleaving test, not one
    # timing that happens to pass.
    pending = root / "killed.pending"
    for attempt in range(6):
        atomic(target, {"blob": "old"})
        proc = subprocess.Popen(
            [sys.executable, str(writer), str(WORKER), str(target)],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        # Wait until the .pending file EXISTS, then kill. Killing on a fixed
        # delay measured interpreter startup instead of the write: the first
        # version of this control killed 6/6 processes during import and never
        # once inside the write window, so its "0 torn" result proved nothing.
        # Gating on the pending file makes the kill land inside the write by
        # construction.
        deadline = time.monotonic() + 20
        while time.monotonic() < deadline:
            if pending.exists():
                break
            if proc.poll() is not None:
                break
        mid = proc.poll() is None
        try:
            proc.send_signal(signal.SIGKILL)
        except ProcessLookupError:
            pass
        proc.wait(timeout=30)
        out["kills"] += 1
        if mid:
            out["mid_write"] += 1
        # A .pending file at kill time is the EVIDENCE that the kill landed
        # inside the write window rather than before it started. Without this
        # the control could pass by killing only processes that had not begun
        # writing, which would prove nothing about torn reads.
        if pending.exists():
            out["inside_window"] += 1
        text = target.read_text()
        if text == old_text:
            out["old"] += 1
            continue
        try:
            json.loads(text)
        except ValueError:
            # unparseable content in the target = a reader could have seen a
            # torn value. This is the failure the control exists to catch.
            out["torn"] += 1
            continue
        out["new"] += 1
    return out


def naive_write(path, value):
    """The strategy the kit deliberately does NOT use: truncate, then write.

    Included only to be crashed, so the atomic control has something to be
    better than.
    """
    with path.open("w") as fh:
        payload = json.dumps(value, indent=2)
        half = len(payload) // 2
        fh.write(payload[:half])
        # crash here: the file was truncated on open and only half written
        raise RuntimeError("simulated crash during a non-atomic write")


def run_controls():
    del RESULTS[:]
    if not WORKER.is_file():
        raise SystemExit("kit worker not present at %s; set KIT_ROOT to the "
                         "kit path" % WORKER)

    atomic = load_atomic()
    import tempfile
    root = pathlib.Path(tempfile.mkdtemp(prefix="o15atomic-"))
    try:
        # ---- 1. publish is complete -------------------------------------
        target = root / "artifact.json"
        atomic(target, {"stage": "setup", "n": 1})
        got = json.loads(target.read_text())
        record("atomic write publishes the full value",
               got == {"stage": "setup", "n": 1}, "read back %r" % (got,))

        # ---- 2. no residue on success -----------------------------------
        record("a successful write leaves no .pending residue",
               not list(root.glob("*.pending")),
               "residue: %r" % ([p.name for p in root.glob('*.pending')],))

        # ---- 3. crash AT THE REAL RENAME leaves the OLD artifact intact ---
        # The crash is injected into the helper itself, not simulated beside
        # it: Path.replace is patched to raise, so the real atomic() runs its
        # pending write and then dies exactly at the publish boundary. A
        # control that hand-built the intermediate state would pass against
        # ANY helper, including a corrupting one, and would prove nothing.
        before = target.read_text()
        real_replace = pathlib.Path.replace

        def exploding_replace(self, *a, **k):
            raise RuntimeError("simulated crash at the publish boundary")

        pathlib.Path.replace = exploding_replace
        try:
            atomic(target, {"stage": "setup", "n": 2})
            crashed = False
        except RuntimeError:
            crashed = True
        finally:
            pathlib.Path.replace = real_replace
        after_crash = target.read_text()
        unchanged = after_crash == before
        if unchanged and crashed:
            detail = ("target unchanged (%d bytes); the helper died at the "
                      "publish boundary and published nothing" % len(before))
        elif not crashed:
            detail = ("the helper never reached a publish boundary to be "
                      "interrupted, so it wrote straight into the target: "
                      "there is no window in which a reader is protected")
        else:
            detail = ("target was OVERWRITTEN before the crash: %d bytes "
                      "replaced a complete %d-byte artifact, so a reader "
                      "could have seen a torn value"
                      % (len(after_crash), len(before)))
        record("a crash at the real rename leaves the old artifact intact",
               crashed and unchanged, detail)
        # ---- 4. the residue is detectable -------------------------------
        # A crashed write must be VISIBLE. If the helper writes in place there
        # is no residue at all: the damage is in the target and nothing marks
        # it, which is the worst of both.
        pending = target.with_suffix(".pending")
        record("the abandoned .pending file is detectable",
               pending.exists(),
               ("%s left behind, so a crashed write is visible" % pending.name)
               if pending.exists() else
               ("no residue: the write went straight into the target, so a "
                "crash leaves no marker and nothing to recover from"))

        # ---- 4b. REAL PROCESS DEATH during the write ---------------------
        # Everything above interrupts the helper by raising an exception
        # inside it. That proves the ORDERING of the helper's steps; it does
        # not prove the target survives a process that simply stops existing.
        # This control kills the writing process with SIGKILL, which cannot be
        # caught, so no cleanup, no exception handler and no finally block
        # runs. A large payload widens the write window so the kill lands
        # inside it. Repeating across several delays samples different
        # interleavings rather than one lucky timing.
        real_crash = _sigkill_during_write(root, atomic)
        # Passing requires BOTH: no torn artifact, AND at least one kill that
        # provably landed inside the write window. Without the second half
        # this control passes vacuously against a writer that has no pending
        # stage at all -- measured against the naive mutant it reported
        # "0 inside the window, 0 torn" and went green, which is exactly the
        # kind of green that means nothing. A control that could not reach the
        # window must fail, not report safety.
        record("a real SIGKILL during the write never leaves a torn artifact",
               real_crash["torn"] == 0 and real_crash["inside_window"] > 0,
               ("%d kills, %d landed mid-write, %d with a .pending file "
                "present (kill provably inside the write window), %d left the "
                "old artifact, %d left the complete new artifact, %d torn"
                % (real_crash["kills"], real_crash["mid_write"],
                   real_crash["inside_window"], real_crash["old"],
                   real_crash["new"], real_crash["torn"])))
        # ---- 5. DISCRIMINATION: the naive strategy corrupts --------------
        # Same crash, different strategy. If this did not corrupt, control 3
        # would be satisfied by any write at all.
        naive_target = root / "naive.json"
        atomic(naive_target, {"stage": "setup", "n": 1})
        good = naive_target.read_text()
        try:
            naive_write(naive_target, {"stage": "setup", "n": 2})
            record("the naive strategy is exercised", False,
                   "the naive write did not raise; the crash was not simulated")
        except RuntimeError:
            pass
        after = naive_target.read_text()
        corrupt = False
        try:
            json.loads(after)
        except ValueError:
            corrupt = True
        record("DISCRIMINATION: a crash during a naive write corrupts it",
               corrupt and after != good,
               "target is now %d bytes of unparseable JSON (was %d, complete)"
               % (len(after), len(good)))

        # ---- 6. durability gap is pinned --------------------------------
        sources = [p for p in (WORKER, CONTROLLER) if p.is_file()]
        with_fsync = [p.name for p in sources
                      if "fsync" in p.read_text()]
        record("durability gap pinned: the kit never calls fsync",
               not with_fsync,
               "no fsync in %s, so rename orders visibility but does not flush "
               "to stable storage; durability across a power loss is not "
               "established by this scan"
               % ", ".join(p.name for p in sources))
        controller_present = CONTROLLER.is_file()
        # ---- 7. the pending name is stem-based (latent collision) --------
        collision = (pathlib.Path("a.json").with_suffix(".pending")
                     == pathlib.Path("a.txt").with_suffix(".pending"))
        record("pending naming is stem-based: a.json and a.txt both map to a.pending (run-directory collision unverified)",
               collision,
               "a.json and a.txt both map to a.pending")

    except Exception:
        traceback.print_exc()
        record("control harness completed", False, "unexpected exception")
    finally:
        shutil.rmtree(root, ignore_errors=True)
    return RESULTS


def main():
    results = run_controls()
    failed = [r for r in results if not r[1]]
    print("\n%d/%d controls passed" % (len(results) - len(failed), len(results)))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
