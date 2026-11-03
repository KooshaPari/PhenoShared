#!/usr/bin/env python3
"""Verify a refactor of init_master_dossier.py preserved behaviour.

Why this exists
---------------
`scripts/init_master_dossier.py` and `scripts/sync_master_traceability.py` were
refactored so they could be imported and tested instead of executing at import.
That is a 300+ line change to a script whose OUTPUT IS A TRACKED ARTIFACT
(`reports/master-dossier-20261017`). "I preserved behaviour" is not evidence,
and a claim of it that was never checked is exactly what this audit rejects.

So it is checked: run the pre-refactor script and the post-refactor script in
identical sandboxes against the same kit, then compare every output file.

What "identical" has to mean
----------------------------
Two fields CANNOT match and their differing is correct:

  * `subject_digest` hashes a subject that contains `observed_at: now()`, so it
    changes between any two runs. Proven here by running the SAME pre-refactor
    script twice and showing its own digest changes.
  * `evaluator_digest` hashes the script file itself. A refactor changes those
    bytes by definition, and recording which evaluator version produced a
    result is the field's entire purpose.

`assignment_digest` is derived from `subject_digest`, so it follows.

Everything else must be identical. If any other leaf differs, the refactor
changed behaviour.

Usage:
    python3 scripts/verify_refactor_equivalence.py --kit <kit-root> \\
        --old <pre-refactor init_master_dossier.py>

Exit 0 when every non-digest leaf matches.
"""
import argparse
import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile

