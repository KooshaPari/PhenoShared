# INDEX — start here

`KooshaPari/herdr-fleet`, branch `chore/legacy-preservation-20261126`.

This repository is the **storage of record** for the retirement of legacy Herdr (0.9.5) on
KOOSHAPARI-DESK, kooshas-laptop and nixos, and for the preservation of everything that had to survive
the removal. If a claim about that work is not in this repo or derivable from it, treat it as
unverified.

---

## Reading order

| # | Read this | Why |
| --- | --- | --- |
| 1 | `hosts/desk/legacy-migration-input/RETIREMENT-REPORT-20261128.md` | The evidence report. Every claim carries its instrument, its label (PROVEN / HYPOTHESIS / UNKNOWN), and 14 method notes. **8 explicit unknowns.** |
| 2 | `hosts/desk/legacy-migration-input/REPORT-IDENTITY.txt` | Which revision of that report you are holding, with a never-deleted generation appendix. **A quote of any superseded hash is retracted text.** |
| 3 | `hosts/desk/legacy-migration-input/RESIDUE-PRESTATE-mac-nixos-20261128.md` | What actually remains on Mac and nixos. Corrects the original census. |
| 4 | `hosts/desk/legacy-migration-input/DISK-READINGS.txt` | Why the disk threshold rule was **not adopted**. |
| 5 | `docs/FLEET-TICK-DISCIPLINE.md` | The absence-shaped-failure class and the tick rules. Fleet-level, not Herdr-specific. |
| 6 | `hosts/desk/legacy-migration-input/LEDGER-WBS-PERT-20261128.md` | WBS, dependency DAG, critical path, intent ledger. |
| 7 | `scripts/README.md` | The host-clock disk sampler, and its **gated** registration command. |

---

## Verified artefacts

Every blob below is retrievable from GitHub by hash:

```
gh api repos/KooshaPari/herdr-fleet/git/blobs/<blob>
```

| Path | Blob | What it is |
| --- | --- | --- |
| `hosts/desk/legacy-migration-input/RETIREMENT-REPORT-20261128.md` | `0feb3209` | Evidence report, generation 19 |
| `hosts/desk/legacy-migration-input/REPORT-IDENTITY.txt` | (this commit) | Identity pins + generation appendix |
| `hosts/desk/legacy-migration-input/RESIDUE-PRESTATE-mac-nixos-20261128.md` | `66566f69` | Residue pre-state + GC-root resolution + exact procedure |
| `hosts/desk/legacy-migration-input/DISK-READINGS.txt` | `8c1f7b35` | Disk series, bias analysis, "no sampler, no rule" |
| `docs/FLEET-TICK-DISCIPLINE.md` | `402bee40` | Absence-shaped failure, arm-first, due-time defect, queued-run tell |
| `hosts/nixos/INCIDENT-20261128-user-profile-reset.md` | `ec059026` | INCIDENT: user nix profile recreated (gens reset to 1), not pruned. Decision-A target still present. Open, read-only |
| `hosts/desk/legacy-migration-input/LEDGER-WBS-PERT-20261128.md` | `efae60dc` | WBS / PERT-DAG / intent ledger |
| `hosts/desk/legacy-migration-input/tombstone-desk-legacy-install.md` | `8572e7a4` | Tombstone: the 0.9.5 install and its removal |
| `hosts/desk/legacy-migration-input/tombstone-expanded-removal-20261126.txt` | `e2db49c4` | Tombstone: expanded targets + residue tree |
| `hosts/desk/legacy-migration-input/desk-herdr-install-manifest-20261126.txt` | `f439b9f3` | Per-file manifest of the removed install |
| `hosts/desk/legacy-migration-input/OPERATOR-DIRECTIVE-legacy-herdr-retired.md` | `7b901363` | The directive that authorises the retirement |
| `legacy/ARCHIVES.md` | `625ea0d0` | Archive identity + full member listings (the tarballs are NOT committed) |
| `scripts/disk-sampler.ps1` | `065a72b6` | Host-clock disk sampler |

