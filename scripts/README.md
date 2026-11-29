# `scripts/` — host-clock instruments

## `tick-ledger.ps1`

Makes a **stopped heartbeat visible in one line**, because on 2026-11-28 the heartbeat was armed at
13:51:48Z, silently stopped, and the 11 h 45 m gap was only noticed when a human resumed the session.

```powershell
pwsh -NoProfile -ExecutionPolicy Bypass -File scripts\tick-ledger.ps1 -Note 'tick 23'
```

It prints how long since the last recorded tick, then appends the current one:

```
LEDGER_ROW_COUNT=1
LEDGER_PRIOR_UTC=2026-11-28T13:52:14.6630790Z
LEDGER_GAP_SECONDS=42300
LEDGER_GAP_HUMAN=0d 11h 45m 00s
LEDGER_GAP_ALERT=True
```

**What it cannot do, stated so nobody over-trusts it:** if no tick runs, no row is written. Silence is
not self-reporting. The ledger removes the *reconstruction*, not the absence. A gap also measures
**time since the last row**, not scheduler health — queue-until-wake makes idleness and lateness
indistinguishable from inside, which is why it prints the previous timestamp verbatim instead of only
a verdict.

`-ReadOnly` reports without appending. `LEDGER_GAP_ALERT=True` above 2× the expected 900 s interval.
Exit code is always 0; the verdict is in `LEDGER_GAP_ALERT`, never in the exit status.

Ledger lives at `C:\Users\koosh\Agents\state\herdr-tick-ledger.tsv` — host-local runtime data by
policy, not storage of record. The durable narrative stays in the committed documents.

Tested three ways: first run (`GAP_SECONDS=NA`), immediate second run (`0.2` s, no alert), and a
seeded 11 h 45 m gap (`42300` s, `ALERT=True`).

---

## `heartbeat-tick.ps1`

The lane's combined read-only probe: repo local-vs-remote, tracked binaries, working-tree status,
the four scheduled tasks, HC core status, disk, network, and CI.

```powershell
pwsh -NoProfile -ExecutionPolicy Bypass -File scripts\heartbeat-tick.ps1
```

**This script used to live only in `E:\koosh\Agents\scratch\...`.** Scratch is volatile by standing
policy. A scheduled task pointing into scratch does not fail loudly when scratch is cleared: the
tick series simply stops, which is indistinguishable from a quiet period. It now lives in the storage
of record, and its `RepoRoot` is derived from `$PSCommandPath` so it is location-independent.

Three deliberate differences from the scratch original:

1. **Missing instruments are loud.** Each external binary (`git`, `gh`, `hc.exe`, `tailscale.exe`) is
   resolved and reported; a missing one prints `INSTRUMENT_MISSING` and its section prints `VOID`.
   The original printed nothing, and nothing reads as quiet.
2. **CI prints the discriminator, not the status word.** A run can sit `status=queued` forever with
   `runner_id=0` and `steps=0`. The script prints `VERDICT=NEVER_ASSIGNED_ZERO_WORK` for that state
   and states the rule: any verdict other than `STEPS_EXECUTED` means the CI colour is **VOID**.
3. **The frozen tell is measured at run level.** `frozen_updated_eq_created` compares
   `run.updated_at` to `run.created_at`. An earlier draft compared job `updated_at` to `started_at`,
   which differ by a legitimate second and reported `False` for a genuinely frozen run — a wrong
   field that would have contradicted the very finding it was built to carry.

**Exit code is 0 even when it reports a problem.** It is a probe, not a gate. Read the printed
fields, never the exit code.

---

## `audit-index.ps1`

`INDEX.md` tells a reader to verify files by **fetching a blob from GitHub by hash**. That only works
if the hashes *in the index* are right — and an index with a wrong hash is worse than no index, because
it looks authoritative and sends a reader to the wrong object. That is a confident false positive, the
exact defect class this programme catalogued.

So the index is **audited rather than trusted**.

```powershell
pwsh -NoProfile -ExecutionPolicy Bypass -File scripts\audit-index.ps1
pwsh -NoProfile -ExecutionPolicy Bypass -File scripts\audit-index.ps1 -Fix
```

### `malformed_hash_rows` — why a silent skip was a defect

The row regex used to accept only a strict `8 lowercase hex` form and **silently skip** anything else.
A row with doubled backticks therefore disappeared from the audit while it still printed
`RESULT=CLEAN`. A two-row table reported `index_table_rows=1` and passed.

That is the programme's own defect class — absence reported as health — sitting inside the checker.
Malformed rows are now counted, named, and treated as failure. A vanished artefact can no longer hide
behind a typo.

### `test-audit-index.ps1` — the audit is tested, not assumed

```powershell
pwsh -NoProfile -ExecutionPolicy Bypass -File scripts\test-audit-index.ps1
```

A checker that can only say CLEAN is a false-negative machine. This harness builds throwaway git
repositories, injects one defect per case, and asserts the audit detects it: wrong hash, dropped
decision heading, vanished reading-order target, untracked table path, malformed hash row, and `-Fix`
repair. It also runs a CLEAN control so the detector is not merely always-fail.

Last run: **17/17 assertions passed, `RESULT=ALL_CASES_BEHAVED_AS_REQUIRED`.** Live index:
`hash_matches=12`, `malformed_hash_rows=0`, `RESULT=CLEAN`.

### `-Source Head|Index` — and why a pre-commit check needs `Index`

