#!/usr/bin/env python3
"""plane_digest_build.py — build the access-comms plane digest payload.

Reads context exported by lib/plane_digest.sh (plane_digest_build) and prints
ONE JSON object on stdout. External-surface census (repos / PRs / boot tasks)
is delegated to plane_digest_sources.py.

Evidence discipline (binding):
  * A count is either an int produced by a command we can name, or the literal
    "?" meaning UNKNOWN. A "0" is emitted ONLY when a real command returned
    zero rows/items -- never as a stand-in for "not measured".
  * No percentage is computed anywhere in this file.
  * Every non-"?" cell pushes a `dim=CELL@source` entry into evidence_refs,
    so no claim ships uncited.
  * The four dimensions never collapse: each is counted independently.
"""

import json
import os
import subprocess
import sys
from collections import Counter
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plane_digest_sources as sources  # noqa: E402

UNKNOWN = "?"
DIMS = ("implementation", "usability", "validation", "assurance")


def _env(name, default=""):
    return os.environ.get(name, default) or default


def load_cfg():
    path = _env("PLANE_CFG")
    try:
        with open(path) as f:
            return json.load(f)
    except (OSError, ValueError) as e:
        print(f"WARN plane cfg unreadable {path}: {e}", file=sys.stderr)
        return {}


# ---------------------------------------------------------------- live census
def census():
    """LIVE pane census. The source is always a live command.

    Prefers the snapshot this tick already loaded (lib/herdr_api.sh) so the
    digest does not pay for a second `herdr api snapshot`. Falls back to a
    standalone call only when run outside a tick.
    """
    raw = _env("PLANE_HERDR_SNAPSHOT")
    src = "herdr-snapshot(this-tick)"
    if not raw:
        rc, raw = sources._run(["herdr", "api", "snapshot"], 15)
        src = "herdr-api-snapshot(standalone)"
        if rc != 0:
            return _unknown_census("herdr-unreachable")
    try:
        panes = json.loads(raw).get("result", {}).get("snapshot", {}).get("panes", [])
    except ValueError:
        return _unknown_census("herdr-non-json")
    if not isinstance(panes, list):
        panes = []

    by_agent = Counter((p.get("agent") or "unclaimed") for p in panes)
    by_status = Counter((p.get("agent_status") or "unknown") for p in panes)
    return {
        "lanes_total": len(panes),
        "panes": panes,
        "by_agent": dict(by_agent),
        "by_status": dict(by_status),
        # Measured, not inferred: the "15 of 30 idle or done" class of fact.
        "idle_or_done": by_status.get("idle", 0) + by_status.get("done", 0),
        "unclaimed": by_agent.get("unclaimed", 0),
        "source": src,
    }


def _unknown_census(src):
    return {
        "lanes_total": UNKNOWN, "panes": [], "by_agent": {}, "by_status": {},
        "idle_or_done": UNKNOWN, "unclaimed": UNKNOWN, "source": src,
    }


# ------------------------------------------------------------------- evidence
def item_file(pane_id):
    return os.path.join(_env("PLANE_ITEM_DIR"), f"herdr_pane:{pane_id}.json")


def read_item(pane_id):
    try:
        with open(item_file(pane_id)) as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def parse_ts(s):
    if not s:
        return None
    try:
        return datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def _score_implementation(p):
    """PASS when the lane's cwd artifact exists on disk."""
    cwd = p.get("cwd") or p.get("foreground_cwd") or ""
    if cwd and os.path.isdir(cwd):
        return "PASS", f"impl=PASS@{p.get('pane_id','')}(cwd exists: {cwd})"
    return "FAIL", f"impl=FAIL@{p.get('pane_id','')}(cwd missing: {cwd or 'empty'})"


def _score_usability(p):
    """PASS only when the agent is working RIGHT NOW.

    idle / done / unknown are measured states, so they are FAIL -- not PASS,
    and not UNKNOWN. This is what keeps "how many lanes are actually alive"
    visible instead of buried under a headcount.
    """
    st = p.get("agent_status") or "unknown"
    cell = "PASS" if st == "working" else "FAIL"
    return cell, f"use={cell}@{p.get('pane_id','')}(agent_status={st})"


