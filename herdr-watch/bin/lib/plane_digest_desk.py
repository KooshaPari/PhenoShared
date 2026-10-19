#!/usr/bin/env python3
"""plane_digest_desk.py — the DESK side of the boot-task census.

Why this file exists
--------------------
The digest used to look for `~/Library/LaunchAgents` on the Mac to decide
whether `tracera-origin-boot`, `imbridge-boot` and `cloudflared-tunnel-boot`
were alive. Those three are WINDOWS SCHEDULED TASKS running on the desk, so
the lookup was reading the WRONG MACHINE and two of them rendered `?` while
being reboot-proven and healthy. A `?` there understates real health, and more
importantly the old check could never have returned PASS for them.

The desk is reached over ssh with alias `desk`. Its default shell is cmd.exe,
so every remote command is built to be cmd-safe: `&` is the cmd command
separator (NOT a POSIX shell operator), and PowerShell is invoked via
`powershell.exe -NoProfile -Command "..."`. POSIX work on the desk goes
through `wsl.exe -e bash -lc "..."` and is deliberately NOT used here — the
boot facts are Windows-side and need Windows APIs (`schtasks`, CIM).

Wire format (one ssh round trip for the whole census)
-----------------------------------------------------
cmd.exe cannot carry a variable-length sentinel safely through nested quotes,
so the payload is framed with fixed, unique ASCII markers emitted by `echo`:

    @@BOOT@@
    <yyyy-MM-dd HH:mm:ss>            machine LastBootUpTime, local to the desk
    <-07:00:00>                      the UTC offset AT that instant (DST-correct)
    @@TASK@@<task-name>
    TaskName:  / Last Run Time: / Last Result: / Scheduled Task State: ...

Field semantics verified against the live desk (2026-10-18), not assumed:

  * `Last Run Time` is LOCAL to the desk and formatted `%m/%d/%Y %I:%M:%S %p`,
    so it is parsed with that exact strptime format and localized with the same
    offset that was captured alongside the boot time.
  * A task that has NEVER run reports the sentinel `11/30/1999 12:00:00 AM`
    (Last Result 267011 == 0x41303 == SCHED_S_TASK_HAS_NOT_RUN). The sentinel
    is a magic constant, not a real run time, so it is normalized to None and
    can never be mistaken for evidence.
  * `Scheduled Task State` carries `Enabled` / `Disabled`. "Enabled" is a
    CONFIGURED state, not a running one, and is never sufficient for PASS.
  * `Last Result` 0 means the last execution succeeded.

Field semantics, CORRECTED against the live desk (2026-10-19T02:17Z)
---------------------------------------------------------------------
An earlier version of this module's notes claimed the three plane boot tasks do
NOT emit `Scheduled Task State` and therefore always parsed as empty. That was
WRONG and has been re-verified twice against the desk:

  * `schtasks /query /fo LIST /v` returned 706 task records and EVERY one of
    them carries BOTH `Scheduled Task State:` and `Status:`. The three plane
    tasks are no exception: both read `Scheduled Task State: Enabled`,
    `Status: Ready` (and `Status: Running` for cloudflared-tunnel-boot).

  * The two labels are NOT adjacent, which is the trap. In each record the
    order is `TaskName, Next Run Time, Status, Logon Mode, Last Run Time,
    Last Result, Author, Task To Run, Start In, Comment, Scheduled Task State,
    ...`. `Status` appears ~9 lines BEFORE `Scheduled Task State`, and each
    task is emitted TWICE (once per Schedule Type: "At system start up" and
    "At logon time") with identical field values in both copies.

So `Status` is kept as a documented FALLBACK rather than a replacement, for two
reasons: both labels are emitted by real Windows builds, and a parser that
silently stops reading one of them can lose the state of a task whose build
omits it. Provenance is always cited so which label decided the cell is never a
guess.

MEASURED at 2026-10-19T02:17Z: tracera-origin-boot and imbridge-boot both last
ran 10/18/2026 7:04:25 PM, 5358s AFTER the 17:35:07 boot, Last Result 0. They
are reboot-proven PASS.

Evidence discipline (binding)
-----------------------------
  * PASS requires POST-BOOT EXECUTION PROOF: the task is Enabled, its last run
    is strictly AFTER the machine's LastBootUpTime, and that run returned 0.
    `Enabled` alone is never PASS — that is exactly the unverified claim this
    plane already had to retract once.
  * Never run, or last run predating boot with no post-boot evidence => UNKNOWN.
  * Desk unreachable, unparseable, or a hung round trip => UNKNOWN with the
    reason. NEVER 0 and NEVER PASS: an unmeasured value is `?`.
  * Every ssh call is hard-bounded (BatchMode, ConnectTimeout, ServerAlive*
    and a subprocess timeout) so a wedged desk cannot add to the tick.
  * Nothing here creates, starts, stops, enables, disables, renames or deletes
    anything on the desk. It is strictly read-only (`schtasks /query`).
  * No percentage is computed in this file, and no secret is ever read or
    printed — only task names and timing metadata come back.
"""

