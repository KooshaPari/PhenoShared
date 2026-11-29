# Fleet tick discipline: absence-shaped failure

Recorded 2026-11-28. Fleet harness discipline, not a Herdr-retirement finding, which is why it is a
separate tracked file rather than another method note in `RETIREMENT-REPORT-20261128.md` (that report
stopped at fourteen notes by its own stopping criterion).

This file exists because it was previously only in `E:\koosh\Agents\scratch\`, a **volatile scratch
root**. A finding assembled across four lanes must not live somewhere a disk cleanup can empty. The
durability test is the same one applied to the herdr residue: **the content must be retrievable from
the remote by hash, not merely present on one machine.**

---

## The base-rate finding

Four lanes were asked whether a 15-minute scheduler stalled around 04:39Z. Honest accounting of the
four silences in that window:

| Lane | State of schedule in the window | Silence means |
| --- | --- | --- |
| butterfly | nothing armed | nothing |
| iwazaru | cancelled deliberately at 03:53:20Z | nothing |
| dolphin | fired on time at 04:37:54.729Z, then **never re-armed** | nothing after 04:38 |
| mosquito | due 04:39:44Z, **delivered** 05:47:56Z | deferred delivery (see mechanism below) |
| dolphin (2nd case) | due 08:02:51Z, **delivered** 10:03:20.316Z | deferred delivery; operator keystroke at 10:02:46.605Z |

**Three of four silences were unarmed schedules. The fourth was deferred delivery, not a stalled
scheduler. NO SCHEDULER STALL WAS OBSERVED.** So every gap in that window is explained without
positing a failure, and the dominant cause of a gap in this fleet's tick records is **an unarmed
schedule**.

## The mechanism: QUEUE-UNTIL-WAKE (which falsified the stall hypothesis)

A due tick in an **idle session is queued and delivered when something wakes the session**, so a late
arrival is a property of session idleness, not of the scheduler. The evidence is that every late
delivery examined landed in the same turn as an incoming human message:

| Lane | Tick delivered | Human message in the same turn |
| --- | --- | --- |
| mosquito | 05:47:56.099 | 05:47:56.099 |
| mosquito | 10:02:39.179 | 10:02:39.179 |
| dolphin | 10:03:20.316 | 10:02:46.605 |

And a consumed payload cannot reappear: a lane that claimed a tick "fired and produced nothing" was
processing that payload **for the first time** in the turn carrying the operator's keystroke, so there
was no earlier turn at all.

### The natural experiment: three lanes, one minute

This is the part a doubter can check against four timestamps rather than an argument. The operator
typed into three sessions inside **9.5 seconds**:

| Lane | Payload due | Operator keystroke | Payload delivered |
| --- | --- | --- | --- |
| butterfly | 08:11:22 | 10:02:37.149 | 10:02 (payload provably unconsumed at 08:11) |
| mosquito | 08:13:16.6 | 10:02:39.179 | 10:02:39.179 |
| dolphin | 08:02:51 | 10:02:46.605 | 10:03:20.316 |

Three sessions with queued payloads whose due times span **eleven minutes** (08:02:51 to 08:13:16.6)
all drained next to keystrokes that landed within ten seconds of each other. That is not three
coincidences; it is **one delivery model observed three times in one minute**.

**RETRACTED FROM THIS FILE:** an earlier revision said *"the single late fire is what a real stall
looks like"* and relied on a ~1m49s onset bracket. Both are withdrawn. The bracket bounded when a tick
became **queued**, not when a scheduler failed, and there is no exemplar of a stall to point at. Keeping
either would teach the next reader that we witnessed something we did not.

## The fix: arm FIRST, then work

The mechanism was re-arming at the **end** of each tick, so any turn that ended early, was cut short,
or ran long left the next slot unarmed.

> **When a scheduled tick fires, arm the next one before doing the tick's work.**

A turn that dies mid-work still leaves the next tick scheduled. A long-running tick cannot swallow its
successor's slot.

## The class has a name: ABSENCE-SHAPED FAILURE

Six faults in one session were not six defects, they were one class:

| Instrument | Fails as |
| --- | --- |
| `Test-Path` on the PowerShell registry provider path | constant `True` — a missing datum reported as presence |
| `Start-Process -PassThru` `ExitCode` | empty, binarised into "failure" |
| `powershell.exe` 5.1 | exit 0, no output |
| TaskScheduler/Operational channel | disabled, empty `RecordCount` |
| mid-series gap detector | cannot see the gap that motivated it |
| unarmed schedule | the series simply stops |
| **relative path resolved against the session working directory** (`C:\Windows`) | **a confident NEGATIVE from an instrument pointed at the wrong place** — a file that is not there produces no error when grepped, so three "clean passes" were artifact |
| GitHub Actions run with `status=queued`, `runner_id=0`, `steps=0` | **looks like work pending, is zero work done.** Measured 2026-11-28T12:21Z on runs `46143840689` and `46143998389`: `started_at` set, `completed_at` empty, `runner_id=0`, `steps=0`, and `updated_at == created_at` for both. A `queued` run that never updates has never been scheduled to a runner. **The tell is `updated_at == created_at`**, not the status word. |

**Every one fails as a MISSING datum rather than a WRONG datum, and every one reads as health,
because the instrument reports nothing and nothing looks like quiet.**

## The defence: absence cannot detect itself from inside

A recorder that has stopped cannot report that it stopped. A disabled log cannot log its own
disabling. A tick that never fires cannot emit a tick that notices. So:

> **EVERY ABSENCE-SHAPED INSTRUMENT NEEDS A DEADLINE HELD BY SOMETHING ELSE.**

The expectation must live outside the thing that may be absent: "I expect a record from X within N
minutes and I did not get one", where the thing doing the expecting is not X. This is why
**arm-first is necessary but not sufficient**: it reduces the chance the series stops, it does not
tell you if it did.

**Minimum version, costs nothing:** each tick names the next expected tick time in its own output, so
a stalled series is visible to anyone reading the swarm list, even a human glancing at it.

### A SELF-REPORTED DUE TIME IS NOT THE ACTUAL DUE TIME

The required-output rule above works only if the number printed is real. Measured
2026-11-28T11:56Z: a tick was delivered at 11:43:12.737, the successor was **computed** as
`11:43:12 + 15 min = 11:58:12` and written into the task text — but the arm call did not actually
execute until **11:50:01**, so the schedule the system created was due **12:05:01.199**. The stated
due time was wrong by **409 seconds**, and the only way this was caught was reading the schedule back
(`schedule list`) and comparing it to the figure I had written.

The failure is the same family again: a **computed** value recorded as if it were a **measured** one.
The tick was late by 407.7 s, and the discrepancy in the successor's due time was 409.2 s — near
identical, because both are the same unmeasured interval between delivery and my next tool call.

**Fix, applied:** after arming, **read the schedule back and quote the due time the system returned**,
not a time derived from when the tick arrived. If the read-back is not performed, the
`NEXT EXPECTED TICK` line is an intention, not a fact, and an external reader checking it will
believe the series broke when it did not.


**Reserve note on arming two slots ahead:** that improves survival probability and does nothing for
detection. Two armed slots means a stall takes **two** missed fires to become visible, which is the
wrong direction on the axis that matters. Do not let it substitute for the deadline.

## Continuity needs two sampling rates

Per-task counts over *frequent* tasks all sample the same timescale, so a short stall hides between
their natural beats. Continuity is claimed only if **a high-frequency task AND a low-frequency task
both show a gap**; if either keeps firing throughout, the answer is CONTINUOUS.

This is the same move as the paired disk instruments and as the report's note 13 control path. The
shared principle: **do not let one observer's properties decide the answer.**

## Companion rule: the arrival check must be outside the scheduler

> **A queue that delivers on wake looks identical to a timer that fired, from inside.**

So the check that a tick actually fired on time must be performed by a reader **outside** the
scheduling path. This is the same shape as the required-output rule: the thing that may be absent
cannot certify its own presence.

## Metric warning: lateness is a proxy for idleness, not health

> **Tick lateness measures SESSION IDLENESS, not scheduler health.**

Four lanes read it as the latter for about two hours and went looking for a platform stall that the
data does not support. Any future reading of a gap should first ask what the session was doing, and
second whether the schedule was armed at all; scheduler failure is the third hypothesis, not the
first.

## A persisted invariant needs its own heartbeat

A claim that was true for hours is not a claim that is true now. In this programme the phrase "HC has
never restarted across the whole outage" was repeated many times and was accurate each time it was
measured. Then, between `2026-11-28T13:38Z` and `2026-11-29T01:34Z`, the core restarted:

| | 2026-11-28 13:26Z | 2026-11-29 01:34Z |
| --- | --- | --- |
| `pid` | 24248 | **25164** |
| `holder_pid` | 24336 | **25420** |
| `uptime_h` | 32.64 | **2.18** |

Nothing failed. The invariant simply expired while nobody was looking, and the sentence describing it
went stale without changing a single character.

Two rules follow:

1. **Quote uptime with the reading, never as a standing property.** "`uptime_h=32.64` at 13:26Z" is a
   fact; "has never restarted" is a fact that decays.
2. **A restart is invisible in any statement that does not carry a timestamp.** If a report says a
   process is long-lived, it must also say when that was observed, or the report is asserting the past
   as though it were the present.

The same shape applies to any durable invariant: `HEAD == remote`, `binary_tracked_count == 0`,
`status_lines == 3`. Each is only true for the moment of measurement. The tick exists to re-measure
them, and its output is only meaningful with the timestamp attached.

## Checks belong at the point of creation, not after it

Four separate hash repairs were needed on 2026-11-29, each with the same shape: edit a document,
commit it, notice that `INDEX.md` now cites a stale blob, run `-Fix`, commit again. Each round trip
was avoidable. The defect was *created* at commit time and only *noticed* afterwards.

The reason a post-commit check cannot help is structural. At pre-commit, `HEAD` is still the previous
commit, so an audit against `HEAD` passes while the stale hash is being introduced. Measured here with
a modified document staged and `INDEX.md` untouched:

| Source | Result |
| --- | --- |
| `-Source Head` | `hash_MISMATCH=0`, `RESULT=CLEAN` — blind |
| `-Source Index` | `hash_MISMATCH=1`, `MISMATCH … index=ec51fca0 actual=131fe826` — caught |

So `hooks/pre-commit` audits the **index**, repairs a stale hash, stages `INDEX.md`, and aborts only
when a defect remains that `-Fix` deliberately refuses to paper over — a malformed row, or a path that
is no longer tracked.

Two limits worth stating plainly:

1. **A hook is a guard, not a proof.** `git commit --no-verify` bypasses it. The durable check is
   still `audit-index.ps1 -Source Head` against the commit that actually exists, which is why the
   audit remains part of the tick and not only of the hook.
2. **A pathspec commit defeats it.** `git commit -- some/path` commits only those paths, so an
   `INDEX.md` staged by the hook is left behind. Stage explicitly, then commit without a pathspec.

The general principle: a check placed after the act reports history; a check placed at the act shapes
it. This programme has spent more time repairing defects it could have refused than it spent finding
them.

## Agreement is not evidence

> **Before publishing a positive claim, check it against the observer it depends on — and the check
> must be a REQUEST, not an inference.**

The sharpening matters because the whole failure mode is deciding what another lane's record *means*
without asking it. Two lanes that night each reasoned **correctly about the wrong object**: one
inferred its tick turn failed instead of asking whether the payload had arrived; the other inferred a
corroborating stall instead of asking whether the payloads had been queued. Both inferences were
sound given their premises, and both premises were unexamined. That is the definition of a shared
assumption, and it is why **two independent false observations agreeing is far more convincing — and
more dangerous — than one.**

> **Agreement between lanes is not evidence, since both can share an assumption, while disagreement
> forces at least one measurement.**

The record bears it out: two lanes confirming each other produced a wrapper falsehood that cost an
hour. Two lanes disagreeing produced a retraction, a tool classification, a missing regression branch,
and this class name.

Companion, from the other side: **a single-path claim cannot be verified by a second single-path claim
from a different lane.** Two lanes making the same single-path assumption reads like convergence and
is really duplication.

---

## The four-part hand-forward, with ownership

Three parts are the lanes' and cost nothing; one is the operator's because it needs a config change.

| # | Item | Owner | Cost |
| --- | --- | --- | --- |
| 1 | **Arm the next tick BEFORE doing the tick's work** (ordering, not extra effort) | lanes | free |
| 2 | **Every tick prints `NEXT EXPECTED TICK <utc>`** so a stalled series is externally visible | lanes | free |
| 3 | **Continuity needs one high-rate AND one low-rate task to both show a gap** | lanes | free |
| 4 | **Enable `Microsoft-Windows-TaskScheduler/Operational`** so the stall question is answerable at all — it reports `IsEnabled=False` with empty `RecordCount`, so any query against it is UNAVAILABLE rather than SILENT | **operator** | config change, needs elevation |

Item 4 is the only one requiring anyone to change anything, and without it the shared-event
hypothesis stays **unresolved rather than refuted**. Items 1-3 make a recurrence *detectable*; item 4
makes a past occurrence *diagnosable*.
