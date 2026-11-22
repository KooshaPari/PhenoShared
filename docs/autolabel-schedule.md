> **Status: the Scheduled Task approach is abandoned — it cannot work on this host.**
> Measured 10 runs: 2 successes, 8 failures with `Access is denied (os error 5)` and
> `ECONNREFUSED` on `\\.\pipe\herdr-core-koosh-default.sock`. Task Scheduler runs the
> task in a different logon session, and the hc core pipe rejects that session even
> though the same user's interactive shell reaches it fine (`hx doctor` 7/7).
>
> The working design is the `session_start` hook: `hooks/state/session-start.ps1`
> records the ledger entry, then launches `hx fleet autolabel --if-missing --quiet`
> from inside a real agent session, which inherits `HC_TERMINAL_SOCKET`. Verified
> live: `33 terminal(s): 0 to label, 9 with a name, 22 unchanged, 2 unnamed`.
> The task has been removed with `-Uninstall`. Keep this file for the failure
> evidence and the `--if-missing` contract, not as an installation instruction.

# Periodic autolabel refresh

Terminals appear unnamed as harness sessions rotate: a new pane starts, and its
`name` label stays empty until someone runs `hx fleet autolabel --apply` by
hand. Within hours the fleet drifts back to a wall of unnamed panes.

This page describes the safe, periodic fix: a Windows Scheduled Task that runs

```
hx fleet autolabel --if-missing --quiet
```

every 15 minutes as the current user.

## What it does

- Every N minutes (default 15) it lists the live terminals and proposes a name
  for each one using the normal autolabel pipeline: custom session title, then
  the session-id animal in its repo context, then the cleaned title.
- It writes a name **only** where the terminal has no name label. A terminal
  that already has a name, whether a human set it or an earlier run did, is
  counted as "with a name" and is never written to.
- Names still go through the same quality gate, so it never writes `pwsh`,
  `jcode`, a numeric label, or any other rejected name.
- Each run appends one summary block (timestamp plus the one-line summary) to
  `~/.kcode/state/autolabel-task.log`.

## `--if-missing` semantics

`--if-missing` is the "fill the gaps" mode, designed to be safe to run forever:

- It names only terminals whose name is absent. It is idempotent: a second run
  over an already-labelled fleet writes nothing.
- It can never overwrite a name, and it is incompatible with `--force`
  (`--if-missing --force` is a usage error).
- Immediately before writing each name it re-reads that terminal (`terminal.get`)
  and skips the write if a name appeared since the listing. A name set by a
  human mid-run always wins, even inside a single scheduled pass. A failed
  re-read is treated as "not missing", so the task errs toward doing nothing.
- It never touches terminals it did not name. Terminals that already had a name
  receive no `terminal.label` call at all.

`--quiet` suppresses the per-terminal lines; the summary line still prints, which
is what the log captures. `--json` still emits the full summary and the list of
applied and raced terminals.

## Install

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File install\schedule-autolabel.ps1 -DryRun
powershell -NoProfile -ExecutionPolicy Bypass -File install\schedule-autolabel.ps1
```

Parameters:

| Parameter | Default | Meaning |
| --- | --- | --- |
| `-IntervalMinutes <n>` | `15` | Minutes between runs. Minimum 1. |
| `-DryRun` | off | Print the wrapper, task parameters and planned actions. Writes nothing. |
| `-Uninstall` | off | Remove the task and the generated wrapper. The log is kept. |

Registration details:

- Task name: `hx-autolabel-refresh`.
- Runs as the current user with a **Limited** token: no elevation, no admin.
  It runs only while that user is logged on, because it needs the same hc core
  the user's terminals connect to.
- Action: a generated wrapper at
  `%LOCALAPPDATA%\harness-plumbing\autolabel-run.cmd`, which invokes
  `bun <repo>\src\cli\index.ts fleet autolabel --if-missing --quiet` and appends
  the output to the log.
- Trigger: once, one minute from registration, then every `-IntervalMinutes`
  indefinitely.
- Settings: start when available, ignore a new instance while one is running,
  five-minute execution limit.

## Disable / remove

```powershell
# see what would be removed, change nothing
powershell -NoProfile -ExecutionPolicy Bypass -File install\schedule-autolabel.ps1 -Uninstall -DryRun

# remove the task and wrapper
powershell -NoProfile -ExecutionPolicy Bypass -File install\schedule-autolabel.ps1 -Uninstall
```

To pause without uninstalling: `Disable-ScheduledTask -TaskName hx-autolabel-refresh`.
To resume: `Enable-ScheduledTask -TaskName hx-autolabel-refresh`.

## What it will never do

- **Never overwrites a name you set**, even if that name differs from what
  autolabel would have chosen.
- Never writes a name that fails the gate.
- Never runs elevated, and never registers a machine-wide task.
- Never edits `~/.jcode/config.toml`, `mcp.json`, or any harness config.
- Never deletes a name, a terminal, or a label. Removal of autolabel-written
  names is a separate, explicit `hx fleet autolabel --revert` decision.

## Verify

```powershell
# what would the next scheduled pass do?
hx fleet autolabel --if-missing --dry-run --json

# run it once by hand, then again to prove the second pass writes nothing
hx fleet autolabel --if-missing --apply
hx fleet autolabel --if-missing --apply

# recent runs
Get-Content "$env:USERPROFILE\.kcode\state\autolabel-task.log" -Tail 20
```
