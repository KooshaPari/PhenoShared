#!/usr/bin/env python3
"""Stamp audit-source provenance onto the generated artifacts WITHOUT rewriting them.

The docket PDF, verdict-tree.json, dossier.json and friends are generated, but
none of them records which commit they were built from. Re-running a generator
overwrites the file silently and there is no way to tell whether a given
artifact on disk matches the commit it claims to describe.

WHAT THIS RECORDS, PRECISELY
----------------------------
`git_sha` is the HEAD **at the moment these bytes were observed**, not the
commit that produced them. Those are different claims and this tool can only
honestly make the first one: the artifacts predate today (build.json records
snapshot_id browser-sfd-20261017T2237Z), so stamping them now cannot know what
produced them.

The pairing that makes the sidecar useful is `git_sha` + `artifact_sha256`:
"at commit X, this artifact was exactly these bytes". That answers the question
that actually matters - has the artifact silently changed since we inspected
it - and it does not pretend to answer who built it.

If you need the producing commit, it must be captured at build time by the
generator. `build_docket.py` already records generator_sha256 and source_sha256
for exactly that reason; it simply never recorded HEAD.

This script does not regenerate anything. It writes a sidecar file
(`*.provenance.json`) next to each named artifact, recording:

  - git_sha (full 40-char HEAD)
  - git_short (short)
  - git_dirty (whether the working tree had uncommitted changes at stamp time)
  - built_at_utc (ISO-8601)
  - artifact_path (relative to repo root)
  - artifact_sha256 (sha256 of the artifact bytes at stamp time)

The sidecar is OBSERVED_EVIDENCE_RECEIPT class: it is evidence about an
artifact, not a change to it. If the artifact is later regenerated, its
sidecar sha256 will no longer match and `--verify` reports the drift instead
of silently accepting it.

Usage:
    python scripts/stamp_provenance.py                  # stamp all known artifacts
    python scripts/stamp_provenance.py --verify         # check sidecars still match
    python scripts/stamp_provenance.py path/to/file.json  # stamp one artifact
"""
import argparse, hashlib, json, subprocess, sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# Where git identity is read from. Deliberately separate from ROOT: artifact
# paths resolve against ROOT, but the commit recorded must always be the commit
# of the repository this script lives in. A test that redirects ROOT at a tmp
# dir must not thereby lose - or fabricate - the git identity.
GIT_CWD = Path(__file__).resolve().parents[1]

DEFAULT_ARTIFACTS = [
    "reports/state-forward-v1/verdict-tree.json",
    "reports/state-forward-v1/dossier.json",
    "reports/state-forward-v1/build.json",
    "reports/state-forward-v1/closeout-validation.json",
    "reports/state-forward-v1/link-validation.json",
    "reports/state-forward-v1/owner-tree-validation.json",
    "reports/state-forward-v1/owner-verify.json",
    "reports/state-forward-v1/inspection.json",
    "reports/state-forward-v1/heartbeat-update.json",
    "reports/state-forward-v1/independent-postrun-review.json",
    "reports/state-forward-v1/claims.json",
    # The docket outputs. build_docket.py already records generator_sha256,
    # source_sha256 and the output digests in build.json, but not WHICH COMMIT
    # produced them - that is the gap these sidecars close.
    "output/pdf/browser-state-forward-docket.pdf",
    "reports/state-forward-v1/ASSESSMENT.md",
    "reports/state-forward-v1/ASSESSMENT.html",
    "reports/state-forward-v1/VERDICT-TREE.md",
]


def git_sha() -> str:
    return subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=GIT_CWD).decode().strip()


def git_short() -> str:
    return subprocess.check_output(["git", "rev-parse", "--short", "HEAD"], cwd=GIT_CWD).decode().strip()


def git_dirty() -> bool:
    out = subprocess.check_output(["git", "status", "--porcelain"], cwd=GIT_CWD).decode()
    return bool(out.strip())


def sha256_file(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def sidecar_path(artifact: Path) -> Path:
    return artifact.with_name(artifact.name + ".provenance.json")


def stamp_one(rel: str) -> dict:
    art = ROOT / rel
    if not art.is_file():
        raise FileNotFoundError(rel)
    rec = {
        "schema_version": 1,
        "artifact_path": rel,
        "artifact_sha256": sha256_file(art),
        "git_sha": git_sha(),
        "git_short": git_short(),
        "git_dirty": git_dirty(),
        "observed_at_utc": datetime.now(timezone.utc).isoformat(),
        "git_sha_semantics": "HEAD at observation time, not the producing commit",
        "note": "sidecar only - the artifact itself is untouched. Re-run --verify to detect drift.",
    }
    sidecar_path(art).write_text(json.dumps(rec, indent=2) + "\n")
    return rec


def verify_one(rel: str) -> tuple[bool, str]:
    art = ROOT / rel
    side = sidecar_path(art)
    if not side.is_file():
        return False, f"{rel}: no sidecar"
    rec = json.loads(side.read_text())
    now_sha = sha256_file(art)
    if rec.get("artifact_sha256") != now_sha:
        return False, f"{rel}: DRIFT (recorded {rec['artifact_sha256'][:12]} vs now {now_sha[:12]})"
    return True, f"{rel}: OK (built from {rec['git_short']}, dirty={rec['git_dirty']})"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("paths", nargs="*", help="artifact paths (relative to repo root); defaults to the known set")
    ap.add_argument("--verify", action="store_true", help="check sidecars instead of writing them")
    args = ap.parse_args()

    targets = args.paths or DEFAULT_ARTIFACTS
    bad = False
    for rel in targets:
        try:
            if args.verify:
                ok, msg = verify_one(rel)
                print(("OK  " if ok else "FAIL") + " " + msg)
                bad |= not ok
            else:
                rec = stamp_one(rel)
                print(f"stamped {rel} -> {rec['git_short']} (dirty={rec['git_dirty']})")
        except Exception as e:
            print(f"ERROR {rel}: {e}")
            bad = True
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
