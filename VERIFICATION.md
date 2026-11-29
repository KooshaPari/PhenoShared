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
| 2026-11-29T07:01 | merge tree of `99afabb`+`0ba9dae0` | **PASS (0 violations)** | Pre-merge check for PR #6. |
| 2026-11-29T07:05 | `fd09a19` | **PASS (0 violations)** | After the residue-claim retraction (PR #8). |
| 2026-11-29T07:09 | `c85e319` | **PASS (0 violations)** | After HC-restore readiness (PR #10). |
| 2026-11-29T07:20 | `16e007b` | **PASS (0 violations)** | After the `hc`-is-installed correction (PR #11). |
| 2026-11-29T07:29 | `22ecfeb` | **PASS (0 violations)** | After the two-faults document (PR #12). |
| 2026-11-29T07:35 | `2d05009` | **PASS (0 violations)** | After reachability was resolved (PR #13). |
| 2026-11-29T07:41 | `554dfa1` | **PASS (0 violations)** | After the CI step-count evidence (PR #14). Fresh clone of master. |

### This ledger was missing from `master` until now

It existed only on `chore/legacy-preservation-20261126`. The mitigation for the never-running CI was
therefore not in the place people read. Added to `master` alongside the pre-push hook below.

### The hook was INERT until now, which is the same failure class as the workflow

`hooks/pre-commit` is committed as `100755`, but `core.hooksPath` is **unset**, so git never ran it.
Two controls existed (`evidence-guard.yml`, `hooks/pre-commit`) and **neither executed** — one
because of billing, one because nobody set a config key. That is the absence-shaped failure this
repo keeps documenting: a thing that exists is not a thing that runs.

Activation, once per clone:

```
git config core.hooksPath hooks
git config --get core.hooksPath      # expect: hooks
```

### `hooks/pre-push` — the guard, actually executing

Added because the workflow cannot run and the pre-commit hook never called the guard anyway.
It runs `verify-locally.sh` only when the outgoing range touches evidence paths, so an ordinary
docs-only push is not delayed by a ~2–3 minute check.

Characterised on **both** paths before being trusted:

| Case | Input | Observed |
| --- | --- | --- |
| unrelated path | a range touching no evidence file | exits 0, guard **not** run |
| evidence path | a real commit touching `legacy/README.md` | guard **ran**; steps printed; `HOOK_EXIT=0` |
| override | `SKIP_EVIDENCE_GUARD=1` | prints `SKIP_EVIDENCE_GUARD=1, evidence guard NOT run`, exits 0 |
| branch deletion | all-zero local sha | exits 0, ignored |

The evidence case was first tested with `git log -1 -- legacy/` on a **shallow** clone, which grafted
the parent and produced an empty diff — a false PASS. It was re-tested with a real local commit
before the result was believed.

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
  omission. **As of 2026-11-29 `hooks/pre-push` runs it automatically on evidence-touching pushes**,
  provided `core.hooksPath` is set in the clone.
- **A guard is not a proof.** `git commit --no-verify` bypasses the pre-commit hook, `git push
  --no-verify` bypasses pre-push, and this script can simply not be run. The row for the exact HEAD
  is what counts, and only if it exists.
