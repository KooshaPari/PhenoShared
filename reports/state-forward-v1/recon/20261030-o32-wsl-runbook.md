# Operations runbook — WSL failed-dependency recovery (O32, 2026-10-30)

Obligation: **O32 — Operations, sanitized logs and failed dependency recovery**
Closure oracle (positive): correlated task/lease/process logs without secrets,
exact owned cleanup/marker repair and dependency recovery runbook.
Closure oracle (negative): unrelated service restart, broad process kill,
credential leak and silent cleanup failure rejected.

## Host facts (verified 2026-10-29/30)

- Host: `desk` (Windows 11, WSL2 Fedora 44), ssh `desk`, Tailscale 100.96.135.160.
- WSL root filesystem: ext4.vhdx, observed 610.8 GB allocated. D: (same physical
  HDD) had 8.5 MB free at the worst point; rose to ~9 GB after the move started.
- Recovery job: robocopy moving ~107 GB from D: to E: (same physical HDD) at
  ~3 MB/s → multi-hour. Still running at last check (robocopy process alive,
  D: 5.99 GB free).
- Two prior WSL I/O failures on this host today; both recovered without data
  loss, but the disk is the binding constraint.

## Rule: inspection is not free on this host

Every `ssh desk 'wsl -e bash ...'` regrows the vhdx and costs host disk. D: free
moved 2.6 → 9.0 → 5.93 GB during a single session of diagnostics. Therefore:

- Do not run exploratory `wsl` commands "just to check". Batch checks.
- Prefer reading artifacts already on the Mac (receipts, manifests, TSV) over
  re-probing the host.
- Never run a second ssh reconnect within 30 s: Windows OpenSSH resets the
  handshake (`kex_exchange_identification: read: Connection reset by peer`).
  The host is not down; ping stays ~26 ms. Wait and retry.

## Owned cleanup (allowed)

- Stop a process you started, by the exact pid you recorded, after confirming
  it is still the same process (pid + start time + cmdline). Never kill by name.
- Remove files you created, by exact path. Never `rm -rf` on a directory you did
  not create.
- Repair a marker you own (e.g. an `active_pids/<id>` file) by rewriting it
  with the verified value, not by deleting it.

## Forbidden on this host

- Broad process kill (`pkill`, `killall`, killing by pattern).
- Restarting unrelated services (postgres, herdr, the WSL VM, Windows services).
- `git clean -fd`, `rm -rf` on shared dirs, any data-loss command (see the
  destructive-command blocklist in AGENTS.md).
- Deleting lock files or database directories as a remedy for an unverified
  hypothesis. The Paperclip incident (2026-10-28) is the standing warning: a
  held postgres database plus a refused start was diagnosed as "stale lock"
  without evidence; the cause is still UNKNOWN. Diagnostic only.

## Failed-dependency recovery sequence

1. Confirm the failure is real: capture the actual error text, the postgres/log
   output, and the on-disk state. Do not infer the cause.
2. Check disk before anything else: `df -h` on WSL, D: free on Windows. If D:
   is under 1 GB, stop — no recovery work will succeed until the move finishes.
3. Identify the owner of the failing resource (pid, parent, start time, cmdline).
   A pid alone is not identity; bind pid + start identity + boot id + native id.
4. If the resource is owned by this agent/session: clean up exactly that
   resource, by exact pid/path, and record the marker repair.
5. If the resource is owned by something else: escalate. Do not touch it.
6. Re-run the smallest possible verification of the recovery (one command, one
   check) and record the result with a timestamp. Do not claim recovery from a
   single successful probe.

## Correlated logging (not yet qualified)

- Task/lease/process logs exist but are not correlated across the three.
- No secret-leak scan has been run on the logs; treat every log as potentially
  containing credentials until proven otherwise.
- The "mature observability/recovery" half of O32 is unqualified.

## Verdict

O32 stays **open**. The runbook above is the honest state: owned cleanup and
marker repair are understood and safe; correlated logging, secret hygiene, and
verified recovery are not. The host is fragile enough that recovery work must
wait for the robocopy to finish and D: to have headroom.
"