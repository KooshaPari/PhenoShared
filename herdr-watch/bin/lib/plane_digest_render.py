#!/usr/bin/env python3
"""plane_digest_render.py — render the digest payload as the canonical line.

Reads the payload JSON on stdin, writes the body of ONE `plane_digest` log
line on stdout. The surrounding `<ts> [heartbeat] ` prefix is added by the
project's own `log()` (lib/env.sh:44-46), so this must NOT emit the prefix.

Template (spec §(c), verbatim):
  {ts} [heartbeat] plane_digest plane=access-comms name="access+comms"
  tick_src={tick_src} window=3600s lanes={lanes_total} impl={impl_p}/{lanes_total}
  use={use_p}/{lanes_total} val={val_p}/{lanes_total} asr={asr_p}/{lanes_total}
  asks_open={asks_open} asks_blocked={asks_blocked} evidence_items={ev_items}
  ev_stale={ev_stale} stale={stale_flag} blockers={blockers_kv}
  evidence={evidence_refs} degraded={degraded}

The `{ts}` and `[heartbeat]` prefix of that template are ALREADY emitted by
`log()` (lib/env.sh:44-46), which does `printf '%s [heartbeat] %s\n'` with its
own `date -u`. So this renderer must NOT emit a second timestamp -- doing so
produced a double-timestamp line during validation. The payload's own `ts` is
kept as the build-time reference and is not repeated here.

Rendered as one physical line. The four dimensions are printed as
`<pass_count>/<denominator>` COUNTS -- never as a percentage. The extra surfaces
the template does not have room for (census breakdown, failing PRs, uncommitted
work, divergence, boot tasks) are appended as their own key=value pairs rather
than being silently dropped, because dropping them is exactly how KCode and 57
uncommitted files went missing before.
"""

import json
import sys

MAX_EVIDENCE_REFS = 8
# Per-repo cap on enumerated failing PR numbers in the ONE-LINE log. The COUNT
# stays exact in `prs_failing=`; the enumeration is a sample with a pointer to
# the full list, because a log line with 240 PR numbers is unreadable and gets
# truncated by every log reader. The full set is never lost -- it stays in
# state/plane_digest.last.json under prs_failing_by_repo.
MAX_PRS_PER_REPO = 6


def _clip_prs(mapping):
    """`{repo: [numbers]}` -> compact, capped, with an honest remainder."""
    if not mapping:
        return ""
    out = []
    for repo, nums in sorted(mapping.items()):
        shown = ",".join(str(x) for x in nums[:MAX_PRS_PER_REPO])
        if len(nums) > MAX_PRS_PER_REPO:
            shown += ",+%d_more" % (len(nums) - MAX_PRS_PER_REPO)
        out.append("%s:%s" % (repo, shown))
    return ";".join(out)


