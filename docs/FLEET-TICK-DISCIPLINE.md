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
| mosquito | due 04:39:44Z, fired 05:47:56Z, **68m12s late** | a genuine miss |

**Three of four silences were unarmed schedules, not stalled schedulers.** Only one due tick actually
missed. So the dominant cause of a gap in this fleet's tick records is **an unarmed schedule**, and
the single late fire is what a real stall looks like.

A report leading with "platform stall" would have described the **rarest observation as if it were the
representative one**. The base rate was only visible because one lane named the reason for its own
silence instead of just reporting "no coverage".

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

**Reserve note on arming two slots ahead:** that improves survival probability and does nothing for
detection. Two armed slots means a stall takes **two** missed fires to become visible, which is the
wrong direction on the axis that matters. Do not let it substitute for the deadline.

## Continuity needs two sampling rates

Per-task counts over *frequent* tasks all sample the same timescale, so a short stall hides between
their natural beats. Continuity is claimed only if **a high-frequency task AND a low-frequency task
both show a gap**; if either keeps firing throughout, the answer is CONTINUOUS.

This is the same move as the paired disk instruments and as the report's note 13 control path. The
shared principle: **do not let one observer's properties decide the answer.**

## Agreement is not evidence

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