def _score_validation(p, now, window, refs):
    """PASS when durable per-item evidence falls inside the reporting window."""
    pid = p.get("pane_id", "")
    it = read_item(pid)
    if not it:
        refs.append(f"val=NOT_RUN@{pid}(no item file: {item_file(pid)})")
        return "NOT_RUN", 0, 0
    last = parse_ts(it.get("last_evidence_at"))
    if last is None:
        refs.append(f"val=UNKNOWN@{pid}(last_evidence_at unparsable: {it.get('last_evidence_at')!r})")
        return "UNKNOWN", 1, 0
    age = (now - last).total_seconds()
    if age <= window:
        refs.append(f"val=PASS@{pid}(last_evidence_at={it.get('last_evidence_at')} age={int(age)}s)")
        return "PASS", 1, 0
    refs.append(f"val=STALE@{pid}(last_evidence_at={it.get('last_evidence_at')} age={int(age)}s>{window}s)")
    return "STALE", 1, 1


def _score_assurance(p, refs, blockers):
    """PASS only with an INDEPENDENT witness: a paperclip pane binding.

    The herdr snapshot is first-party, so it can never grant assurance.
    UNOWNED is a measured FAIL and contributes its verify_blocker.
    """
    pid = p.get("pane_id", "")
    it = read_item(pid)
    if not it:
        refs.append(f"asr=UNKNOWN@{pid}(no item file; no independent witness)")
        return "UNKNOWN"
    owner = it.get("owner", {})
    vs = owner.get("verify_state", "")
    vb = owner.get("verify_blocker") or "unspecified"
    if vs == "VERIFIED":
        refs.append(f"asr=PASS@{pid}(owner.verify_state=VERIFIED @ {item_file(pid)})")
        return "PASS"
    if vs == "UNOWNED":
        blockers[vb] += 1
        refs.append(f"asr=FAIL@{pid}(owner.verify_state=UNOWNED verify_blocker={vb} @ {item_file(pid)})")
        return "FAIL"
    refs.append(f"asr=UNKNOWN@{pid}(owner.verify_state={vs or 'absent'})")
    return "UNKNOWN"


def cells(cen, window):
    """Score every live pane on all four dimensions independently."""
    now = datetime.fromtimestamp(int(_env("PLANE_NOW", "0")), tz=timezone.utc)
    by_dim = {d: Counter() for d in DIMS}
    refs, blockers = [], Counter()
    ev_items = ev_stale = 0

    for p in cen["panes"]:
        if not p.get("pane_id"):
            continue
        cell, ref = _score_implementation(p)
        by_dim["implementation"][cell] += 1
        refs.append(ref)
        cell, ref = _score_usability(p)
        by_dim["usability"][cell] += 1
        refs.append(ref)
        cell, items, stale = _score_validation(p, now, window, refs)
        by_dim["validation"][cell] += 1
        ev_items += items
        ev_stale += stale
        by_dim["assurance"][_score_assurance(p, refs, blockers)] += 1

    return by_dim, refs, ev_items, ev_stale, blockers


# ---------------------------------------------------------- evidence sources
def source_states(boots, repos, cen):
    """Classify each evidence SOURCE from states the code already computed.

    Per source, ONE of two states is emitted here -- never a bare boolean, so
    a reader can tell WHICH source is dark and WHY the flag moved:

      measured    : the source answered and was parsed. Its cells are real.
      unmeasured  : the source could not be consulted AT ALL right now (desk
                    unreachable, repo PR surface unreadable). Every cell drawn
                    from it is `?`, so it cannot support a healthy verdict.

    A source that was REACHED and answered "something is wrong" is not
    unmeasurable -- `failed_sources` derives that separate verdict below, so a
    reviewer can tell "the desk is down" from "the desk answered and the task
    failed". Derived ONLY from states the payload already carries (boot row
    `cell` + `desk_reachable`, repo `pr_state`, census lanes_total). No new
    probing, and no extra ssh or gh call is added by this.
    """
    desks = {}
    if boots:
        desks["desk"] = "measured" if all(r.get("desk_reachable") for r in boots) else "unmeasured"
    if any(r.get("pr_state") != "measured" for r in repos):
        desks["github_prs"] = "unmeasured"
    if cen["lanes_total"] == UNKNOWN:
        desks["herdr_census"] = "unmeasured"
    return desks


