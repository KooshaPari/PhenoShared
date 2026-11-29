# VERIFICATION — the local evidence guard, per HEAD

## Why this file exists

`.github/workflows/evidence-guard.yml` is the control of record, but on this account **GitHub Actions
has never started a single job**:

```
The job was not started because recent account payments have failed
or your spending limit needs to be increased.
```

Measured repeatedly on 2026-11-28 and 2026-11-29 across every push: each run reaches
`conclusion=failure` with `runner_id=0` and `steps=0`. **Zero steps have ever executed.** A workflow
that exists and never runs is not a passing check, and a green-adjacent colour from it must never be
quoted as evidence.

`verify-locally.sh` (added in PR #7, merged here) runs the **same three checks** locally. This file
records each run against the exact commit it applied to, because "the guard passes" is worthless
without naming the HEAD it passed on.

## Entries

| UTC | HEAD | Result | Notes |
| --- | --- | --- | --- |
| 2026-11-29T06:45–06:48 | `acc197a8` | **PASS (0 violations)**, exit 0 | First recorded run. Manifest check reproduced the pinned SHA-256 `03756206fe2101eff7dae51df68b567867fcaa84c57a20e3a1915f2b0fb0416a` exactly. |

### What the three checks assert

1. **No tracked binary payloads** — by extension *and* by magic bytes. Both passed.
2. **Residue manifest unmodified** — `expected == actual == 03756206…416a`. This is the manifest whose
   161 entries the report now describes correctly: 160 committed and byte-verified, 1
   (`herdr-validator.exe`, 812,032 B) deliberately excluded by the no-binary-payload policy.
3. **Retired-task definitions preserved as text evidence** — both present. Presence is required;
   importing them onto any host remains prohibited.

## Rules

- **Run it before pushing anything that touches evidence**, and record the row here with the HEAD.
- **Do not quote a CI colour as evidence.** `VERDICT=NEVER_ASSIGNED_ZERO_WORK` means void, every time.
- **The tick does not run it automatically.** It takes ~2 min 51 s, which is a poor fit for a 15-minute
  heartbeat; it is run on evidence-touching changes instead. That is a deliberate cost choice, not an
  omission.
- **A guard is not a proof.** `git commit --no-verify` bypasses the pre-commit hook, and this script can
  simply not be run. The row for the exact HEAD is what counts, and only if it exists.