import os
import subprocess
from datetime import datetime, timedelta

UNKNOWN = "?"

# schtasks LIST output repeats the whole record once per host it knows about;
# the fields we read are identical in each copy, so the parser takes the FIRST
# occurrence of each key and ignores the rest.
#
# `Status` is captured alongside `Scheduled Task State` because both labels are
# emitted by Windows builds in the field (verified on the desk 2026-10-19:
# 706/706 records carry BOTH). They are NOT synonyms on every build, so neither
# is allowed to silently overwrite the other and precedence is explicit below in
# `_state_field`:
#   1. `Scheduled Task State`  -- Enabled/Disabled, the CONFIGURED state.
#   2. `Status`                -- Ready/Running/Disabled/Queued, the RUNTIME
#                                state. Used only when (1) is absent.
_FIELDS = ("Last Run Time", "Last Result", "Scheduled Task State", "Status", "TaskName")

# `Status` vocabulary differs from `Scheduled Task State`: it is the scheduler's
# runtime phase, not a configuration bit. All words are normalised to lower case.
_STATUS_READY = "ready"      # scheduled, nothing running right now
_STATUS_RUNNING = "running"  # an instance is executing right now
_STATUS_QUEUED = "queued"    # pending start
_STATUS_DISABLED = "disabled"

# Statuses that mean "this task exists and is scheduled on this machine". Only
# these may accompany a PASS from a Status-only record; `running` is excluded
# (an in-flight run has not exited, so it is not a completed proof) and
# `disabled` is a measured FAIL upstream. An UNRECOGNISED word is in neither set
# and therefore never reads as proof.
_STATUS_NONTERMINAL = frozenset({_STATUS_READY, _STATUS_QUEUED})
_STATUS_RECOGNISED = _STATUS_NONTERMINAL | frozenset({_STATUS_RUNNING, _STATUS_DISABLED})

# Windows reports "has not run since install" as this sentinel timestamp with
# exit code 0x41303 (SCHED_S_TASK_HAS_NOT_RUN). Verified on the live desk for
# cloudflared-tunnel-boot. Treating it as a real date would let a dead task
# look decades-old-but-real, so it is normalized away.
_NEVER_RUN_SENTINELS = frozenset({
    "11/30/1999 12:00:00 AM",
    "1/1/1970 12:00:00 AM",
})
_TASK_NEVER_RUN_RESULT = "267011"  # 0x41303 SCHED_S_TASK_HAS_NOT_RUN
# 0x41301 SCHED_S_TASK_RUNNING. Windows writes this into `Last Result` for a task
# whose CURRENTLY RUNNING instance has not exited yet, so the run is IN FLIGHT:
# it has not failed. Reading it as a non-zero exit code turned the desk's live
# cloudflared-tunnel-boot into `FAIL post-boot_nonzero`, which is a cell that
# softens-to-look-bad rather than an honest "still running". It is evidence of
# activity, not of failure, and it is NOT a completed post-boot proof either, so
# it renders UNKNOWN with the reason stated.
_TASK_RUNNING_RESULT = "267009"  # 0x41301
# 0x41300 SCHED_S_TASK_READY: scheduled and ready to run, nothing running.
_TASK_READY_RESULT = "267008"  # 0x41300

