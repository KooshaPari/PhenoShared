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

import plane_digest_desk as desk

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


def _mac_launchd_signal(needle):
    """Mac-side launchd facts for one task: (cell_hint, detail, path).

    This is an ADDITIONAL signal, not the primary one. The three boot tasks in
    this plane are WINDOWS Scheduled Tasks on the desk, so a Mac launchd
    artifact is neither necessary nor sufficient for them -- but a task CAN
    legitimately be disabled on the Mac too, and "disabled on BOTH ends" is the
    useful truth. So the Mac side is read and reported, never used to overturn
    desk-derived evidence.
    """
    rc, loaded = _run(["launchctl", "list"], 10)
    loaded_set = {ln.split()[-1].strip().lower() for ln in loaded.splitlines() if ln.split()}
    dirs = [os.path.expanduser(p) for p in ("~/Library/LaunchAgents", "~/Library/LaunchDaemons")]
    inventory = {}
    for d in dirs:
        if os.path.isdir(d):
            for fn in os.listdir(d):
                inventory[fn.lower()] = os.path.join(d, fn)

    hit_loaded = [l for l in loaded_set if l == needle or needle in l]
    plist = next((v for k, v in inventory.items() if k.endswith(".plist") and needle in k), None)
    disabled = next((v for k, v in inventory.items() if k.endswith(".disabled") and needle in k), None)

    if disabled:
        return "mac_disabled", "Mac plist present but *.plist.disabled and NOT loaded", disabled
    if hit_loaded and plist:
        return "mac_active", "Mac plist present AND label in `launchctl list`", plist
    if plist:
        return "mac_unloaded", "Mac plist present but label NOT in `launchctl list`", plist
    return "mac_absent", "no Mac plist under ~/Library/LaunchAgents|LaunchDaemons", "ls ~/Library/LaunchAgents"


_ACK_ALWAYS = (
    # Fields that mean "the operator has ACKNOWLEDGED this as an accepted
    # state" and therefore mark the entry regardless of value. Extend this
    # tuple when a new acknowledgement flag is introduced -- never a task-name
    # list: the names live in the plane config, the semantics live here.
    "dead_duplicate",
)
# Acknowledgement flags that only count when truthy. `false`/`null`/absent means
# NOT acknowledged, which is the fail-safe direction.
_ACK_WHEN_TRUE = ("acknowledged",)


def _acknowledged(entry):
    """Does the plane config mark this boot task as an ACKNOWLEDGED state?

    A task the operator has ACCEPTED as-is (it is supposed to be dead, a known
    duplicate, a permanently-disabled leftover) keeps its FAIL cell and keeps
    appearing in `blockers=`, but must NOT drive the top-level `degraded`
    aggregate: a flag pinned permanently true by an accepted state is exactly
    as useless to an operator as one pinned permanently false.

    Read from the config, never from a hardcoded task-name list in code.
    """
    for k in _ACK_ALWAYS:
        if entry.get(k):
            return True
    for k in _ACK_WHEN_TRUE:
        if entry.get(k) is True:
            return True
    return False


