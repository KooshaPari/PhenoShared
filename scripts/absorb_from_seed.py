#!/usr/bin/env python3
"""Absorb a local repo into PhenoRegistry from a partial seed clone.

Why this exists instead of absorb_private_v2.py alone
-----------------------------------------------------
`absorb_private_v2.py` full-clones PhenoRegistry per absorb. That repo is
30,910 refs and 5.2 GB, and the clone was measured in a git child retry loop
(pids 36924 -> 17340/38348 -> 13740 with a stable python parent and a child
CreationDate equal to the probe time). Two attempts burned 34+ minutes and a
third pushed refs but never wrote a row (REFS_ONLY).

This script keeps ONE reusable partial seed and does no full clone at all:

  * seed        : --filter=blob:none --no-checkout --depth 1 clone, refreshed in place
  * transfer    : push FROM the source repo INTO the seed (avoids the
                  shallow-fetch negotiation that wedged pack-objects)
  * graft       : throwaway GIT_INDEX_FILE, rm the whole row dir, read-tree --prefix
  * pre-push    : abort unless the grafted content tree equals the source tree
  * publish     : row branch AND refs in a single push
  * post-push   : assert what the REMOTE accepted via ls-remote, never argv

The last two points are the ones that matter. A `git push` exits 0 while
printing `! [rejected]` for one ref, which is exactly how a row-less ref
happened. A local `git rev-parse` is evidence about a local clone, not about
GitHub. Both failure modes are guarded here.

Usage
-----
  python absorb_from_seed.py --source C:\\Users\\koosh\\CodeProjects\\ocgo-pool \\
      --repo ocgo-pool --branch master

  python absorb_from_seed.py --source E:\\koosh\\Agents\\scratch\\hp-src \\
      --repo harness-plumbing --branch feat/core --dry-run
Requires a seed that can materialise root-tree blobs. A --filter=blob:none seed lists
root entries whose blobs it does not hold, and mktree then fails with 'object ... is
unavailable'. This script fetches those blobs before grafting; do not assume the seed's
tree listing implies local object availability.
"""
from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

REGISTRY_URL = "https://github.com/KooshaPari/PhenoRegistry.git"
SEED_DEFAULT = r"C:\Users\koosh\Agents\seed\phenoregistry"
LOG_DEFAULT = r"C:\Users\koosh\Agents\seed\absorb-from-seed.log"


class Fail(RuntimeError):
    pass


def log(path: Path, msg: str) -> None:
    line = msg.rstrip()
    print(line, flush=True)
    with path.open("a", encoding="utf-8") as fh:
        fh.write(line + "\n")


def run(args: list[str], cwd: str | None = None, env: dict | None = None, check: bool = True) -> str:
    proc = subprocess.run(
        args, cwd=cwd, env=env, capture_output=True, text=True, encoding="utf-8", errors="replace"
    )
    out = (proc.stdout or "").strip()
    err = (proc.stderr or "").strip()
    if check and proc.returncode != 0:
        raise Fail("%s -> exit %d\nstdout=%s\nstderr=%s" % (" ".join(args), proc.returncode, out, err))
    return out


def run_with_input(args: list[str], stdin_text: str) -> str:
    # Bytes, not text: Python's text mode translates \n to \r\n on Windows, which
    # silently produced tree entries named "repos\r" and made every path lookup fail.
    proc = subprocess.run(args, input=stdin_text.encode("utf-8"), capture_output=True)
    out = (proc.stdout or b"").decode("utf-8", "replace").strip()
    err = (proc.stderr or b"").decode("utf-8", "replace").strip()
    if proc.returncode != 0:
        raise Fail("%s -> exit %d\nstdout=%s\nstderr=%s" % (" ".join(args), proc.returncode, out, err))
    return out


def git(*args: str, cwd: str | None = None, env: dict | None = None, check: bool = True) -> str:
    return run(["git", *args], cwd=cwd, env=env, check=check)