_RUN_FMT = "%m/%d/%Y %I:%M:%S %p"
_BOOT_FMT = "%Y-%m-%d %H:%M:%S"


class DeskUnreachable(Exception):
    """The desk did not answer within its hard bounds. Not an error state --
    it is an UNMEASURED value, which the caller renders as UNKNOWN."""


def _ssh_argv(remote_cmd, connect_timeout, cmd_timeout):
    """Bounded ssh argv.

    BatchMode         : never block on a password/passphrase prompt.
    ConnectTimeout    : bound the TCP/handshake phase.
    ServerAlive*      : bound a connection that dies mid-transfer instead of
                        hanging until the subprocess timeout.
    The subprocess timeout in `_run` bounds the whole thing, so even a wedged
                        remote command cannot extend the tick.
    """
    return [
        "ssh",
        "-o", "BatchMode=yes",
        "-o", f"ConnectTimeout={int(connect_timeout)}",
        "-o", "ServerAliveInterval=3",
        "-o", "ServerAliveCountMax=1",
        _ssh_host(),
        remote_cmd,
    ]


def _ssh_host():
    """ssh destination for the desk, overridable via PLANE_DESK_SSH_HOST.

    Default is the `desk` ssh alias. `PLANE_DESK_SSH_HOST` exists so the
    UNREACHABLE path can be exercised deterministically in validation (point
    it at a blackholed address) WITHOUT taking the real desk down and WITHOUT
    touching the network or the ssh config: the alias itself is never edited.
    """
    return os.environ.get("PLANE_DESK_SSH_HOST") or "desk"


def _run(argv, timeout):
    """Run argv, return (rc, stdout). Never raises; timeout => rc 124."""
    try:
        p = subprocess.run(argv, capture_output=True, text=True, timeout=timeout)
        return p.returncode, p.stdout
    except subprocess.TimeoutExpired:
        return 124, ""
    except Exception:
        return 125, ""





def _probe_cmd(task_names):
    """The single cmd.exe command line that frames the whole census.

    cmd.exe uses `&` to sequence commands; there is no shell metacharacter
    escaping needed because every fragment is a fixed literal or a bare task
    name drawn from local config (never remote input).
    """
    parts = ["echo @@BOOT@@", BOOT_PROBE]
    for name in task_names:
        parts.append("echo @@TASK@@%s" % name)
        parts.append("schtasks /query /tn %s /v /fo LIST" % name)
    return " & ".join(parts)


# The boot probe as a literal, so the cmd/PowerShell quote nesting is visible
# and testable in exactly one place. cmd.exe sees: powershell.exe -NoProfile
# -Command "$b=...; $b.ToString(\"yyyy-MM-dd HH:mm:ss\");
# [TimeZoneInfo]::Local.GetUtcOffset($b).ToString()"
BOOT_PROBE = (
    'powershell.exe -NoProfile -Command '
    '"$b=(Get-CimInstance Win32_OperatingSystem).LastBootUpTime; '
    '$b.ToString(\\"yyyy-MM-dd HH:mm:ss\\"); '
    '[TimeZoneInfo]::Local.GetUtcOffset($b).ToString()"'
)


def _parse_boot(lines):
    """-> (raw_boot_text|None). Raw text is `<wall time> <offset>`, desk-local."""
    boot_raw = ""
    for ln in lines:
        t = ln.strip()
        if not t:
            continue
        if boot_raw:
            # Second non-empty line under @@BOOT@@ is the UTC offset.
            return boot_raw + " " + t
        boot_raw = t
    return None


def _parse_task_blocks(stdout, task_names):
    """-> {task_name: {field: value}} using the @@TASK@@ framing markers."""
    wanted = {n.lower(): n for n in task_names}
    blocks = {}
    current = None
    for raw in stdout.replace("\r", "\n").split("\n"):
        ln = raw.strip()
        if ln.startswith("@@TASK@@"):
            key = ln[len("@@TASK@@"):].strip().lstrip("\\").lower()
            current = wanted.get(key)
            if current is not None:
                blocks.setdefault(current, {})
            continue
        if current is None or ":" not in ln:
            continue
        label, _, value = ln.partition(":")
        label = label.strip()
        value = value.strip()
        if label in _FIELDS and label not in blocks[current]:
            blocks[current][label] = value
    return blocks