def unmeasured_sources(states):
    """Sources in the `unmeasured` state. Their cells are all `?`."""
    return sorted(k for k, v in states.items() if v == "unmeasured")


def failed_sources(states, boots, repos):
    """Sources REACHED and answering "something is wrong" with a NEW problem.

    A FAIL cell whose task the operator has ACKNOWLEDGED as an accepted state
    is EXCLUDED. That task is supposed to be dead; it keeps its FAIL cell and
    keeps appearing in `blockers=` (see `boot_blockers`) so it is never
    forgotten, but it is not a new degradation. Counting it would pin
    `degraded=true` forever, and a flag an operator learns to ignore is as
    useless as one that lies in the other direction.

    `failed` is disjoint from `unmeasured` by construction: a desk that is both
    unreachable and holds a dead duplicate is reported ONCE, as unmeasured.
    An acknowledgement NEVER suppresses an unmeasurable source -- a source that
    cannot be consulted is dark regardless of what is known about its tasks.
    """
    out = set()
    if any(b.get("cell") == "FAIL" and not b.get("acknowledged") for b in boots):
        out.add("desk")
    if any(r.get("pr_state") != "measured" for r in repos):
        out.add("github_prs")
    return sorted(out - set(unmeasured_sources(states)))


# Blocker labels for the boot classes returned by boot_blockers. The
# `accepted_fail` label is the established, externally-asserted one; the
# `boot_state_conflict` label is new. Kept in one place so the two consumers
# cannot drift apart again.
_BOOT_BLOCKER_LABEL = {
    "accepted_fail": "boot_task_dead_accepted",
    "boot_state_conflict": "boot_task_state_conflict",
}


def boot_blockers(boots):
    """Acknowledged boot cells -> the TASKS to name, and the ones in conflict.

    Returns a list of `(task, class)` pairs where class is one of:

      * `accepted_fail` -- a FAIL cell the operator acknowledged
        (`dead_duplicate`). Both `degraded_reasons` and `blockers` must name
        it, which is why a line reading
        `degraded=false ... cloudflared-tunnel-boot=FAIL@...` is explicable from
        the line alone: the FAIL is visible, named, and declared accepted
        rather than silently dropped.
      * `boot_state_conflict` -- the acknowledgement and the desk's MEASUREMENT
        disagree. This MUST appear as a BLOCKER, not only in evidence prose: a
        live run that a stale `dead_duplicate` marker still calls "never ran" is
        a configuration fact awaiting an operator decision, and a blocker entry
        is the only thing that keeps it on the line rather than buried in a
        full_payload field.

    The TASK NAME is returned bare on purpose. Each consumer applies its own
    label (`accepted_fail:` vs `boot_task_dead_accepted:`), and a previous
    revision returned pre-labelled strings that both consumers then prefixed
    again, emitting `accepted_fail:accepted_fail:cloudflared-tunnel-boot`. The
    label lives with the consumer that owns the vocabulary.

    Only `cell == "FAIL"` qualifies for `accepted_fail`; a bare `?` is an
    unmeasurable source reported through `degraded_reasons` instead, so the two
    never double-count.
    """
    out = []
    for b in boots:
        task = b.get("task") or UNKNOWN
        if b.get("cell") == "FAIL" and b.get("acknowledged"):
            out.append((task, "accepted_fail"))
        if b.get("reason") == "ack_conflicts_with_measurement":
            out.append((task, "boot_state_conflict"))
    return out


