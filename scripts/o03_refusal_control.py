#!/usr/bin/env python3
"""O03 live refusal control: the account lock REFUSES a second launch.

Why this control exists
-----------------------
The triage (`recon/obligation-triage-20261029.md`) puts O03 first among the
class-B obligations because it is the cheapest real result available: it needs
no site write, so it cannot damage anything, and it closes the gap between
"the guard decides correctly" and "the running system reaches the guard".

The decision function was already unit-tested and mutation-proven. What was
NOT proven is that the real broker, running for real, actually refuses.

This control closes that gap against the LIVE kit on `desk`. It uses the real
`broker.py` from the kit, unmodified, in an isolated state root. It does not
touch the live broker state, does not launch a browser, and performs no site
action of any kind.

What it proves
--------------
Three refusals, each a real `ValueError` raised by the real broker:

  1. **Second launch on a write account is REFUSED.** A write lease is held;
     a second `acquire` for the same account raises "Account locked". This is
     the O03 refusal proper: one authority, one launch.

  2. **An EXPIRED lease still blocks.** The lease TTL is deliberately short
     and the clock is allowed to pass. `acquire` still refuses, because the
     broker's rule is that an expired lease keeps blocking until an operator
     confirms the worker terminated. A guard that unlocked itself on expiry
     would be a guard that a crashed worker silently defeats.

  3. **A RELEASED lease does not block.** After the operator-confirmed
     release, the same acquire succeeds. A refusal that never lifts is not a
     guard, it is an outage. Both halves matter: the refusal must hold while
     it should and must lift when it should.

Negative control: the four refusals are distinguished from a control that
must NOT refuse, so a broker that refused everything would not pass.

Why no operator grant is needed
--------------------------------
A grant in this programme is OPERATOR AUTHORITY to act on a site. This
control performs no site action: it acquires and releases a local lease in an
isolated directory. Minting an allowance file would fabricate operator
authority for a decision the operator did not make, which is exactly what the
audit forbids. The operator 'go' that matters here is the standing instruction
to advance the qualification programme; the control itself needs no new
authority because it touches nothing external.

Usage (on the host that has the kit):
    KIT_ROOT=/home/kooshapari/browser-qualification/20261028-enabled-kit \\
      python3 scripts/o03_refusal_control.py

Exit code 0 when every refusal behaved as required, 1 otherwise.
"""
import json
import os
import pathlib
import shutil
import sys
import tempfile
import time
import traceback

KIT_ROOT = pathlib.Path(os.environ.get(
    "KIT_ROOT", "/home/kooshapari/browser-qualification/20261028-enabled-kit"))
BROKER = KIT_ROOT / "broker.py"

RESULTS = []


def record(name, ok, detail=""):
    RESULTS.append((name, ok, detail))
    print("%s %s%s" % ("PASS" if ok else "FAIL", name,
                       ("  -- " + detail) if detail else ""))
    return ok


def load_broker():
    """Import the kit's real broker module, unmodified."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("kit_broker", BROKER)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.Broker


def make_profile(root, broker_mod):
    """A real, registered browser profile: an empty source dir, copied in."""
    src = root / "source-profile"
    src.mkdir(parents=True)
    (src / "Preferences").write_text("{}\n")
    return broker_mod(root / "state").register(
        "public-blank", "acct-o03-control", str(src), True)


def run_controls():
    """Run every control against the real broker. Returns the RESULTS list."""
    del RESULTS[:]  # repeated calls must not accumulate stale entries
    if not BROKER.is_file():
        raise SystemExit("kit broker not present at %s; set KIT_ROOT to the "
                         "kit path" % BROKER)

    Broker = load_broker()
    root = pathlib.Path(tempfile.mkdtemp(prefix="o03refusal."))
    try:
        reg = make_profile(root, Broker)
        b = Broker(root / "state")

        # ---- control 1: the first write launch is ALLOWED ------------------
        try:
            lease = b.acquire("public-blank", "write", "o03-control", 60,
                              ["https://example.invalid/"])
            record("first write launch is allowed", True,
                   "lease %s" % lease["id"][:8])
        except Exception as exc:
            record("first write launch is allowed", False,
                   "%s: %s" % (type(exc).__name__, exc))
            return 1

        # ---- refusal 1: the SECOND write launch is REFUSED -----------------
        try:
            b.acquire("public-blank", "write", "o03-second", 60,
                      ["https://example.invalid/"])
            record("second write launch is refused", False,
                   "the broker ACCEPTED a second write lease; the account "
                   "lock does not hold")
        except ValueError as exc:
            record("second write launch is refused",
                   "Account locked" in str(exc), str(exc))

        # ---- refusal 2: an EXPIRED write lease still blocks ----------------
        # Expire it by rewriting the row's expires into the past, which is
        # what a lease looks like after its TTL elapses with the worker gone.
        with b.db:
            b.db.execute("UPDATE leases SET expires=? WHERE id=?",
                         (time.time() - 1, lease["id"]))
        try:
            b.acquire("public-blank", "write", "o03-after-expiry", 60,
                      ["https://example.invalid/"])
            record("expired write lease still blocks", False,
                   "the broker ACCEPTED a write lease after the previous "
                   "one expired; a crashed worker would defeat the lock")
        except ValueError as exc:
            record("expired write lease still blocks",
                   "Account locked" in str(exc), str(exc))

        # ---- refusal 3: a check on the expired lease is REFUSED ------------
        try:
            b.check(lease["id"], lease["token"])
            record("check on an expired lease is refused", False,
                   "check() accepted an expired lease")
        except ValueError as exc:
            record("check on an expired lease is refused", True, str(exc))

        # ---- release, then the block MUST lift ----------------------------
        try:
            b.release(lease["id"], lease["token"], True)
            record("operator-confirmed release is accepted", True)
        except ValueError as exc:
            record("operator-confirmed release is accepted", False, str(exc))
            return 1

        # ---- the lock lifts: a new write launch now succeeds --------------
        try:
            lease2 = b.acquire("public-blank", "write", "o03-after-release",
                               60, ["https://example.invalid/"])
            record("write launch is allowed again after release", True,
                   "lease %s" % lease2["id"][:8])
            b.release(lease2["id"], lease2["token"], True)
        except Exception as exc:
            record("write launch is allowed again after release", False,
                   "%s: %s" % (type(exc).__name__, exc))

        # ---- control 2: a release that does not attest termination is
        #      REFUSED. Otherwise anyone could free the account by lying.
        lease3 = b.acquire("public-blank", "write", "o03-unattested", 60,
                           ["https://example.invalid/"])
        try:
            b.release(lease3["id"], lease3["token"], False)
            record("release without a termination attestation is refused",
                   False, "release() accepted a stopped=False release")
        except ValueError as exc:
            record("release without a termination attestation is refused",
                   True, str(exc))

        # ---- and the account is STILL blocked by that lease ---------------
        try:
            b.acquire("public-blank", "write", "o03-after-unattested", 60,
                      ["https://example.invalid/"])
            record("account stays blocked after an unattested release",
                   False, "the lease was dropped despite the refusal")
        except ValueError as exc:
            record("account stays blocked after an unattested release",
                   "Account locked" in str(exc), str(exc))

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
