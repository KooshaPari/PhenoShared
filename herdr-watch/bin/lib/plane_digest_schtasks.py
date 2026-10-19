#!/usr/bin/env python3
"""plane_digest_schtasks.py — the schtasks FIELD vocabulary, in one place.

Extracted from plane_digest_desk.py because that module had grown past the
project's 500-line hard limit, and because the Windows Task Scheduler result
codes plus the `Status` vocabulary are a SELF-CONTAINED contract: they change
when Windows changes its wording, not when the digest's scoring logic changes.

The two label families are NOT synonyms and must never be collapsed:

  `Scheduled Task State`  the CONFIGURED bit -- Enabled / Disabled.
  `Status`                the RUNTIME phase -- Ready / Running / Queued / Disabled.

Verified on the live desk 2026-10-19 (read-only `schtasks /query /fo LIST /v`):
all 706 records carry BOTH labels, including the three plane boot tasks. The
labels are roughly nine lines apart in every record, and each task is emitted
once per Schedule Type ("At system start up" and "At logon time"), so a parser
must read both and must not assume adjacency. Precedence lives in
plane_digest_desk._state_field; the words live here.

Evidence discipline: every constant below is a MEASURED Windows value. An
unrecognised word is never coerced into a known one -- it renders `?` with its
own reason token, so a wording change surfaces as a parser-side signal rather
than as a silently wrong health claim.
"""

# ------------------------------------------------------------------ labels
# The record fields the parser reads. `Status` is captured alongside
# `Scheduled Task State` because both are emitted in the field; neither may
# silently overwrite the other.
FIELDS = ("Last Run Time", "Last Result", "Scheduled Task State", "Status", "TaskName")

# The label that carries the CONFIGURED state, and the one that carries the
# RUNTIME phase. Named so call sites never pass a bare string.
LABEL_CONFIGURED = "Scheduled Task State"
LABEL_RUNTIME = "Status"

# ------------------------------------------------------- runtime vocabulary
# All words normalised to lower case. `Status` describes the scheduler's phase,
# not a configuration bit, so it can never stand in for "Enabled".
STATUS_READY = "ready"       # scheduled, nothing running right now
STATUS_RUNNING = "running"   # an instance is executing right now
STATUS_QUEUED = "queued"     # pending start
STATUS_DISABLED = "disabled"

# Statuses that mean "this task exists and is scheduled on this machine". Only
# these may accompany a PASS derived from a Status-only record; `running` is
# excluded (an in-flight run has not exited, so it is not a completed proof) and
# `disabled` is a measured FAIL upstream.
STATUS_NONTERMINAL = frozenset({STATUS_READY, STATUS_QUEUED})
STATUS_RECOGNISED = STATUS_NONTERMINAL | frozenset({STATUS_RUNNING, STATUS_DISABLED})

# --------------------------------------------------------- configured words
CONFIG_ENABLED = "enabled"
CONFIG_DISABLED = "disabled"

# ---------------------------------------------------- Windows result codes
# Task Scheduler reports its own state through Last Result rather than a plain
# exit code. Reading these as ordinary non-zero exits invented failures the desk
# never reported, so each is decoded explicitly.
TASK_READY = 267008      # 0x41300 SCHED_S_TASK_READY: scheduled, nothing running
TASK_RUNNING = 267009    # 0x41301 SCHED_S_TASK_RUNNING: a run is IN FLIGHT
TASK_NEVER_RUN = 267011  # 0x41303 SCHED_S_TASK_HAS_NOT_RUN

# `Last Result` for a task whose currently-running instance has not exited. This
# is evidence of ACTIVITY, not of failure, and not of a completed proof either:
# it renders `?` with the reason stated rather than PASS (unproven) or FAIL
# (not what happened).
IN_FLIGHT_RESULT = str(TASK_RUNNING)

# Windows reports "has not run since install" with 0x41303 AND this sentinel
# timestamp. Normalised away so it can never be read as a real run time.
NEVER_RUN_SENTINELS = frozenset({
    "11/30/1999 12:00:00 AM",
    "1/1/1970 12:00:00 AM",
})
NEVER_RUN_RESULT = str(TASK_NEVER_RUN)

# The only result value that means "the last execution succeeded".
SUCCESS_RESULT = "0"


def is_disabled(state_lower):
    """Configured-or-runtime Disabled, normalised. Shared by both vocabularies."""
    return state_lower.startswith(CONFIG_DISABLED) or state_lower == STATUS_DISABLED


def is_enabled(state_lower):
    """True only for the CONFIGURED `Enabled` bit, never for a runtime phase."""
    return state_lower.startswith(CONFIG_ENABLED)


def is_recognised_status(state_lower):
    """Is this a `Status` word this parser knows? An unknown word is never coerced."""
    return state_lower in STATUS_RECOGNISED


def is_in_flight(result_raw):
    """0x41301: still running. Neither a success nor a failure."""
    return result_raw == IN_FLIGHT_RESULT