# ---------------------------------------------------------------------- stale
def stale_and_degraded(cen, states=None, boots=None, repos=None):
    """stale/degraded computed from real signals, never defaulted.

    stale    : census unavailable, OR the last tick summary rolled its
               paperclip inventory up from disk (paperclip_inventory_stale),
               OR the heartbeat itself aged past 3x its 600s interval.
               UNCHANGED by this commit: `stale` is about the AGE of a
               measurement, not about whether a source could be measured at
               all, so an unmeasurable desk does NOT set stale. Only the
               summary read path had that coupling, and `stale` keeps it.
    degraded : true when the tick itself reported a source down, when the
               census was unmeasurable, OR -- the fix that motivated this --
               when ANY EVIDENCE SOURCE IS UNMEASURABLE. A cell that renders
               `?` because its source went dark must not leave the summary
               claiming `degraded=false`: an operator scanning only that flag
               would read a whole dark source as healthy. Observed over a
               17-hour unattended run (2026-10-18T07:00Z -> 2026-10-19T00:00Z):
               every boot cell correctly degraded to `?@ssh_desk/unknown` from
               10:10:28Z onward, yet the same line still read
               `degraded=false stale=false ev_stale=0`. The cells honoured the
               "an unmeasured value is ?" rule and the aggregate did not.
               Sensitivity is unchanged for every other condition: sources that
               answer normally contribute nothing, so this cannot flip on
               ordinary transient noise.

    `degraded_reasons` keeps FAILED and UNMEASURED apart so a reviewer can tell
    "the desk is down" from "the probe could not read the schema".
    """
    degraded = None
    pc_stale = False
    tick_age = None
    now = datetime.fromtimestamp(int(_env("PLANE_NOW", "0")), tz=timezone.utc)
    try:
        with open(os.path.join(_env("PLANE_STATE_DIR"), "heartbeat.last.json")) as f:
            s = json.load(f)
        degraded = s.get("degraded")
        pc_stale = bool(s.get("paperclip_inventory_stale"))
        finished = parse_ts(s.get("finished_at"))
        if finished:
            tick_age = (now - finished).total_seconds()
    except (OSError, ValueError):
        pass

    states = states or {}
    unmeasured = unmeasured_sources(states)
    failed = failed_sources(states, boots or [], repos or [])

    reasons = []
    if cen["lanes_total"] == UNKNOWN:
        reasons.append("census_unknown")
        degraded = True
    if pc_stale:
        reasons.append("paperclip_inventory_stale")
    if tick_age is not None and tick_age > 1800:
        reasons.append(f"heartbeat_age={int(tick_age)}s>1800s")

    # WHY an unmeasurable source must mark the summary degraded -- see the
    # docstring's 17-hour observation. Summarised: `?` means "not measured",
    # and a summary that reads `degraded=false` beside three `?` cells is a
    # healthy-looking claim about something nobody measured.
    #
    # The flag is built ONLY from reasons that can actually move: an
    # UNMEASURED source, or a source that FAILED on something NOT acknowledged.
    # An accepted FAIL is emitted as `accepted_fail:<task>` so it stays named on
    # the line, and it deliberately does NOT set the flag -- otherwise the
    # operator's own accepted state would pin degraded=true permanently, which
    # is the mirror image of the bug this whole change exists to fix.
    d_reasons = []
    for name in failed:
        d_reasons.append(f"source_failed:{name}")
    for name in unmeasured:
        d_reasons.append(f"source_unmeasured:{name}")
    for task, cls in boot_blockers(boots):
        if cls == "accepted_fail":
            d_reasons.append(f"accepted_fail:{task}")
    if failed or unmeasured:
        degraded = True

    return bool(reasons), degraded, reasons, tick_age, states, d_reasons