Preserved work product: `legacy/desk/residue-tree/` holds the residue tree. **160 of the manifest's 161
files are committed and each SHA-256 was re-verified from the git object store** (`SHA256_VERIFIED=160`,
`SHA256_MISMATCH=0`). The 161st, `herdr-validator.exe` (812,032 bytes), is deliberately **not**
committed (no-binary-payload policy); its identity survives in
the manifest, its bytes never entered git. Committed total: **153,485 bytes** = manifest 942,337 −
812,032 (excluded binary) + 23,180 (the tree's own `README.md`, added at commit time). Manifest:
`hosts/desk/legacy-migration-input/residue-tree-manifest.json`.

---

## What is established, and what is not

**Established (PROVEN):** the Desk install is gone; 5 legacy paths absent; `HerdrServerMedium`,
`herdr-facade` and `StartHerdrApp_LegacyCopy` absent with no orphan TaskCache key; the Mac symlink is
gone; nixos reduces to one store path pinned by exactly 5 `nix-env` generations; HC (`herdr-core`/
`herdr-app` v0.1.22) and `\StartHerdrApp` were never touched; the archive never contained the validator
or the privileged writer.

**Not established — 8 explicit unknowns** in the report, including: who registered `\StartHerdrApp`
at 2026-11-25T23:34:40.597Z (writer *class* proven: PowerShell `Register-ScheduledTask`; identity
unknown, and the host **structurally cannot record** the event class); whether the two legacy task
definitions ever pre-existed; and whether any surviving 812,032-byte validator copy exists outside
three searched scopes.

---

## Open decisions — all need the operator, none can be advanced read-only

Each has a default of **no action**.

### A. NixOS: remove the 5 generations that pin `herdr-0.9.5`

Verified: generations **15–19** are the only GC roots; the **current** profile (gen 23) does **not**
contain herdr, so the running system is unaffected; **31M**; **no root required**.

```bash
nix-env --delete-generations -p /home/kooshapari/.local/state/nix/profiles/profile 15 16 17 18 19
nix-collect-garbage
```

Do **not** use `--delete-generations old` (drops 22 generations, far beyond the 5 that matter) and do
**not** use `nix-store --delete --ignore-liveness` (breaks the referencing profiles).

### B. Register the host-clock disk sampler

Command and rationale in `scripts/README.md`. Deliberately **not executed**. Until it runs, there is no
fixed-interval disk series, and **no threshold floor should be adopted** — the observed `MIN` is an
upper bound, and any floor derived from it would warn **too late**.

### C. GitHub Actions billing

`evidence-guard` exists in `.github/workflows/` and has been **triggered** on every push, but the job
has **never started**:

> The job was not started because recent account payments have failed or your spending limit needs to
> be increased.

So `conclusion=failure` there is a **scheduler** failure, not a check failure. **Every CI result is
void**, and the guard's logic was validated **locally** instead (all four steps pass, plus a firing
negative control). Billing state could not be read read-only: `repos/…/actions/billing` and
`users/…/settings/billing/actions` both return **404**, the second explicitly for missing `user` scope.

**The decisive measurement is not the colour, it is the step count.** A red X could mean "the check
found a problem". This one means no check ran. Re-verified 2026-11-29T07:40Z against the newest push:

```
$ gh api repos/KooshaPari/herdr-fleet/actions/runs/<newest>/jobs
  job: evidence-guard
  status    = completed
  conclusion= failure
  runner_id = 0        <- no runner was ever allocated
  steps     = 0        <- zero steps executed, not "all steps failed"
```

`runner_id=0` and `steps=0` are what separate "the check failed" from "the check never existed".
Re-checked at 10 consecutive pushes across 13 PRs; the annotation has been identical every time, and
billing remains unreadable from this host (`404`, plus a `user`-scope refusal on the second route).

**The local validation is now a committed artefact:**
[`verify-locally.sh`](verify-locally.sh) runs the same three checks, in the same order, with the same
assertions, and exits non-zero on a violation. Run it from the repo root before any push that touches
`legacy/`, `hosts/desk/legacy-migration-input/`, or `.github/`.

It was characterised on **both** paths before being trusted, because a check that only ever prints
`PASS` is not evidence:

