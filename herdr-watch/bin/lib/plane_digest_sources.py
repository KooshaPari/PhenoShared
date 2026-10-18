#!/usr/bin/env python3
"""plane_digest_sources.py — external-surface census for the plane digest.

Everything the digest reports about repos, PRs and boot tasks lives here so
the cell-scoring module stays focused on the four dimensions.

Binding rules (from the plane spec + the Session B audit):
  * Repos are DISCOVERED under configured roots, then queried. A tracked repo
    with no local checkout is reported with local state UNKNOWN and is still
    queried on GitHub — never silently skipped. That is exactly how KCode
    (7 open PRs, no local checkout) was invisible before.
  * Divergence always NAMES the ref it was compared against. Without the ref
    "173 ahead / 2 behind" is meaningless — and the two orders of the same
    `rev-list --left-right` output are opposites, so the direction is
    normalized to (behind, ahead) relative to the named ref.
  * Boot tasks require POSITIVE evidence (loaded label + plist on disk) to
    render PASS. A disabled or absent task renders FAIL/UNKNOWN. Nothing here
    repairs, renames, enables or deletes a plist.
  * No percentage is computed in this file.
"""

import json
import os
import subprocess
from collections import Counter

UNKNOWN = "?"


def _run(argv, timeout, cwd=None):
    """Run argv, return (rc, stdout). Never raises."""
    try:
        p = subprocess.run(argv, capture_output=True, text=True, timeout=timeout, cwd=cwd)
        return p.returncode, p.stdout
    except Exception:
        return 124, ""


# ---------------------------------------------------------------- repo locate
def discover_repos(cfg):
    """Locate tracked repos by scanning repo_roots for real git checkouts.

    Matching is CASE-INSENSITIVE but the result is keyed by the on-disk
    casing, because macOS APFS is case-insensitive by default: `Khostty` and
    `khostty` are the SAME directory and must not become two census rows.
    """
    roots = cfg.get("repo_roots") or []
    wanted = {w.lower() for w in (cfg.get("tracked_repos") or [])}
    max_scan = int((cfg.get("repo_policy") or {}).get("max_local_scan", 25))
    found = {}
    seen_lower = set()
    scanned = 0
    for root in roots:
        if not os.path.isdir(root) or scanned >= max_scan:
            continue
        try:
            entries = sorted(os.listdir(root))
        except OSError:
            continue
        for name in entries:
            key = name.lower()
            if key not in wanted or key in seen_lower:
                continue
            p = os.path.join(root, name)
            if not os.path.isdir(os.path.join(p, ".git")):
                continue
            scanned += 1
            seen_lower.add(key)
            found[name] = p
    return found


def owner_repo(path, timeout):
    """Parse `owner/name` out of the origin remote URL, or None."""
    rc, url = _run(["git", "-C", path, "remote", "get-url", "origin"], timeout)
    if rc != 0 or not url.strip():
        return None
    u = url.strip().removesuffix(".git")
    if u.startswith("git@github.com:"):
        return u.split("github.com:", 1)[1].strip("/")
    if "github.com" in u:
        parts = u.split("github.com", 1)[1].lstrip(":/").split("/")
        if len(parts) >= 2:
            return f"{parts[0]}/{parts[1]}"
    return None


def repo_local_state(path, timeout):
    """Uncommitted count + divergence, NAMING the ref compared against.

    `git rev-list --left-right --count <ref>...HEAD` prints (only-in-ref,
    only-in-HEAD) == (behind, ahead). Normalized to that order so the digest
    cannot print the inverse of the truth.
    """
    out = {"dirty_files": UNKNOWN, "behind": UNKNOWN, "ahead": UNKNOWN, "ref": None}
    rc, r = _run(["git", "-C", path, "status", "--porcelain"], timeout)
    if rc == 0:
        out["dirty_files"] = sum(1 for l in r.splitlines() if l.strip())

    rc2, remote_head = _run(
        ["git", "-C", path, "symbolic-ref", "--short", "refs/remotes/origin/HEAD"], timeout
    )
    if rc2 == 0 and remote_head.strip():
        out["ref"] = "origin/" + remote_head.strip().split("/", 1)[-1]
    else:
        rc3, up = _run(["git", "-C", path, "rev-parse", "--abbrev-ref", "@{upstream}"], timeout)
        if rc3 == 0 and up.strip():
            out["ref"] = up.strip()

    if out["ref"]:
        rc, counts = _run(
            ["git", "-C", path, "rev-list", "--left-right", "--count", f"{out['ref']}...HEAD"], timeout
        )
        if rc == 0:
            parts = counts.split()
            if len(parts) == 2 and parts[0].isdigit() and parts[1].isdigit():
                out["behind"] = int(parts[0])
                out["ahead"] = int(parts[1])
    return out


# ------------------------------------------------------------------- GitHub PRs
PR_QUERY = """
query($owner:String!,$name:String!){
  repository(owner:$owner,name:$name){
    name
    pullRequests(states:OPEN, first:50){
      totalCount
      nodes{ number statusCheckRollup { state } }
    }
  }
}
"""