TS = re.compile(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(\+00:00|Z)?")

# Leaves that may differ, each for a stated reason. Anything else differing is
# a behaviour change and fails the check.
#
# The match is on the leaf's KEY NAME, and the key of a leaf nested inside a
# list ends in the index, e.g. "/instances/[3]/scope" or "/[0]". So these are
# matched by suffix: "/subject_digest" also covers "/[0]/subject_digest".
ALLOWED = {
    "subject_digest": "hashes a subject containing observed_at=now()",
    "assignment_digest": "derived from subject_digest",
    "evaluator_digest": "hashes the script's own bytes, which a refactor changes",
}

# A leaf is "allowed to differ" when its own key name is one of ALLOWED.
# This is deliberately a NAME match, not a path match: a digest field can sit
# at the top level of a file or nested inside a list element, and both are the
# same field.
ALLOWED_NAMES = frozenset(ALLOWED)


def is_allowed(key):
    """True when this leaf's own key name is one of the allowed digests."""
    return key.rsplit("/", 1)[-1].strip("[]") in ALLOWED_NAMES


def leaves(value, prefix=""):
    """Flatten JSON to (path, leaf) pairs.

    List elements are INDEXED, not collapsed. Collapsing them to a shared
    "/[]" key is unsound: `dict(leaves(...))` then keeps only the LAST
    element's value for that key, so every earlier element is dropped from
    the comparison without ever being reported as a difference. On the real
    dossier tree that hid 920 of 2242 leaf values (41%), including 25 of 26
    measurement instances: a refactor could rewrite instance[0].scope and the
    checker would still report "EQUIVALENT".

    Indexing keeps every element addressable, so a change to any element
    surfaces as a change to that element's path.
    """
    if isinstance(value, dict):
        for k, v in value.items():
            yield from leaves(v, prefix + "/" + str(k))
    elif isinstance(value, list):
        for i, v in enumerate(value):
            yield from leaves(v, prefix + "/[%d]" % i)
    else:
        yield prefix, value


def load(path):
    """Load JSON, normalising timestamps.

    Raises SystemExit (not a traceback) on a file that is not JSON: a
    non-JSON artifact in the output tree is a difference to report, not a
    crash of the instrument that is supposed to be measuring it.
    """
    text = path.read_text()
    try:
        return json.loads(TS.sub("<TS>", text))
    except json.JSONDecodeError as exc:
        raise SystemExit("not JSON: %s (%s)" % (path, exc))


def run_script(script, kit, work):
    """Run one copy of the script in its own sandbox; return the output dir."""
    (work / "scripts").mkdir(parents=True)
    (work / "reports/state-forward-v1").mkdir(parents=True)
    shutil.copyfile(script, work / "scripts/init_master_dossier.py")
    lock = pathlib.Path("reports/state-forward-v1/source-lock.json")
    if lock.is_file():
        shutil.copyfile(lock, work / "reports/state-forward-v1/source-lock.json")
    # sync_master_traceability.py reads the canonical SFD dossier, so the
    # sandbox needs it when the sync stage is exercised.
    sfd = pathlib.Path("reports/state-forward-v1/dossier.json")
    if sfd.is_file():
        shutil.copyfile(sfd, work / "reports/state-forward-v1/dossier.json")
    proc = subprocess.run(
        [sys.executable, str(work / "scripts/init_master_dossier.py"),
         "--kit", str(kit)],
        capture_output=True, text=True, timeout=600)
    if proc.returncode != 0:
        raise SystemExit("script failed:\n%s\n%s" % (proc.stdout, proc.stderr))
    return work / "reports/master-dossier-20261017"


def run_sync(script, kit, work):
    """Run one copy of sync_master_traceability.py in an existing sandbox."""
    shutil.copyfile(script, work / "scripts/sync_master_traceability.py")
    # sync imports a sibling module from its own directory; the sandbox needs
    # it or the run fails on import rather than on anything under test.
    dep = pathlib.Path("scripts/receipt_derivation.py")
    if dep.is_file():
        shutil.copyfile(dep, work / "scripts/receipt_derivation.py")
    proc = subprocess.run(
        [sys.executable, str(work / "scripts/sync_master_traceability.py"),
         "--kit", str(kit)],
        capture_output=True, text=True, timeout=600)
    if proc.returncode != 0:
        raise SystemExit("sync failed:\n%s\n%s" % (proc.stdout, proc.stderr))
    return work / "reports/master-dossier-20261017"


def tree_diff(old_dir, new_dir):
    """Return (checked, differing leaves) comparing two output trees."""
    old_files = sorted(p.relative_to(old_dir) for p in old_dir.rglob("*")
                       if p.is_file())
    new_files = sorted(p.relative_to(new_dir) for p in new_dir.rglob("*")
                       if p.is_file())
    if [str(x) for x in old_files] != [str(x) for x in new_files]:
        raise SystemExit("file sets differ: old=%d new=%d"
                         % (len(old_files), len(new_files)))
    differing = {}
    for rel in old_files:
        o, n = load(old_dir / rel), load(new_dir / rel)
        ol, nl = dict(leaves(o)), dict(leaves(n))
        # Compare on the union of keys, and treat "absent" as distinct from
        # "present and null". Using .get() for both sides makes a key that was
        # deleted and a key that became null look identical, because both
        # sides read None. A deleted field is a behaviour change and must be
        # reported.
        for key in set(ol) | set(nl):
            in_old, in_new = key in ol, key in nl
            if in_old != in_new:
                differing.setdefault(key, []).append(str(rel))
            elif ol[key] != nl[key]:
                differing.setdefault(key, []).append(str(rel))
    return len(old_files), differing


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--kit", required=True, type=pathlib.Path)
    ap.add_argument("--old", required=True, type=pathlib.Path,
                    help="pre-refactor init_master_dossier.py")
    ap.add_argument("--new", type=pathlib.Path,
                    default=pathlib.Path("scripts/init_master_dossier.py"))
    ap.add_argument("--sync-old", type=pathlib.Path,
                    help="pre-refactor sync_master_traceability.py; when given "
                         "the sync stage is chained after init in each sandbox")
    ap.add_argument("--sync-new", type=pathlib.Path,
                    default=pathlib.Path("scripts/sync_master_traceability.py"))
    a = ap.parse_args()

    base = pathlib.Path(tempfile.mkdtemp(prefix="refactor-equiv-"))
    try:
        old_dir = run_script(a.old, a.kit, base / "old")
        if a.sync_old:
            old_dir = run_sync(a.sync_old, a.kit, base / "old")
        new_dir = run_script(a.new, a.kit, base / "new")
        if a.sync_old:
            new_dir = run_sync(a.sync_new, a.kit, base / "new")
        # Control: the same old script run twice must differ on subject_digest,
        # or the allowance above would be concealing a real difference.
        old2_dir = run_script(a.old, a.kit, base / "old2")
        if a.sync_old:
            old2_dir = run_sync(a.sync_old, a.kit, base / "old2")

        files, differing = tree_diff(old_dir, new_dir)
        _, control = tree_diff(old_dir, old2_dir)

        print("files compared:", files)
        print("control (same script twice) differing leaves:", sorted(control))
        print()
        unexpected = {k: v for k, v in differing.items() if not is_allowed(k)}
        for key, where in sorted(differing.items()):
            name = key.rsplit("/", 1)[-1].strip("[]")
            reason = ALLOWED.get(name, "UNEXPLAINED")
            print("  %-24s in %2d files -- %s" % (key, len(where), reason))
        print()
        if any(k.rsplit("/", 1)[-1].strip("[]") == "subject_digest"
               for k in control):
            print("control confirms subject_digest is run-seeded, so its "
                  "difference is not caused by the refactor")
        else:
            print("CONTROL FAILED: the same script run twice did not change "
                  "subject_digest; the allowance is unsound")
            return 1
        if unexpected:
            print("BEHAVIOUR CHANGE at:", sorted(unexpected))
            return 1
        print("EQUIVALENT: every non-digest leaf is identical")
        return 0
    finally:
        shutil.rmtree(base, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