| Injected violation | Result |
| --- | --- |
| none (baseline) | `RESULT=PASS` exit 0 |
| append a byte to the pinned `residue-tree-manifest.json` | `RESULT=FAIL` exit 1 |
| add a tracked `.exe` | `RESULT=FAIL` exit 1 |
| add a tracked file with ELF magic bytes | `RESULT=FAIL` exit 1 |
| delete `task-backups/herdr-facade-…xml` | `RESULT=FAIL` exit 1 |
| restore everything (post-control) | `RESULT=PASS` exit 0, tree clean |

**Expiry on this workaround:** when Actions is unblocked, re-run the workflow once and confirm it
reaches `conclusion=success`; only then treat CI as the control of record and this script as a
convenience. Until that single successful run is observed, do not record `evidence-guard` as green.

**It is no longer something you have to remember to run.** [`hooks/pre-push`](hooks/pre-push) invokes
the script automatically when the outgoing range touches evidence paths, so an ordinary docs-only push
is not delayed. Verified against the real remote on 2026-11-29 both ways: an evidence push fired the
guard and passed; a push with the pinned manifest broken was **refused** (`failed to push some refs`)
and `git ls-remote` confirmed the branch never reached the server.

**The hook is INERT in a fresh clone until you say otherwise.** Git does not run `hooks/` by default,
the same class of failure as a workflow that exists but never starts. Once per clone:

```
git config core.hooksPath hooks
git config --get core.hooksPath      # expect: hooks
```

If that key is unset, the guard is not running, and a green view means nothing was checked. The
ledger of guard runs, with the HEAD each one applied to, is [`VERIFICATION.md`](VERIFICATION.md).

### D. Enable `Microsoft-Windows-TaskScheduler/Operational`

Currently `IsEnabled=False` with empty `RecordCount`. Requires elevation. Without it, any future
task-registration or scheduler question on this host is **unanswerable rather than unanswered** —
which is why one investigation ended in "structurally impossible to attribute" rather than "unknown".

### E. The pre-retirement rollout kit at the repo root is itself a re-exposure path

`install.sh`, `rollout.sh` and `verify.sh` deploy **legacy Herdr 0.9.5** to `mac` and `nixos`. The
nixos path contains `nix profile install github:herdrdev/herdr/v0.9.5` — the exact command that would
re-create the store path decision **A** is about removing.

Running any of them would undo the retirement. They are currently marked **DEPRECATED / CONTRABAND** by
a banner at the top of `README.md`, and `README.md` points here instead. That is a **warning, not a
control**: the scripts are still executable and still present.

Options: quarantine (move to a clearly-named non-executable path), delete (needs a PhenoRegistry
tombstone), or keep as history behind the banner. **Default: keep behind the banner**, since deletion
requires a tombstone and the banner removes the accidental footgun.

---

## Contraband — do not import, do not run

**Task definitions** — preserved as evidence, syntactically **importable** with `schtasks /create /xml`:

- `hosts/desk/legacy-migration-input/task-backups/HerdrServerMedium-20261114-0708.xml`
- `hosts/desk/legacy-migration-input/task-backups/herdr-facade-20261114-0708.xml`

Re-registration is **prohibited by operator directive**, not impossible by construction. Treat any
extracted copy as contraband, not as a tool.

**Rollout kit** — reinstalls the retired product; see open decision **E**:

- `install.sh`, `rollout.sh`, `verify.sh` (repo root)

**Privileged writer** — `legacy/desk/residue-tree/**/herdr-private-copy.cs` is a privileged writer
captured as text. **Never compile or execute it.**

---

## How to check anything in this repo

1. **Is this claim current?** Read `REPORT-IDENTITY.txt` — if the report hash you hold is not the
   generation marked CURRENT, you hold superseded text.
2. **Is this file intact?** Fetch the blob from GitHub by hash and compare. Reading the working tree is
   not proof: relative paths resolve against the session directory, and a missing file produces no
   error when grepped — a **confident false negative**.
3. **Is that host really down?** Never conclude from one path. Use the LAN-vs-tailnet control and verify
   **inside** the host. A control address expires: nixos moved from `10.0.0.6` to `192.168.1.11` / `.9`
   and the old probe still times out today.