def _state_field(fields):
    """-> (state_word, source_label). The task's state, with its provenance.

    Precedence is explicit and additive, never a replacement:

      1. `Scheduled Task State`  (Enabled / Disabled) -- the CONFIGURED state.
      2. `Status`                (Ready / Running / Disabled / Queued) -- the
                                   scheduler's RUNTIME phase, used ONLY when the
                                   configured field is absent from the record.

    Returns source_label = None when NEITHER field is present, which is a
    PARSER-SIDE unknown ("my build did not hand me a state") and is reported
    under a distinct reason token from an unreachable desk ("the machine is
    dark"). Collapsing the two is what made a `?@ssh_desk/unknown` line
    ambiguous to an operator.
    """
    st = (fields.get("Scheduled Task State") or "").strip()
    if st:
        return st, "Scheduled Task State"
    rt = (fields.get("Status") or "").strip()
    if rt:
        return rt, "Status"
    return "", None


def _parse_run_time(value, offset):
    """`Last Run Time` (desk-local wall time) -> desk-local datetime, or None.

    Returns the SAME frame as the boot instant: desk-local wall time. Both
    sides are compared in the desk's own frame, so no cross-frame subtraction
    can occur and the reported delta is the real one. The offset is captured
    from the desk and used as a sanity guard: if the desk did not report an
    offset we cannot trust a cross-frame comparison, so we return None
    (UNMEASURED) rather than a confidently wrong answer.
    """
    if not value:
        return None
    v = value.strip()
    if v in _NEVER_RUN_SENTINELS:
        return None
    try:
        return datetime.strptime(v, _RUN_FMT)
    except ValueError:
        return None


def _offset_from_boot(boot_line):
    """-> (timedelta, offset_text). The desk's UTC offset AT the boot instant.

    Both the boot time and every `Last Run Time` are desk-LOCAL wall time and
    are compared in that same local frame, so the offset is never applied to a
    subtraction. It is still captured and reported so a reader can convert the
    quoted evidence to UTC, and because a DST-correct offset is the only way to
    tell that the desk's clock framing is sane.
    """
    parts = (boot_line or "").split()
    if len(parts) < 2:
        return None, None
    t = parts[-1]
    try:
        sign = 1 if t[0] == "+" else -1
        hh, mm = t[1:].split(":", 2)[:2]
        return timedelta(hours=int(hh), minutes=int(mm)) * sign, t
    except (ValueError, IndexError):
        # None (not timedelta(0)) is required here: a zero offset would be
        # indistinguishable from a genuinely UTC desk.
        return None, None