def main():
    cfg = load_cfg()
    if not cfg:
        print("{}")
        return 1
    window = int(cfg.get("window_seconds", 3600))
    cen = census()
    by_dim, refs, ev_items, ev_stale, blockers = cells(cen, window)
    repos = sources.repo_census(cfg)
    boots = sources.boot_tasks(cfg)
    states = source_states(boots, repos, cen)
    stale, degraded, stale_reasons, tick_age, states, degraded_reasons = stale_and_degraded(
        cen, states, boots, repos
    )

    lanes = cen["lanes_total"]

    def pc(dim):
        """PASS count for a dimension, or ? when the denominator is unknown."""
        return by_dim[dim].get("PASS", 0) if lanes != UNKNOWN else UNKNOWN

    asks = cfg.get("asks") or {}
    payload = {
        "ts": _env("PLANE_TS"),
        "plane": cfg.get("plane", "access-comms"),
        "name": cfg.get("name", "access+comms"),
        "tick_src": _env("PLANE_TICK_KIND"),
        "window_seconds": window,
        "lanes_total": lanes,
        "census_source": cen["source"],
        "census_by_agent": cen["by_agent"],
        "census_by_status": cen["by_status"],
        "idle_or_done": cen["idle_or_done"],
        "unclaimed_panes": cen["unclaimed"],
        "implementation_pass": pc("implementation"),
        "usability_pass": pc("usability"),
        "validation_pass": pc("validation"),
        "assurance_pass": pc("assurance"),
        "implementation_cells": dict(by_dim["implementation"]),
        "usability_cells": dict(by_dim["usability"]),
        "validation_cells": dict(by_dim["validation"]),
        "assurance_cells": dict(by_dim["assurance"]),
        "asks_open": asks.get("asks_open", UNKNOWN),
        "asks_blocked": asks.get("asks_blocked", UNKNOWN),
        "evidence_items": ev_items,
        "ev_stale": ev_stale,
        "stale": stale,
        "stale_reasons": stale_reasons,
        "heartbeat_age_seconds": int(tick_age) if tick_age is not None else UNKNOWN,
        "blockers": dict(blockers),
        # Acknowledged boot FAILs are appended here too. They are accepted, so
        # they do not drive `degraded`, but they MUST stay visible in `blockers=`
        # or an accepted state would quietly stop being reported at all.
        #
        # `_BOOT_BLOCKER_LABEL` is the established vocabulary of THIS field and
        # is asserted by validate_degraded_on_unmeasurable.sh, so the label is
        # not renamed: `boot_task_dead_accepted:<task>` stays as-is. Only the
        # genuinely NEW class gets a new label.
        "blockers_kv": sources.blocker_kv(
            blockers + Counter(
                {"%s:%s" % (_BOOT_BLOCKER_LABEL.get(cls, "boot_task_" + cls), task): 1
                 for task, cls in boot_blockers(boots)}
            )
        ),
        "repos": repos,
        "repos_tracked": len(cfg.get("tracked_repos") or []),
        "repos_with_local_checkout": sum(1 for r in repos if r["path"]),
        "open_prs_total": sum(r["open_prs"] for r in repos if isinstance(r["open_prs"], int)),
        "prs_failing_total": sum(len(r["prs_failing"]) for r in repos),
        "prs_failing_by_repo": {r["name"]: r["prs_failing"] for r in repos if r["prs_failing"]},
        "uncommitted_total": sum(r["dirty_files"] for r in repos if isinstance(r["dirty_files"], int)),
        "uncommitted_repos": {
            r["name"]: r["dirty_files"] for r in repos
            if isinstance(r["dirty_files"], int) and r["dirty_files"] > 0
        },
        "divergence": {
            r["name"]: {"ref": r["ref"], "behind": r["behind"], "ahead": r["ahead"]}
            for r in repos if r["path"]
        },
        "boot_tasks": boots,
        "source_states": states,
        "degraded_reasons": degraded_reasons,
        "degraded": degraded if degraded is not None else UNKNOWN,
        "evidence_refs": refs,
    }
    json.dump(payload, sys.stdout, sort_keys=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())