def main():
    try:
        d = json.load(sys.stdin)
    except ValueError:
        return 1
    if not d or d.get("failed"):
        # A failed build never emits a digest line that looks like a verdict.
        return 1

    lanes = d.get("lanes_total", "?")
    window = d.get("window_seconds", 3600)

    parts = [
        'plane=%s' % d.get("plane", "access-comms"),
        'name="%s"' % d.get("name", "access+comms"),
        "tick_src=%s" % d.get("tick_src", "?"),
        "window=%ss" % window,
        "lanes=%s" % lanes,
        "impl=%s/%s" % (d.get("implementation_pass", "?"), lanes),
        "use=%s/%s" % (d.get("usability_pass", "?"), lanes),
        "val=%s/%s" % (d.get("validation_pass", "?"), lanes),
        "asr=%s/%s" % (d.get("assurance_pass", "?"), lanes),
        "asks_open=%s" % d.get("asks_open", "?"),
        "asks_blocked=%s" % d.get("asks_blocked", "?"),
        "evidence_items=%s" % d.get("evidence_items", "?"),
        "ev_stale=%s" % d.get("ev_stale", "?"),
        "stale=%s" % ("true" if d.get("stale") else "false"),
        "blockers=%s" % (d.get("blockers_kv") or "-"),
        "degraded=%s" % ("true" if d.get("degraded") is True else
                         "false" if d.get("degraded") is False else "?"),
    ]

    # -- Census detail: the measured breakdown that a bare headcount hides.
    by_agent = d.get("census_by_agent") or {}
    by_status = d.get("census_by_status") or {}
    parts.append(
        "census={src}|idle_or_done={iod}/{lanes}|unclaimed={uc}|agents={ag}|status={st}".format(
            src=d.get("census_source", "?"),
            iod=d.get("idle_or_done", "?"),
            lanes=lanes,
            uc=d.get("unclaimed_panes", "?"),
            ag=_flat(by_agent) or "none",
            st=_flat(by_status) or "none",
        )
    )

    # -- Repo / PR / work surface.
    parts.append(
        "repos={t}/{t}(local={l})|prs_open={po}|prs_failing={pf}".format(
            t=d.get("repos_tracked", "?"),
            l=d.get("repos_with_local_checkout", "?"),
            po=d.get("open_prs_total", "?"),
            pf=d.get("prs_failing_total", "?"),
        )
    )
    failing = d.get("prs_failing_by_repo") or {}
    if failing:
        parts.append("prs_failing_by=" + _clip_prs(failing))
    uncommitted = d.get("uncommitted_repos") or {}
    if uncommitted:
        parts.append(
            "uncommitted=%s(%s)" % (
                d.get("uncommitted_total", "?"),
                ";".join("%s=%s" % (k, v) for k, v in sorted(uncommitted.items())),
            )
        )
    div = d.get("divergence") or {}
    if div:
        parts.append(
            "divergence="
            + ";".join(
                "%s:%s %s/%s" % (k, v.get("ref") or "ref=?", v.get("behind", "?"), v.get("ahead", "?"))
                for k, v in sorted(div.items())
            )
        )

    # -- Boot tasks: UNKNOWN unless positively proven.
    # The one-line log is space-delimited, so the in-line citation is the
    # space-free desk QUERY (who was asked, and whether the run beat boot).
    # Full evidence prose and full filesystem paths stay in the state JSON, which
    # the line already points at via full_payload=; truncating them here is what
    # keeps the field greppable and stops a 3KB line from becoming unreadable.
    boots = d.get("boot_tasks") or []
    if boots:
        parts.append("boot=" + ";".join("%s=%s@%s" % (b.get("task"), b.get("cell", "?"), _boot_src(b)) for b in boots))

    parts.append("stale_reasons=%s" % (";".join(d.get("stale_reasons") or []) or "none"))
    # WHY: `degraded=true` alone does not say WHICH source went dark, and a
    # reviewer must be able to tell "the desk is down" from "the desk answered
    # and a task failed" from "GitHub could not be read". `unmeasured` means the
    # source could not be consulted, so its cells are `?` and nothing about it
    # supports a healthy verdict. Tokens are space-free and comma-joined so
    # this field cannot be truncated at the first space.
    parts.append(
        "degraded_reasons=%s" % (",".join(d.get("degraded_reasons") or []) or "none")
    )
    src_states = d.get("source_states") or {}
    if src_states:
        parts.append(
            "sources=%s"
            % ",".join("%s:%s" % (k, v) for k, v in sorted(src_states.items()))
        )
    parts.append("hb_age_s=%s" % d.get("heartbeat_age_seconds", "?"))
    parts.append("full_payload=state/plane_digest.last.json")

    # -- Evidence refs: sampled and cited. `evidence=` MUST be present even
    #    when empty, so a reader can tell "no cells scored" from "not emitted".
    refs = d.get("evidence_refs") or []
    shown = refs[:MAX_EVIDENCE_REFS]
    ev = ";".join(shown) if shown else "none"
    if len(refs) > MAX_EVIDENCE_REFS:
        ev += ";+%d_more_in_state_json" % (len(refs) - MAX_EVIDENCE_REFS)
    parts.append("evidence=%s" % ev)

    # `log()` supplies the `<ts> [heartbeat] ` prefix; emit the BODY only.
    sys.stdout.write("%s\n" % " ".join(parts))
    return 0


def _boot_src(b):
    """Space-free citation for the one-line boot field.

    The log line is space-delimited, so a citation containing spaces would be
    truncated by every reader at the first space (that is exactly how the old
    `?@ls ~/Library/LaunchAgents` field was clipped). This returns a compact
    slug instead:

        ssh_desk/post_boot_result_0   ran after boot, returned 0
        ssh_desk/never_ran            exists + Enabled but never executed
        ssh_desk/disabled_both_ends   dead on the desk AND disabled on the Mac
        ssh_desk/no_state_field       desk ANSWERED, task found, state field missing
        ssh_desk/runtime_status_only  only a Status phase, no configured state
        ssh_desk/run_in_flight        0x41301: the run is still running
        ssh_desk/pre_boot_run         Enabled, but last run predates boot
        ssh_desk/unknown              measured but no post-boot proof

    A `?` MUST say WHY it is unknown. Before this mapping existed, the same
    `ssh_desk/unknown` slug was emitted for two completely different faults --
    (a) the desk could not be consulted at all, and (b) the desk answered and
    the task was found but its state could not be read. An operator reading one
    log line could not tell "the machine is dark" from "my parser is wrong".
    Each now has its own slug, and an UNREACHABLE desk keeps the plain
    `unknown` slug, so the two remain separable.

    The slug is derived from the SAME cell + evidence + source the state JSON
    carries in full, so the one-line field can never disagree with the payload.
    """
    src = (b.get("source") or "?").replace("\n", " ")
    ev = (b.get("evidence") or "").replace("\n", " ")
    cell = b.get("cell", "?")
    reason = b.get("reason") or ""
    marker = "ssh_desk" if src.startswith("ssh desk") else "mac"
    # Reason tokens are the authoritative signal when the parser attached one:
    # they name the specific branch rather than re-deriving it from prose.
    if reason in ("no_state_field", "runtime_status_only", "run_in_flight",
                  "unrecognised_status"):
        tail = reason
    elif "DISABLED ON BOTH ENDS" in ev:
        tail = "disabled_both_ends"
    elif "HAS_NOT_RUN" in ev:
        tail = "never_ran"
    elif cell == "PASS":
        tail = "post_boot_result_0"
    elif cell == "FAIL":
        tail = "post_boot_nonzero"
    elif "PREDATES boot" in ev:
        tail = "pre_boot_run"
    else:
        tail = "unknown"
    return "%s/%s" % (marker, tail)


def _flat(counter):
    """`{k:v}` -> `k:v,k2:v2`, sorted, for a compact log field."""
    return ",".join("%s:%s" % (k, v) for k, v in sorted((counter or {}).items()))


if __name__ == "__main__":
    sys.exit(main())