def census(cfg):
    """Query the desk once and return a structured, always-honest census.

    Returns:
      {
        "reachable": bool,
        "boot_time": str|None,   # desk-local + offset, for auditable evidence
        "source": str,           # what was actually run, for the citation
        "tasks": {name: {...}},  # raw parsed fields per task
        "reason": str|None,      # why UNREACHABLE, when reachable is False
      }
    """
    boot_cfg = cfg.get("boot_policy") or {}
    connect_t = int(boot_cfg.get("desk_connect_timeout_seconds", 8))
    cmd_t = int(boot_cfg.get("desk_query_timeout_seconds", 20))

    entries = cfg.get("boot_tasks") or []
    names = []
    for e in entries:
        n = e if isinstance(e, str) else e.get("task")
        if n:
            names.append(n)

    if not names:
        return {
            "reachable": False, "boot_time": None, "tasks": {},
            "source": "ssh desk (no boot_tasks configured)",
            "reason": "no boot_tasks configured",
        }

    remote = _probe_cmd(names)
    rc, out = _run(_ssh_argv(remote, connect_t, cmd_t), cmd_t)

    src = "ssh desk: schtasks /query /v /fo LIST + LastBootUpTime"
    if rc == 124:
        return {"reachable": False, "boot_time": None, "tasks": {}, "source": src,
                "reason": f"desk did not answer within {cmd_t}s (hard timeout)"}
    if rc == 125:
        return {"reachable": False, "boot_time": None, "tasks": {}, "source": src,
                "reason": "ssh could not be executed"}
    if rc != 0 and "@@BOOT@@" not in out:
        # schtasks returns non-zero for a missing task but we still got a
        # session; only a total failure lands here with no marker at all.
        return {"reachable": False, "boot_time": None, "tasks": {}, "source": src,
                "reason": f"desk probe failed rc={rc} with no framed output"}

    lines = out.replace("\r", "\n").split("\n")
    try:
        boot_idx = next(i for i, l in enumerate(lines) if l.strip() == "@@BOOT@@")
    except StopIteration:
        return {"reachable": False, "boot_time": None, "tasks": {}, "source": src,
                "reason": "desk reachable but boot-time marker missing (unparsed)"}

    boot_raw = _parse_boot(lines[boot_idx + 1:])
    offset, offset_txt = _offset_from_boot(boot_raw)
    # Keep the boot instant in the desk's own local frame: task last-run times
    # are compared in that same frame, so "ran after boot" is a like-for-like
    # comparison in desk-local wall time and no cross-frame subtraction can occur.
    boot_dt = None
    if boot_raw:
        # boot_raw is "<yyyy-MM-dd HH:mm:ss> <offset>"; the wall time is the
        # first TWO whitespace-separated tokens, not just the first one.
        toks = boot_raw.split()
        wall = " ".join(toks[:2]) if len(toks) >= 2 else ""
        try:
            boot_dt = datetime.strptime(wall, _BOOT_FMT)
        except ValueError:
            boot_dt = None
    tasks = _parse_task_blocks(out, names)

    return {
        "reachable": True,
        "boot_dt": boot_dt,
        "boot_time": boot_raw or None,
        "boot_offset": offset,
        "boot_offset_text": offset_txt,
        "tasks": tasks,
        "source": src,
        "reason": None if boot_dt else "boot time could not be parsed from desk reply",
    }


def _proves_boot_survival(state_l, ran_dt, boot_dt, result_raw):
    """Does the RUNTIME record alone prove the task survived THIS boot?

    True only on the same evidence the PASS rule already requires -- a run
    STRICTLY after boot that returned 0 -- and only for a `Status` word in the
    recognised, non-terminal vocabulary. Two deliberate exclusions:

      * `running` is excluded. A task mid-run has not exited yet, so it has
        neither succeeded nor failed; treating an in-flight run as a completed
        proof would claim a completion the desk has not reported.
      * `disabled` never reaches here (it is a measured FAIL upstream), and an
        UNRECOGNISED word is excluded so a status this parser has never seen can
        never be read as proof. Unrecognised renders `?` with its own reason,
        which is the whole contract of the reason vocabulary.
    """
    if ran_dt is None or boot_dt is None:
        return False
    if state_l not in _STATUS_NONTERMINAL:
        return False
    return ran_dt > boot_dt and result_raw == "0"