def open_prs(owner_repo_name, timeout):
    """Open PR total + the numbers of PRs whose check rollup is FAILURE.

    Returns None when the query could not be answered; the caller then marks
    the PR surface UNKNOWN rather than defaulting to 0.
    """
    if not owner_repo_name or owner_repo_name.count("/") != 1:
        return None
    owner, name = owner_repo_name.split("/", 1)
    rc, out = _run(
        [
            "gh", "api", "graphql",
            "-f", f"query={PR_QUERY}",
            "-F", f"owner={owner}", "-F", f"name={name}",
        ],
        timeout,
    )
    if rc != 0 or not out.strip():
        return None
    try:
        d = (json.loads(out).get("data") or {}).get("repository")
        if not d:
            return None
        prs = d.get("pullRequests") or {}
        failing = sorted(
            n["number"]
            for n in (prs.get("nodes") or [])
            if ((n.get("statusCheckRollup") or {}).get("state")) == "FAILURE"
        )
        return {"total": prs.get("totalCount", UNKNOWN), "failing": failing}
    except ValueError:
        return None


def repo_census(cfg):
    """One row per tracked repo: local state + GitHub PR surface."""
    found = discover_repos(cfg)
    policy = cfg.get("repo_policy") or {}
    t = int(policy.get("per_repo_timeout_seconds", 6))
    gh_t = int(policy.get("pr_timeout_seconds", 20))
    rows = []

    def row(name, path, gh_name, prs, local):
        return {
            "name": name,
            "path": path,
            "github": gh_name,
            "open_prs": (prs or {}).get("total", UNKNOWN),
            "prs_failing": (prs or {}).get("failing", []),
            "pr_state": "measured" if prs else "UNKNOWN",
            **local,
        }

    for name, path in sorted(found.items()):
        gh_name = owner_repo(path, t)
        rows.append(row(name, path, gh_name, open_prs(gh_name, gh_t), repo_local_state(path, t)))

    # No local checkout: local state UNKNOWN, GitHub still queried. Compared
    # case-insensitively so an on-disk `khostty` does not also produce a
    # `Khostty` row against a checkout that was already measured.
    on_disk = {n.lower() for n in found}
    for name in sorted(cfg.get("tracked_repos") or []):
        if name.lower() in on_disk:
            continue
        gh_name = f"KooshaPari/{name}"
        rows.append(
            row(
                name, None, gh_name, open_prs(gh_name, gh_t),
                {"dirty_files": UNKNOWN, "behind": UNKNOWN, "ahead": UNKNOWN, "ref": None},
            )
        )
    return rows


# ------------------------------------------------------------------ boot tasks
def boot_tasks(cfg):
    """Positive-evidence-only boot check.

    PASS requires BOTH a loaded label AND a plist on disk. A `.plist.disabled`
    is reported verbatim as FAIL with its path -- it is never renamed, enabled
    or removed here.

    A task entry is `{task, label?, match?}`. `label` is the launchd label to
    look for; `match` is a substring used when the label is unknown (defaults
    to `task`). Matching is case-insensitive because APFS is.
    """
    labels = cfg.get("boot_tasks") or []
    rc, loaded = _run(["launchctl", "list"], 10)
    loaded_set = {ln.split()[-1].strip().lower() for ln in loaded.splitlines() if ln.split()}
    dirs = [os.path.expanduser(p) for p in ("~/Library/LaunchAgents", "~/Library/LaunchDaemons")]
    inventory = {}
    for d in dirs:
        if os.path.isdir(d):
            for fn in os.listdir(d):
                inventory[fn.lower()] = os.path.join(d, fn)

    rows = []
    for entry in labels:
        if isinstance(entry, str):
            entry = {"task": entry}
        task = entry.get("task", UNKNOWN)
        needle = (entry.get("match") or task).lower()
        # Exact label first, then substring over both loaded labels and plists.
        hit_loaded = [l for l in loaded_set if l == needle or needle in l]
        plist = next((v for k, v in inventory.items() if k.endswith(".plist") and needle in k), None)
        disabled = next((v for k, v in inventory.items() if k.endswith(".disabled") and needle in k), None)

        if hit_loaded and plist:
            cell, ev, src = "PASS", "loaded in `launchctl list` AND plist present", plist
        elif hit_loaded:
            cell, ev, src = "UNKNOWN", "label loaded but no plist on disk", "launchctl list:" + ",".join(hit_loaded)
        elif disabled:
            cell, ev, src = (
                "FAIL",
                "plist present but DISABLED (*.plist.disabled) and NOT in `launchctl list`; "
                "no reboot-survival evidence. NOT repaired by this digest (operator decision).",
                disabled,
            )
        elif plist:
            cell, ev, src = (
                "FAIL",
                "plist present but label NOT in `launchctl list` (not loaded; no reboot-survival evidence)",
                plist,
            )
        else:
            cell, ev, src = (
                UNKNOWN,
                "no plist matching this task under ~/Library/LaunchAgents|LaunchDaemons; "
                "boot-survival is UNVERIFIED (a task with no launchd artifact cannot survive a reboot)",
                "ls ~/Library/LaunchAgents",
            )
        rows.append({"task": task, "cell": cell, "evidence": ev, "source": src})
    return rows


def blocker_kv(blockers):
    """Top verify_blocker values, counted, comma-joined; `-` when none."""
    return ",".join(f"{k}x{v}" for k, v in Counter(blockers).most_common(4)) or "-"