By default the audit compares `INDEX.md` against **`HEAD`**. That is wrong for a pre-commit check:
at commit time `HEAD` is still the *previous* commit, so the audit passes while the stale hash is
being introduced, and fails only afterwards. Measured on this repo, with a modified document staged
and `INDEX.md` untouched:

| Source | Result |
| --- | --- |
| `-Source Head` | `hash_MISMATCH=0`, `RESULT=CLEAN` — **blind** |
| `-Source Index` | `hash_MISMATCH=1`, `MISMATCH … index=ec51fca0 actual=131fe826` — **caught** |

The `hooks/pre-commit` guard audits the index, so the defect is blocked where it is created instead
of repaired afterwards. Enable it once per clone:

```powershell
git config core.hooksPath hooks
git update-index --chmod=+x hooks/pre-commit
```

A hook is a guard, not a proof: `git commit --no-verify` bypasses it, and the durable check remains
`audit-index.ps1 -Source Head` against the commit that actually exists.

### What it checks

1. every `| path | hash |` row in `INDEX.md` — the path is tracked at HEAD, and the short hash is a
   prefix of the actual blob hash;
2. every decision heading **A–E** is present, so a decision cannot be silently dropped;
3. every reading-order target resolves on disk;
4. no row looks like a hash row without parsing as one (`malformed_hash_rows`).

It exits non-zero on any of those failing. This is the repo's one self-check that does not need CI,
which matters because CI has never been able to run here (see `INDEX.md` decision C).

---

## `disk-sampler.ps1`

The disk threshold question in this programme could not be answered because **the sampler did not
exist**. Every figure came from an agent heartbeat, and agent heartbeats are *queue-until-wake*: a due
tick in an idle session is queued and delivered only when something wakes the session. So the real
interval was "whenever a session woke", and samples cluster when a session is **busy** — which is
exactly when churn peaks.

Consequences already recorded in `hosts/desk/legacy-migration-input/DISK-READINGS.txt`:

- the 15-minute sampler **does not exist**;
- the observed `MIN` of 478,433,099,776 is an **UPPER BOUND** on the true minimum;
- a rate, a span-to-envelope, or a `threshold − k × span` floor computed from that series is
  **arithmetic on a sampler that does not exist**, and any such floor would sit too high and
  **warn too late**.

This script is the missing instrument. It is intended to be run by **Windows Task Scheduler**, whose
interval is the host clock and does not depend on any agent turn.

### What it records

One TSV row per run:

| Column | Meaning |
| --- | --- |
| `utc_iso` | UTC timestamp, millisecond precision |
| `drive` | drive sampled (`C:` by default) |
| `psdrive_free_bytes` | `(Get-PSDrive C).Free` |
| `cim_freespace_bytes` | `(Get-CimInstance Win32_LogicalDisk …).FreeSpace` |
| `instrument_delta_bytes` | the difference — a **per-sample instrument check** |
| `host`, `pwsh_version`, `sampler` | provenance, so a row is never anonymous |

It records **no rate, no trend, no floor, no verdict**. Two independent instruments are captured side
by side on purpose: a single-instrument sampler cannot detect its own drift, and their delta should
stay within allocation granularity (a few clusters).

That delta column is the answer to the failure mode this programme kept hitting — a lone number with
no way to tell whether the instrument was healthy. Here every row carries its own cross-check.

### Log location

`E:\koosh\Agents\disk-sampler\samples-YYYYMM.tsv` (monthly rotation by filename).

Deliberately **not** under a `scratch` root: a sampler log in a directory declared "may be emptied at
any time" is not a record. `-LogDir` overrides it.

### Manual test — safe, one row

```powershell
pwsh -NoProfile -ExecutionPolicy Bypass -File scripts\disk-sampler.ps1
```

### Registration — NOT EXECUTED, requires operator approval

The task below is **not registered by this repository or by any agent**. It is written out so the
decision is a single reviewed command rather than an improvised one.

```powershell
# REGISTRATION IS GATED. Do not run without explicit operator approval.
$action  = New-ScheduledTaskAction -Execute 'pwsh.exe' `
             -Argument '-NoProfile -ExecutionPolicy Bypass -File "E:\koosh\CodeProjects\herdr-fleet\scripts\disk-sampler.ps1" -Quiet'
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) `
             -RepetitionInterval (New-TimeSpan -Minutes 10) `
             -RepetitionDuration ([TimeSpan]::MaxValue)
$set     = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
             -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 2)
Register-ScheduledTask -TaskName 'DiskSamplerHostClock' -Action $action -Trigger $trigger `
  -Settings $set -Description 'Host-clock disk sampler; measurements only, no verdicts.'
```

Design notes for whoever reviews it:

- **10-minute interval**, because a fixed interval is the whole point; a 2-hour series at that spacing
  is 13 samples, enough to separate churn from drift.
- **`-Quiet`** keeps scheduler output clean; the row still lands in the TSV.
- **`MultipleInstances IgnoreNew`** so a slow run cannot stack.
- **Exit code 0 unless genuinely broken**, so a benign condition does not mark the task failed. The
  script exits non-zero only on a real error, because a silently failing sampler is the exact defect
  class this programme catalogued.
- **No delete/cleanup of old logs** is included deliberately; rotation by filename is enough and
  retention is a separate decision.

### What it does NOT settle

Building the sampler does not make a threshold rule safe. It makes one *computable*. The rule still
needs the series to exist first, and adoption remains a separate decision with a **default of not
adopting**. A host-clock sampler answers "is there a sampler"; it does not answer "what should the
floor be".
