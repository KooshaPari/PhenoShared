#!/usr/bin/env python3
"""Build-time identity capture for generated artifacts.

Why this module exists
----------------------
`build_docket.py` runs its whole body at import, so nothing inside it can be
imported and tested. That is the same problem `receipt_derivation.py` was
extracted to solve, and this module follows that precedent: the identity helpers
live here, side-effect-free, so they can be tested directly.

The distinction this module exists to preserve
----------------------------------------------
There are two different provenance claims and they must not be conflated:

  1. **Producing commit** - the commit that was HEAD when the generator ran.
     Only knowable at build time. This module captures it.
  2. **Observation commit** - the commit that was HEAD when someone later
     inspected the artifact's bytes. That is what `stamp_provenance.py` records,
     and its sidecars say so explicitly.

The artifacts in this repo predate 2026-10-30, so their producing commit was
never captured (#1 was never done). Stamping them (#2) is honest but does not
recover #1. This module makes #1 captured going forward.

Fail-closed rule
----------------
Provenance must never break a build. A checkout with no git, a detached worktree,
or a sandbox with no VCS still has to render. In those cases the fields are
`None`, never a guess and never an exception.
"""
import subprocess
from datetime import datetime, timezone
from pathlib import Path

#: Sentinel recorded when git cannot answer. Distinguished from "" so a reader
#: can tell "no git here" from "git said the empty string".
UNAVAILABLE = None


def git(args, cwd):
    """Run a read-only git command; return its stripped stdout or None.

    Never raises. Never prompts. Stderr is suppressed so a caller's output is
    not polluted by git warnings.
    """
    try:
        out = subprocess.check_output(
            ["git", *args], cwd=str(cwd), stderr=subprocess.DEVNULL
        )
        return out.decode().strip()
    except Exception:
        return UNAVAILABLE


def build_identity(cwd):
    """Capture the identity of the tree that is producing an artifact.

    Returns a dict with:
      source_git_sha    full 40-char HEAD, or None
      source_git_short  short HEAD, or None
      source_git_dirty  True/False when git answered, None when it did not
      generated_at_utc  ISO-8601 UTC timestamp (always present)
    """
    sha = git(["rev-parse", "HEAD"], cwd)
    short = git(["rev-parse", "--short", "HEAD"], cwd)
    porcelain = git(["status", "--porcelain"], cwd)
    return {
        "source_git_sha": sha,
        "source_git_short": short,
        # Tri-state on purpose: None means "git could not answer", which is a
        # different claim from False ("tree was clean").
        "source_git_dirty": None if porcelain is None else bool(porcelain),
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
    }