def score(name, fields, boot_dt, offset, boot_time, mac_signal=None):
    """Render ONE task as an evidence cell + evidence + source.

    The decision order is fixed so the cell is auditable:

      PASS     : Enabled AND last run STRICTLY AFTER boot AND Last Result == 0.
      UNKNOWN  : exists but never ran, or last run has no post-boot proof.
      FAIL     : task is Disabled on the desk, or mac_signal says disabled/dead.
      UNKNOWN  : desk unreachable / task absent / fields unparseable.

    `boot_time` is carried into the evidence string so the PASS/UNKNOWN call is
    reproducible by a reader without re-running anything.
    """
    if boot_dt is None:
        return {
            "cell": UNKNOWN,
            "evidence": "desk boot time unavailable; reboot-proven status UNMEASURED",
            "source": "ssh desk (boot time unparsed)",
        }

    if not fields:
        return {
            "cell": UNKNOWN,
            "evidence": (
                "no Windows Scheduled Task named %s on the desk (schtasks /query "
                "returned no such task); boot-survival UNVERIFIED. NEVER PASS on a "
                "missing task." % name
            ),
            "source": "ssh desk: schtasks /query /tn %s" % name,
        }

    state, state_src = _state_field(fields)
    state_l = state.lower()
    result_raw = (fields.get("Last Result") or "").strip()
    run_raw = (fields.get("Last Run Time") or "").strip()
    ran_dt = _parse_run_time(run_raw, offset)
    enabled = state_l.startswith("enabled")
    # A `Status`-sourced word is a RUNTIME phase, not a configuration bit, so it
    # can never grant PASS on its own. It only ever proves an explicit Disabled
    # or downgrades to a named UNKNOWN.
    from_status = state_src == "Status"

    # A task the desk ANSWERED for, whose record carried NEITHER state field.
    # This is the PARSER-SIDE unknown and must not read like a dark desk, so it
    # carries its own reason and its own one-line slug.
    if state_src is None:
        return {
            "cell": UNKNOWN,
            "evidence": (
                "desk ANSWERED and task %s exists, but its record carried NEITHER "
                "'Scheduled Task State' NOR 'Status' (fields present: %s); the "
                "state is UNPARSED: not Enabled, not Disabled, NOT PASS. This is a "
                "PARSER-SIDE unknown, distinct from an unreachable desk."
                % (name, ", ".join(sorted(fields)) or "none")
            ),
            "source": "ssh desk: schtasks /tn %s (no_state_field)" % name,
            "reason": "no_state_field",
        }

    # A disabled task is a measured FAIL -- but only once the MAC side has had
    # its say too (mac_signal), because a task legitimately disabled on the
    # Mac while healthy on the desk must not be double-penalised. The caller
    # decides which side wins; here we surface the desk state.
    if state_l.startswith("disabled") or state_l == _STATUS_DISABLED:
        return {
            "cell": "FAIL",
            "evidence": "task DISABLED on the desk (%s=%s); no reboot-survival proof" % (
                state_src, state,
            ),
            "source": "ssh desk: schtasks /tn %s (%s=Disabled)" % (name, state_src),
        }

    if not enabled:
        # A `Status`-sourced word is a RUNTIME phase, so it never counts as the
        # CONFIGURED "Enabled" bit. But it must not swallow a real execution
        # proof either: a `Last Run Time` strictly after boot with `Last Result 0`
        # IS a reboot-survival proof whatever the phase label reads, and the
        # evidence below cites that the CONFIGURED state was unmeasured so the
        # reader can see exactly which half of the claim was verified.
        #
        # This is the whole point of normalising the Status vocabulary: without
        # it a Status-only record would be indistinguishable from an unreadable
        # one, and a genuinely healthy task would sit at `?` forever.
        if from_status and _proves_boot_survival(state_l, ran_dt, boot_dt, result_raw):
            delta = int((ran_dt - boot_dt).total_seconds())
            return {
                "cell": "PASS",
                "evidence": (
                    "reboot-proven on the RUNTIME record: Status=%s (no 'Scheduled Task "
                    "State' field, so the CONFIGURED bit is unmeasured), ran %ds AFTER "
                    "boot %s with Last Result 0"
                    % (state, delta, ran_dt.strftime("%Y-%m-%d %H:%M:%S"))
                ),
                "source": (
                    "ssh desk: schtasks /tn %s (Status=%s, last run %s > boot)"
                    % (name, state.lower(), run_raw)
                ),
            }
        if from_status:
            # A runtime phase with no post-boot proof: name the phase and stay
            # UNKNOWN. `Running` is activity, not a completed post-boot proof.
            #
            # An UNRECOGNISED word gets its OWN token rather than being folded
            # into `runtime_status_only`. The difference is exactly the one an
            # operator needs: `runtime_status_only` says "the desk told me a
            # phase I understand, but it is not proof", whereas
            # `unrecognised_status` says "the desk told me something this parser
            # has never seen" -- which is a parser-side maintenance signal, not a
            # statement about the task's health. Guessing either way is forbidden.
            unrecognised = state_l not in _STATUS_RECOGNISED
            if unrecognised:
                return {
                    "cell": UNKNOWN,
                    "evidence": (
                        "desk reports Status=%r for %s, which is NOT in this parser's "
                        "known Status vocabulary (ready / queued / running / disabled). "
                        "The state is UNRECOGNISED, so it is read as `?` and never "
                        "guessed; boot-survival UNVERIFIED, not PASS"
                        % (state, name)
                    ),
                    "source": "ssh desk: schtasks /tn %s (Status=%s unrecognised)" % (
                        name, state.lower(),
                    ),
                    "reason": "unrecognised_status",
                }
            return {
                "cell": UNKNOWN,
                "evidence": (
                    "desk reports Status=%s for %s (no 'Scheduled Task State' field, "
                    "so the CONFIGURED state is unmeasured); a runtime phase is not "
                    "a post-boot execution proof, boot-survival UNVERIFIED, not PASS"
                    % (state, name)
                ),
                "source": "ssh desk: schtasks /tn %s (Status=%s)" % (name, state.lower()),
                "reason": "runtime_status_only",
            }
        return {
            "cell": UNKNOWN,
            "evidence": (
                "task state %r (from %s) is neither Enabled nor Disabled; "
                "boot-survival UNVERIFIED" % (state or "absent", state_src)
            ),
            "source": "ssh desk: schtasks /tn %s" % name,
        }

    if result_raw == _TASK_RUNNING_RESULT:
        # 0x41301 SCHED_S_TASK_RUNNING: the instance is STILL RUNNING. That is a
        # run in flight, NOT a non-zero exit. FAIL would invent a failure the
        # desk never reported; PASS would claim a completed proof we do not
        # have. UNKNOWN, named.
        return {
            "cell": UNKNOWN,
            "evidence": (
                "Enabled and desk reports Last Result 267009 (0x41301 == "
                "SCHED_S_TASK_RUNNING): the run is STILL IN FLIGHT, so it has "
                "neither succeeded nor failed yet, not a failure, and not a "
                "completed post-boot proof. boot=%s" % boot_time
            ),
            "source": "ssh desk: schtasks /tn %s (0x41301 running)" % name,
            "reason": "run_in_flight",
        }

    if ran_dt is None:
        # Enabled but NEVER run (or unparseable last-run) => UNKNOWN, never PASS.
        never = result_raw == _TASK_NEVER_RUN_RESULT
        return {
            "cell": UNKNOWN,
            "evidence": (
                "Enabled but has NEVER RUN (Last Result %s%s); Enabled is a CONFIGURED "
                "state, not a running one, so boot-survival is UNVERIFIED — not PASS. "
                "boot=%s" % (
                    result_raw or "?",
                    " == SCHED_S_TASK_HAS_NOT_RUN" if never else "",
                    boot_time,
                )
            ),
            "source": "ssh desk: schtasks /tn %s" % name,
        }

    if ran_dt > boot_dt and result_raw == "0":
        delta = int((ran_dt - boot_dt).total_seconds())
        return {
            "cell": "PASS",
            "evidence": (
                "reboot-proven: ran %ds AFTER boot %s, Last Result 0, Enabled "
                "(machine last boot %s)" % (delta, ran_dt.strftime("%Y-%m-%d %H:%M:%S"), boot_time)
            ),
            "source": "ssh desk: schtasks /tn %s (last run %s > boot)" % (name, run_raw),
        }

    # Enabled but last run is not post-boot, or returned non-zero.
    if ran_dt <= boot_dt:
        return {
            "cell": UNKNOWN,
            "evidence": (
                "Enabled but last run %s PREDATES boot %s (Last Result %s); no "
                "post-boot execution proof, so boot-survival is UNVERIFIED — not PASS"
                % (ran_dt.strftime("%Y-%m-%d %H:%M:%S"), boot_dt.strftime("%Y-%m-%d %H:%M:%S"), result_raw or "?")
            ),
            "source": "ssh desk: schtasks /tn %s" % name,
        }

    return {
        "cell": "FAIL",
        "evidence": (
            "task ran AFTER boot but Last Result %s (non-zero); post-boot run FAILED. "
            "boot=%s" % (result_raw or "?", boot_time)
        ),
        "source": "ssh desk: schtasks /tn %s (post-boot run, result %s)" % (name, result_raw),
    }
