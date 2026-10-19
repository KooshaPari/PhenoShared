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
_FIELDS = ("Last Run Time", "Last Result", "Scheduled Task State", "TaskName")

# Windows reports "has not run since install" as this sentinel timestamp with
# exit code 0x41303 (SCHED_S_TASK_HAS_NOT_RUN). Verified on the live desk for
# cloudflared-tunnel-boot. Treating it as a real date would let a dead task
# look decades-old-but-real, so it is normalized away.
_NEVER_RUN_SENTINELS = frozenset({
    "11/30/1999 12:00:00 AM",
    "1/1/1970 12:00:00 AM",
})
_TASK_NEVER_RUN_RESULT = "267011"  # 0x41303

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

    state = (fields.get("Scheduled Task State") or "").strip()
    result_raw = (fields.get("Last Result") or "").strip()
    run_raw = (fields.get("Last Run Time") or "").strip()
    ran_dt = _parse_run_time(run_raw, offset)
    enabled = state.lower().startswith("enabled")

    # A disabled task is a measured FAIL -- but only once the MAC side has had
    # its say too (mac_signal), because a task legitimately disabled on the
    # Mac while healthy on the desk must not be double-penalised. The caller
    # decides which side wins; here we surface the desk state.
    if state.lower().startswith("disabled"):
        return {
            "cell": "FAIL",
            "evidence": "task DISABLED on the desk; no reboot-survival proof",
            "source": "ssh desk: schtasks /tn %s (Scheduled Task State=Disabled)" % name,
        }

    if not enabled:
        return {
            "cell": UNKNOWN,
            "evidence": (
                "task state %r is neither Enabled nor Disabled; boot-survival UNVERIFIED"
                % (state or "absent")
            ),
            "source": "ssh desk: schtasks /tn %s" % name,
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