def ensure_seed(seed: Path, registry: str, logf: Path) -> None:
    if (seed / ".git").exists():
        log(logf, "seed: refreshing existing partial clone")
        git("-C", str(seed), "fetch", "-q", "--filter=blob:none", "origin", "main")
    else:
        seed.parent.mkdir(parents=True, exist_ok=True)
        log(logf, "seed: creating partial clone (blob:none, depth 1)")
        git("clone", "--filter=blob:none", "--no-checkout", "--depth", "1", registry, str(seed))


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", required=True, help="local path to the repo to absorb")
    ap.add_argument("--repo", required=True, help="identity name in the registry")
    ap.add_argument("--branch", required=True, help="source branch to graft")
    ap.add_argument("--seed", default=SEED_DEFAULT)
    ap.add_argument("--registry", default=REGISTRY_URL)
    ap.add_argument("--log", default=LOG_DEFAULT)
    ap.add_argument("--push-branch", default=None, help="default absorb/<repo>-<utcdate>")
    ap.add_argument(
        "--expect-src-sha",
        default=None,
        help=("compare-and-swap guard. If given, abort unless refs/src/<repo> on the "
              "remote is currently at this sha. Without it, the previous remote value is "
              "logged and the push proceeds, so two lanes can still overwrite each other."),
    )
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    seed = Path(args.seed)
    logf = Path(args.log)
    logf.parent.mkdir(parents=True, exist_ok=True)
    src = Path(args.source).resolve()

    if not (src / ".git").exists():
        raise Fail("source is not a git repository: %s" % src)

    log(logf, "== absorb %s from %s" % (args.repo, src))
    ensure_seed(seed, args.registry, logf)

    main_sha = git("-C", str(seed), "rev-parse", "origin/main")
    log(logf, "registry_main=%s" % main_sha)

    # Transfer by PUSH from source into the seed. Fetching from a shallow source
    # into a complete clone wedges pack-objects, and is refused outright with
    # "shallow update not allowed" when the source is shallow.
    src_ref = "refs/src/%s" % args.repo
    pres_glob = "refs/preserved/%s/heads/*" % args.repo
    _push_proc = subprocess.run(
        ["git", "-C", str(src), "push", str(seed),
         "%s:%s" % (args.branch, src_ref),
         "+refs/heads/*:%s" % pres_glob],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    push_out = (_push_proc.stdout or "").strip()
    push_err = (_push_proc.stderr or "").strip()
    if _push_proc.returncode != 0:
        log(logf, "local_transfer=FAILED exit=%d stderr=%s" % (_push_proc.returncode, push_err))
    else:
        log(logf, "local_transfer=%s" % (push_out or "ok"))

    src_sha = git("-C", str(seed), "rev-parse", src_ref)
    src_tree = git("-C", str(seed), "rev-parse", "%s^{tree}" % src_ref)
    log(logf, "refs_src=%s" % src_sha)
    log(logf, "source_tree=%s" % src_tree)

    # Graft with pure plumbing. mktree refuses entry names containing '/', so the
    # path is built in layers: tree -> row -> repos -> root. No index is used, so the
    # seed's sparse-checkout config cannot inject "Cannot bind" errors, and a stale
    # row cannot survive a refresh.
    row = args.repo
    prefix = "repos/%s/tree/" % args.repo

    row_tree = run_with_input(["git", "-C", str(seed), "mktree"], "040000 tree %s\ttree\n" % src_tree)
    log(logf, "row_tree=%s" % row_tree)

    # The seed is a blob:none promisor clone. ls-tree lists entries whose blobs are not
    # local, and mktree then fails with "object ... is unavailable". Materialise the
    # root tree's blobs first so the graft can read them.
    git("-C", str(seed), "fetch", "-q", "--filter=blob:none", "origin", "main")
    root_blobs = [ln.split()[2] for ln in git("-C", str(seed), "ls-tree", main_sha).splitlines()
                  if ln.split()[1] == "blob"]
    if root_blobs:
        run_with_input(["git", "-C", str(seed), "cat-file", "--batch-check"],
                       ("\n".join(root_blobs) + "\n"))
        for b in root_blobs:
            git("-C", str(seed), "cat-file", "-p", b)

    repos_entries = git("-C", str(seed), "ls-tree", "%s:repos" % main_sha).splitlines()
    kept_repos = [ln for ln in repos_entries if ln.split("\t", 1)[-1] != row]
    kept_repos.append("040000 tree %s\t%s" % (row_tree, row))
    repos_tree = run_with_input(["git", "-C", str(seed), "mktree"], "\n".join(kept_repos) + "\n")
    log(logf, "repos_tree=%s" % repos_tree)

    root_entries = git("-C", str(seed), "ls-tree", main_sha).splitlines()
    kept_root = [ln for ln in root_entries if ln.split("\t", 1)[-1] != "repos"]
    kept_root.append("040000 tree %s\trepos" % repos_tree)
    tree = run_with_input(["git", "-C", str(seed), "mktree"], "\n".join(kept_root) + "\n")
    log(logf, "grafted_tree=%s" % tree)

    content_tree = git("-C", str(seed), "rev-parse", "%s:%s" % (tree, prefix.rstrip("/")))
    log(logf, "content_tree=%s" % content_tree)
    if content_tree != src_tree:
        raise Fail(
            "content tree mismatch: grafted %s vs source %s - refusing to publish a stale row"
            % (content_tree, src_tree)
        )
    log(logf, "tree_identical=True")

    msg = "absorb(%s): graft %s at %s, row and refs in one push" % (args.repo, src_sha[:8], prefix.rstrip("/"))
    commit = git(
        "-C", str(seed), "-c", "user.name=absorb-from-seed", "-c", "user.email=absorb@local",
        "commit-tree", tree, "-p", main_sha, "-m", msg,
    )
    log(logf, "commit=%s" % commit)

    if args.dry_run:
        log(logf, "DRY-RUN: would push %s" % commit)
        return 0

    branch = args.push_branch or "absorb/%s-%s" % (args.repo, commit[:8])

    # COMPARE-AND-SWAP, read before write. refs/src/<repo> is shared mutable state: if two
    # lanes absorb the same repo, the second push silently replaces the first pin and the
    # earlier row's provenance stops matching its own ref. Always record what the remote
    # held; abort when the caller pinned an expectation that no longer holds.
    remote_src_before = git("-C", str(seed), "ls-remote", "origin", src_ref)
    src_before = remote_src_before.split()[0] if remote_src_before.strip() else ""
    log(logf, "refs_src_was=%s" % (src_before or "<absent>"))
    if args.expect_src_sha is not None and src_before != args.expect_src_sha:
        raise Fail(
            "compare-and-swap refused: refs_src_was=%s refs_src_expected=%s. Another lane "
            "changed refs/src/%s after you read it. Re-read, decide which pin is correct, "
            "and re-run. This tool will not overwrite it silently."
            % (src_before or "<absent>", args.expect_src_sha, args.repo)
        )

    git(
        "-C", str(seed), "push", "-q", "origin",
        "%s:refs/heads/%s" % (commit, branch),
        "%s:%s" % (src_ref, src_ref),
        "+%s:%s" % (pres_glob, pres_glob),
    )
    log(logf, "push=ok branch=%s" % branch)

    # POST-PUSH: assert the REMOTE view, never the local one, and never argv.
    remote_row = git("-C", str(seed), "ls-remote", "origin", "refs/heads/%s" % branch)
    remote_src = git("-C", str(seed), "ls-remote", "origin", src_ref)
    remote_pres = git("-C", str(seed), "ls-remote", "origin", pres_glob)
    row_sha = remote_row.split()[0] if remote_row else ""
    src_remote_sha = remote_src.split()[0] if remote_src else ""
    log(logf, "remote_branch=%s" % row_sha)
    log(logf, "remote_refs_src=%s" % src_remote_sha)
    log(logf, "remote_preserved_lines=%d" % len([x for x in remote_pres.splitlines() if x]))

    ok = (row_sha == commit) and (src_remote_sha == src_sha) and bool(remote_pres.strip())
    log(logf, "assert_remote=%s" % ok)
    if not ok:
        raise Fail(
            "post-push assertion failed: branch=%s (want %s) refs_src=%s (want %s) preserved=%s"
            % (row_sha or "MISSING", commit, src_remote_sha or "MISSING", src_sha, bool(remote_pres.strip()))
        )

    log(logf, "OK %s: row %s refs %s content_tree %s" % (args.repo, commit, src_sha, content_tree))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Fail as exc:
        print("ABORT: %s" % exc, file=sys.stderr)
        sys.exit(2)