# ------------------------------------------------------------------ boot tasks
def boot_tasks(cfg):
    """Desk-primary boot check, with the Mac launchd side kept as a signal.

    PRIMARY SOURCE is the desk's Windows Scheduled Tasks, reached over ssh,
    because `tracera-origin-boot`, `imbridge-boot` and `cloudflared-tunnel-boot`
    are WINDOWS tasks on the desk. The previous implementation looked for
    `~/Library/LaunchAgents` on the Mac -- the WRONG MACHINE -- so it could
    never have granted PASS to any of them and reported `?` for two that are
    in fact reboot-proven and healthy.

    Decision rules (see plane_digest_desk.score for the full contract):
      PASS    : Enabled AND last run STRICTLY AFTER LastBootUpTime AND result 0.
      UNKNOWN : exists + Enabled but never ran, or last run has no post-boot
                proof. NEVER PASS on "Enabled" alone.
      FAIL    : Disabled on the desk, a known-dead duplicate, or a post-boot
                run that returned non-zero. Cites the evidence path.
      UNKNOWN : desk unreachable / task absent / fields unparseable -- with the
                reason. NEVER 0 and NEVER PASS.

    A task entry is `{task, label?, match?, dead_duplicate?}`. `dead_duplicate`
    marks a task known to be a non-functional duplicate (operator-verified);
    that is a measured FAIL on its own facts, cited with the reason.

    Nothing here creates, starts, stops, enables, disables, renames or deletes
    anything, on either machine.
    """
    labels = cfg.get("boot_tasks") or []
    cen = desk.census(cfg)

    # An unreachable desk is UNMEASURED, not a FAIL: every task renders `?` with
    # the reachability reason, and the Mac signal is still reported alongside so
    # a reader can see what is known from this side.
    rows = []
    for entry in labels:
        if isinstance(entry, str):
            entry = {"task": entry}
        task = entry.get("task", UNKNOWN)
        needle = (entry.get("match") or task).lower()
        mac_hint, mac_detail, mac_path = _mac_launchd_signal(needle)
        # Whether the operator has ACCEPTED this task's state as-is. Carried on
        # the row so the summary can exclude an accepted FAIL from the degraded
        # aggregate without re-reading the config or the evidence prose. The
        # CELL is unaffected: an acknowledged dead task still renders FAIL.
        ack = _acknowledged(entry)

        if not cen["reachable"]:
            cell, ev = UNKNOWN, (
                "desk UNREACHABLE (%s); reboot-survival UNMEASURED — not PASS, not 0. "
                "Mac side: %s" % (cen["reason"], mac_detail)
            )
            src = "%s | mac:%s" % (cen["source"], mac_path)
            # `desk_reachable` is the SOURCE-level state behind this row. The
            # summary flag reads it so a dark desk makes degraded=true without
            # the renderer having to re-parse the evidence prose.
            rows.append({"task": task, "cell": cell, "evidence": ev, "source": src,
                         "desk_reachable": False, "acknowledged": ack})
            continue

        scored = desk.score(
            task, cen["tasks"].get(task), cen["boot_dt"], cen["boot_offset"], cen["boot_time"]
        )
        cell, ev, src = scored["cell"], scored["evidence"], scored["source"]
        # The parser's reason token names WHICH branch fired (no_state_field,
        # runtime_status_only, run_in_flight). It is carried through so the
        # renderer can emit a distinguishable one-line slug instead of
        # collapsing every `?` into the single ambiguous `unknown`.
        reason = scored.get("reason")

        # An operator-verified dead duplicate is a measured FAIL regardless of
        # how the desk currently reports the task's configured state.
        if entry.get("dead_duplicate"):
            measured_opposite = cell == "PASS"
            cell = "FAIL"
            ev = "%s | KNOWN DEAD DUPLICATE per operator audit (never ran; superseded)" % ev
            src = "%s | %s" % (src, entry.get("dead_reason", "duplicate"))
            if measured_opposite:
                # CONFLICT, never resolved by softening. The acknowledgement is
                # the operator's to change; the cell still shows MEASURED
                # reality, and the disagreement is stated outright so a reader
                # cannot mistake an accepted marker for a current fact.
                ev = (
                    "%s | CONFIG CONFLICT: config marks this task a dead_duplicate "
                    "(never ran) but the desk MEASURED it as a successful post-boot "
                    "run. The cell follows the MEASUREMENT; the acknowledgement is "
                    "stale and is the operator's to update." % ev
                )
                reason = "ack_conflicts_with_measurement"

        # Append the Mac-side fact so "disabled on BOTH ends" stays visible: a
        # task disabled on the Mac AND dead on the desk is a whole-plane fact
        # that neither machine's view can show on its own.
        if mac_hint == "mac_disabled":
            ev = "%s | mac: %s (DISABLED ON BOTH ENDS)" % (ev, mac_detail)
        else:
            ev = "%s | mac: %s" % (ev, mac_detail)
        src = "%s | mac:%s" % (src, mac_path)
        # The desk WAS reachable on this row, so the source is measured even
        # when the cell itself is FAIL/UNKNOWN. A FAIL cell is a measured
        # failure, not an unmeasurable source, and the two must not collapse.
        rows.append({"task": task, "cell": cell, "evidence": ev, "source": src,
                     "desk_reachable": True, "acknowledged": ack, "reason": reason})

    return rows


def blocker_kv(blockers):
    """Top verify_blocker values, counted, comma-joined; `-` when none."""
    return ",".join(f"{k}x{v}" for k, v in Counter(blockers).most_common(4)) or "-"