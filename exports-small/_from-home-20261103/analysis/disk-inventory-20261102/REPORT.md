# Disk Inventory — /Users/kooshapari

**Measured:** 2026-11-02 09:37–10:27 UTC (01:37–02:27 local)
**Method:** read-only `du -sxm` / `du -x -d N`, bounded `find -maxdepth`. Nothing deleted, moved, or modified.
**Raw data:** all `*.tsv`, `*.log` in this directory.
**Units:** GB = `du -sxm` MB / 1024 (i.e. GiB).
**Status:** superseded by the FINAL STATE section below. This document records the 09:37-10:42
inventory; the pools it calls reclaimable have largely been reclaimed by other actors since.
**Caveat:** summing `du` across many sibling directories over-counts against a single parent `du`
because APFS clones and hard links are charged per directory. Measured here: `scratch/` parent
50.65 vs subdir sum 52.03 GiB (+2.7%); `sessions/` parent 3.42 vs per-file sum 12.99 GiB (+280%).
Totals below use the parent figure wherever one exists. Live caches also move during a session —
`~/Library/Caches` read 14.92 GiB at 01:49 and 18.00 GiB at 10:42.

## SAFETY AUDIT — execution lists sanitized @ 2026-11-03T07:18Z

Every path in `targets/wave5-trunk-artifacts.txt` was checked with `git ls-files` inside its owning
repo.

| | Count |
|---|---:|
| Original entries still existing | 109 (of 640; rest already deleted) |
| **Contain git-tracked files -> removed** | **11** |
| Removed by `build`/`dist` name rule | 11 |
| **Sanitized list** | **87 paths, 1.42 GiB, verified 0 tracked** |

New file: `targets/wave5-trunk-artifacts-SAFE.txt`. The original list must not be used.

Remaining composition: `.pytest_cache` 44, `.ruff_cache` 24, `.turbo` 8, `__pycache__` 7, `target` 2,
`.mypy_cache` 2 — all regenerable, none tracked.

**Conclusion: Wave 5 is not worth executing.** 1.42 GiB of test caches against 324 GiB free is
churn that forces rebuilds. The audit was the deliverable, not the reclaim.

---

## LANE VALIDATION — round 4 @ 2026-11-03T06:31Z

### Lane D — the "MOSTLY SAFE — verify" caveat was RIGHT: **11 of 20 are git-tracked**

The classifier labelled `build` (14 dirs) and `dist` (8 dirs) "MOSTLY SAFE — verify no committed
build output / no `build/` holding source". That verification had never been done. It has now:
`git ls-files` run against each path inside its owning repo.

| Verdict | Count |
|---|---:|
| **TRACKED — must not delete** | **11** |
| SAFE (0 tracked) | 8 |
| Not in a repo | 1 |

The dangerous ones:

| Tracked files | Path | Why it matters |
|---:|---|---|
| **281** | `Phenotype/repos/khostty/src/build` | **Zig source module, not build output** |
| **281** | `herdr-pr/herdr/vendor/libghostty-vt/src/build` | Zig source module |
| 58 | `OmniRoute/tests/unit/build` | test fixtures |
| 36 | `OmniRoute/scripts/build` | build scripts |
| 21 | `Phenotype/repos/khostty/dist` | tracked dist |
| 6 | `Civis/crates/build` | |
| 3 each | `khostty/src/apprt/gtk/build`, `libghostty-vt/dist`, `AgilePlus/.../web/dist`, `careers/.../agileplus-dashboard/web/dist` | |
| 2 | `portage/crates/harbor-bun-viewer/dist` | |

**Conclusion: the whole `build`/`dist` category must be excluded from any cleanup.** Name-matching a
directory called `build` catches Zig's `src/build` source module — 562 committed files across two
vendored trees. The category was worth 138 MiB; the risk is losing source. Now a hard rule in the
WBS rather than a caveat.

### Lane B — counts re-derived: **CONFIRMED**

| Claim | Recorded | Now |
|---|---:|---:|
| sessions total | 11,274 | **11,368** (+94) |
| sessions >7 days | 8,382 | **8,406** (+24) |
| sessions >30 days | 3,120 | **3,272** (+152) |
| `builds/versions` | 0.95 GiB | **0.95 GiB, 6 version dirs — exact** |

### Lane A — loose-files claim: **CONFIRMED**

The doc said ~40 loose files, each under 1 MB, under 0.1 GB total. Measured: the largest loose file
in `$HOME` is `usageops.md` at **0.23 MiB**, and the whole loose-file set sums to **under 10 MiB**.
The claim holds with margin.

---

## LANE VALIDATION — round 3 @ 2026-11-03T06:29Z

### Lane A — the 0.05% gap is the tool, not the data: **EXPLAINED**

`du -m` rounds **up** to the next MiB for every entry independently, so summing 294 rounded entries
always exceeds the rounded parent. Measured on 9 entries:

| Entry | `du -m` | `du -k` | excess |
|---|---:|---:|---:|
| `.rustup` | 13,338 MiB | 13,657,720 KiB | 0.38 MiB |
| `.cargo` | 11,390 | 11,662,344 | 0.99 |
| `.config` | 3,315 | 3,393,776 | 0.77 |
| `.forge` | 8,378 | 8,578,256 | 0.80 |
| `.zsh_history` | 1 | 36 | 0.96 |
| 4 more | | | 0.13-0.36 |

**Mean excess 0.556 MiB per entry** — matches the 0.5 theoretical mean for uniform ceil rounding and
sits under the 1.0 maximum.

| | MiB |
|---|---:|
| Lane A gap observed (369.52 - 369.35 GiB) | **174.1** |
| Predicted from ceil rounding (294 x 0.5) | 147.0 |
| Theoretical maximum (294 x 1.0) | 294.0 |

Observed falls inside the predicted band. **Lane A is exact to the granularity of the tool** — there
is no unexplained residue. Anyone re-deriving these numbers should sum `du -k`, not `du -m`.

**Completeness:** `du` emitted **zero** error lines across all 294 entries, so no entry was silently
unreadable.

### Lane D — Downloads: **CONFIRMED to the megabyte**, one unit error found

`~/Downloads` re-measured at **9,771 MiB**, identical to the recorded value, and every one of the top
12 items matches its recorded size exactly (2,088 / 1,706 / 1,081 / 923 / 690 / 191 / 191 / 150 / 103 /
90 / 85 / 83 MiB). Zero drift.

The loose-installer claim also holds: exactly one archive in `$HOME` (`exposure-audit-...tgz`, 1 MiB).

**Correction — unit error:** the installer subtotal read "1.16 GB" but the table listed four items.
1,158 MB is *decimal* GB for the three non-Orca installers (923 + 150 + 85 = 1.13 GiB). Including
Orca.app as the table lists it, the set is **1.80 GiB**. Under this document's GiB convention the
figures are **1.13 GiB (3 installers) / 1.80 GiB (4)**.

### Operational note

Measuring `~/Library` is pathologically slow because `Library/Mobile Documents` (iCloud) blocks on
network enumeration — two `du` passes over it stalled for 13 and 67 minutes before being killed.
Future inventories should exclude `Mobile Documents` or run it under its own timeout.

---

## LANE VALIDATION — round 2 @ 2026-11-03T04:25Z

### Lane A — independent method: **CONFIRMED**

Block-level accounting (`stat -f %b` summed across every file, ×512) versus `du` — two methods that
do not share code:

| Directory | stat blocks | du | diff |
|---|---:|---:|---:|
| `.rustup` | 13.03 GiB | 13.03 GiB | **+0.00%** |
| `Documents` | 10.91 GiB | 10.87 GiB | **-0.33%** |
| `.config` | 3.24 GiB | 3.24 GiB | **+0.02%** |
| `.local` | 10.39 GiB | 10.39 GiB | **+0.00%** |

### Lane C — 12 siblings re-measured: **CONFIRMED**

8 of 12 are within 0.4% of their recorded value: `.codex` +0.3%, `.cursor` 0.0%, `.hermes` 0.0%,
`.rustup` 0.0%, `.cargo` +0.4%, `.claude` 0.0%, `.paperclip` +0.1%. The four large drops are all
cache purges by another actor, not measurement error: `.bun` -96.8%, `.npm` -86.5%, `.cache` -64.3%,
`.kiro` -78.0%, `.forge` -30.2%.

### Lane D — artifacts confirmed, worktrees refuted

| Claim | Verdict |
|---|---|
| 671 artifact dirs / 75,171 MiB, zero nesting, arithmetic exact | **confirmed** |
| 73.4 GiB fits inside `CodeProjects` | **confirmed** |
| `.git` entry count 327 | **confirmed exactly** |
| 383 unique worktree paths | **refuted** -> 317 |
| 100 linked / 283 main | **refuted** -> 139 linked / 178 main |
| 39.4 GB linked footprint | **refuted** -> 35.45 GiB |
| 28 stale registrations | **refuted** -> 0 across 400 repos |

Net: Lane D's artifact classification is sound; its worktree subsection was wrong by 21% on path
count and by 100% on the stale-registration claim. Both are corrected above.

---

## LANE VALIDATION @ 2026-11-03T04:20Z

Each lane was re-checked with a method other than the one that produced it.

### Lane A — home depth-1: **VALIDATED**

| Check | Result |
|---|---|
| **Completeness**: sum of all 294 depth-1 entries vs `du` of the parent | 369.52 vs 369.35 GiB — **gap 0.17 GiB (0.05%)** |
| Sample accuracy: `.rustup`, `Documents`, `.config`, `.local` | **0.0% drift** each |
| `.cargo` | +1.4% |
| `go` | -37.4% (module cache cleaned by another actor) |
| `.bun` | -96.8% (`.bun/install` cache cleared) |
| `Pictures` | +19.0% — confirmed real, not an artifact: `du -m` and `du -k` both report 4.77 GiB, and the newest items are `Photos Library.photoslibrary` / `Photo Booth Library` |

Note the entry count moved 290 -> 294 between 09:30 and 04:20: agents added four new
first-level entries in `$HOME` while this inventory was being validated — the "home root as
scratch pad" finding is live, not historical.

Volume-level reconciliation: home 369.35 + `/Applications` 42.99 + `/Library` 23.66 +
`/private/var` 11.21 + `/usr/local` 1.42 + `/opt` 37.39 + `/Users/Shared` 0.40 = 486.42 GiB,
against `df` used of 567.03 GiB. **Residual 80.6 GiB is not file-attributable** (APFS metadata,
snapshots, sparse files). That residual sits outside `$HOME`, so it does not impugn Lane A — home
itself reconciles to 0.05%.

### Lane B — `~/.jcode` breakdown: **VALIDATED**

| Check | Result |
|---|---|
| Parent vs sum of depth-1 subdirs (current) | 20.98 vs **20.99 GiB** — 0.05% |
| Historical drop explained | scratch -36.14, sessions +0.01, logs +0.04, builds 0.0 -> predicted 21.30 GiB, measured **20.98**, residual -0.32 GiB |

The original Lane B error (a 3.5 GiB total against a 57.6 GiB parent, caused by dropping `scratch`
from the per-subdir pass) does not recur in the corrected figures.

### Lane C — `.kcode` + siblings: **VALIDATED**, with one claim corrected

| Check | Result |
|---|---|
| Recorded 1,186 MiB vs measured now | 1.162 GiB (+0.3%) |
| Internal: 4 version dirs 559+207+132+106 MiB = 1,004 MiB vs `builds/` 1,003 MiB | reconciles |
| Launcher path resolves | `builds/current/kcode` -> `versions/9476f478/kcode`; `current-version` = `9476f478` — consistent |

**Correction:** `~/.kcode/sessions` holds **1,930 of its own files** (25 MiB) while `.jcode/sessions`
holds 11,321. So the kcode fork does **not** share jcode's session store. The documented shim is
about `home_dir()` resolution — and the kcode binaries do contain `.jcode` references, confirming a
shim exists — but "kcode reads jcode data" does not extend to sessions. Both stores are separate.

### Lane D — cleanable classifier: **VALIDATED**, one claim unresolved

| Check | Result |
|---|---|
| Nested/prefix double counting among 671 artifact paths | **0 pairs** |
| Arithmetic: `by-category.tsv` vs `reclaim-sizes.tsv` | both **671 dirs / 75,171 MiB** — exact |
| Bound: 73.4 GiB artifacts inside CodeProjects 229.7 GiB | holds |
| Largest group re-derived: 15 `target` dirs = 59,445 MiB, 79% of the artifact total | holds |

**Unresolved in round 1, resolved in round 2:** the earlier claim of "28 stale worktree
registrations" first could not be reproduced on three repos, and a full prune dry-run across 400
repositories then returned **zero** candidates. The claim is refuted — see round 2.

---

## FINAL STATE @ 2026-11-03T03:57Z — 171 GiB freed end to end

| | 2026-11-02 09:30 | 2026-11-03 03:57 | delta |
|---|---:|---:|---|
| Data used | 739 GiB | **566 GiB** | **-173 GiB** |
| Free | 133 GiB | **304 GiB** | **+171 GiB** |
| Capacity | 85% | **66%** | |

| Tree | Start | Final |
|---|---:|---:|
| `~/.jcode` | 57.61 GiB | **20.98 GiB** |
| ↳ `scratch/` | 50.65 GiB / 8,905 entries | **14.51 GiB / 401 entries** |
| `CodeProjects` | 229.7 GiB | **136.82 GiB** |
| `Library` | 71.8 GiB | **55.75 GiB** |
| ↳ `Library/Caches` | 15.3-18 GiB | **1.73 GiB** |
| `.Trash` | 37.31 GiB | **0** |
| `.kcode` | 1.19 GiB | 1.16 GiB |

### Attribution (what this session actually did)

Almost all of the 171 GiB was reclaimed by **other actors and the harness pruner**, not here:
`.Trash` emptied, 93 of 640 trunk artifact dirs deleted, `Library/Caches` purged, and `scratch/`
shrunk 50.65 -> 14.51 GiB by the 7-day pruner.

This session's own destructive action was narrow and is fully accounted for:
**18 orphaned processes terminated** (17 found by a `lsof` cwd sweep plus 1 more on re-sweep),
reclaiming ~1.6 GiB of deleted-but-open blocks. No file or directory was deleted by this session.

### Remaining opportunity: 4.04 GiB, and not worth taking

| Pool | Present | Size | Verifiable? |
|---|---:|---:|---|
| `careers/wt-*` shells | 17 | 3.58 GiB | **no** — gitdirs missing |
| `Tracera/.worktrees/*` | 7 | 0.09 GiB | no |
| `Phenotype/repos/.wtree/*` | 7 | 0.37 GiB | yes, registered |

These are now source-only shells (the build output was already stripped). Their `.git` references
are broken, so uncommitted work inside them **cannot be verified before deletion**. Trading 3.58 GiB
of unverifiable source for 1.2% of a 304 GiB free pool is a bad trade, so this was deliberately
left alone rather than executed.

### Harness defect found and reported

`crates/jcode-base/src/scratch_maintenance.rs`:

```rust
#[cfg(target_os = "linux")]
fn busy_process_dirs() -> Vec<PathBuf> { /* reads /proc/*/cwd */ }

#[cfg(not(target_os = "linux"))]
fn busy_process_dirs() -> Vec<PathBuf> { Vec::new() }
```

On macOS `busy` is always empty, so the prune guard `in_use` can never be true — despite the doc
comment claiming an in-progress build or shell is "never deleted out from under it".

Observed consequence: the pruner deleted `scratch/wt-civis-1598` while 14 processes had it as cwd
(`git rebase --continue` plus `vi` on `COMMIT_EDITMSG`), and deleted `scratch/shared-target` while
two `herdr server` processes were executing from it. Result: 17 processes orphaned to `ppid=1` with
a deleted cwd, stalled 4d22h, pinning deleted blocks. A second aggravating factor: agents run
`git rebase --continue 2>&1 | tail -30`, which leaves `vi` waiting on a non-interactive stdin
forever. Filed to the jcode maintainer with repro.

---

## STATUS @ 10:56 UTC — cleanup was executed by another actor, not by this session

This session ran only read-only commands. Between the 10:42 measurement and a 10:56 re-check,
**126 GiB was freed by something else** (another pane, another harness, or the operator):

| | 09:30 | 10:56 | delta |
|---|---:|---:|---|
| Data volume used | 739 GiB | **614 GiB** | -125 GiB |
| Data volume free | 133 GiB | **259 GiB** | **+126 GiB** |
| Capacity | 85% | **71%** | |

### What was actually removed (audited against `targets/` and `batches/`)

| Target list | Planned | Removed | Remaining |
|---|---:|---:|---:|
| `wave5-trunk-artifacts.txt` | 640 | **93** | 547 |
| `wave6-libcaches.txt` | 20 | **15** | 5 |
| `batches/scratch-batch-*.txt` | 5,004 | **1** | 5,003 |
| `wave3-careers-worktrees.txt` | 17 | 0 | 17 |
| `wave4-tracera-worktrees.txt` | 7 | 0 | 7 |
| `wave4-phenotype-wtree.txt` | 7 | 0 | 7 |
| `wave2-worktrees-outside.txt` | 22 | 0 | 22 |
| `wave6-caches.txt` | 14 | 0 | 14 |
| `wave8-home-debris.txt` | 5 | 0 | 5 |

Plus `~/.Trash/.kcode-builds` (37.3 GB) is gone.

The 126 GiB is accounted for by exactly three things: the trashed build (37.3), 93 deleted trunk
artifact dirs, and the `~/Library/Caches` purge (15 of 20 app caches, leaving 13 system entries).

### The one number that went the wrong way

`~/.jcode` is **still 57.61 GiB**, and `~/.jcode/scratch` entry count went **6,894 -> 9,035
(+2,141, +31%) in ~80 minutes**. Scratch is being regenerated faster than anything is reaping it.
Every worktree, every cache and every trunk `target/` was untouched by the cleanup.

**Conclusion: the easy 126 GiB is gone and the structural problem is intact.** Worktree removal
(Waves 3-4, ~51 GB of orphaned copies) is the main remaining lever. Scratch reaping was retracted —
see the scratch section; it is already auto-managed and contains live processes.

---

## Volume (as measured 09:30, pre-cleanup)

| Volume | Size | Used | Free | Capacity |
|---|---:|---:|---:|---:|
| `/` (system, sealed) | 926 GiB | 24 GiB | 133 GiB | 16% |
| `/System/Volumes/Data` | 926 GiB | **739 GiB** | **133 GiB** | **85%** |

Everything below lives on `/System/Volumes/Data`. There is no second local volume, so
"MOVABLE" means *move to the desk box (ssh desk) or an external disk*, not "move to another mount".

## Home total: ~583 GB

| Tree | GB | Share |
|---|---:|---:|
| `CodeProjects` | 229.7 | 39% |
| `Library` | 71.8 | 12% |
| `.jcode` | 57.6 | 10% |
| `.Trash` | 37.3 | 6% |
| everything else (first level) | ~186.6 | 32% |

`~` has **290 first-level entries** — 288 directories/files plus `CodeProjects` and `Library`
measured separately. That entry count is itself a finding: the home directory root is being used
as a scratch pad.

## Home first level, top 30

Legend: **FIXED** = required live state, **MOVABLE** = relocatable, **CLEANABLE** = no dependency,
**MIXED** = part of each.

| GB | Path | Class | Note |
|---:|---|---|---|
| 57.57 | `.jcode` | MIXED | 50.65 is `scratch/` (disposable). See §.jcode |
| 37.31 | `.Trash` | **CLEANABLE** | 37.31 of it is one item: `.kcode-builds` |
| 13.03 | `.rustup` | MOVABLE | 13.16 in toolchains; old toolchains prunable |
| 11.72 | `.forge` | MIXED | cache 3.63 + prompt-corpus 4.15 regenerable-ish |
| 11.26 | `go` | MOVABLE | `pkg/mod` module cache is re-downloadable |
| 10.96 | `.cargo` | MOVABLE | git 6.56 + registry 3.82 re-downloadable |
| 10.87 | `Documents` | FIXED | user data |
| 10.39 | `.local` | MIXED | installed binaries — fixed |
| 10.34 | `.cache` | **CLEANABLE** | uv 2.54, ap-wt 2.85, codex-runtimes 1.62, cargo-xwin 1.12 |
| 10.01 | `.bun` | **CLEANABLE** | 10.20 is `.bun/install` package cache |
| 9.54 | `Downloads` | MIXED | 1.16 GB installers + 3.5 GB media; see §Downloads |
| 8.29 | `.colima` | CLEANABLE | Docker VM images; only if colima unused |
| 7.30 | `.codex` | MIXED | worktrees 1.13, sessions 0.78, recovery 0.69 |
| 6.54 | `ComfyUI` | MIXED | model weights |
| 5.82 | `.kiro` | MIXED | `crew/` 5.74 |
| 5.79 | `Applications` | FIXED | IntelliJ 3.94 |
| 4.54 | `.omlx` | MIXED | |
| 4.07 | `.pr948-work.FD5cn1` | **CLEANABLE** | abandoned PR work dir |
| 4.01 | `Pictures` | FIXED | user data |
| 3.98 | `.npm` | **CLEANABLE** | `_npx` 3.50 + `_cacache` 0.58 |
| 3.52 | `.airlock` | **CLEANABLE?** | verify no tool depends on it |
| 3.24 | `.config` | FIXED | |
| 3.08 | `.cursor` | MIXED | `chats/` 2.88 historical |
| 3.01 | `.forge.pre-migrate.bak` | **CLEANABLE** | pre-migration backup, migration long done |
| 2.87 | `.factory` | MIXED | |
| 2.49 | `.fleet-rebase` | **CLEANABLE** | abandoned rebase workspace |
| 2.44 | `.hermes` | MIXED | tools 0.94, hermes-agent 0.90 |
| 1.96 | `.preservation-work` | **CLEANABLE** | |
| 1.90 | `.github-actions-runner` | MOVABLE | |
| 1.53 | `.paperclip` | MIXED | cli 1.38 |
| 1.46 | `.claude` | MIXED | plugins 1.14 |
| 1.19 | `.kcode` | FIXED | builds 1.00 (installed versions) |
| 0.16 | `.helioslite` | FIXED | bin 0.16 |

## `~/.jcode` = 57.57 GB

| GB | Subdir | Class | Action |
|---:|---|---|---|
| 50.65 | `scratch/` | **CLEANABLE** | disposable scratch. See below |
| 3.42 | `sessions/` | HISTORICAL | 11,274 files; 8,382 older than 7d; 3,120 older than 30d |
| 2.37 | `logs/` | HISTORICAL | >1d 1.72 GB, >7d 0.56 GB, >30d 0.22 GB |
| 0.95 | `builds/` | FIXED | installed versions; `builds/versions` 0.95 |
| 0.18 | everything else | FIXED | config, mcp.json, memories, auth, active_pids |

### `scratch/` = 50.65 GB — MANAGED AND LIVE, NOT RECLAIMABLE

Two findings retract the earlier "50 GB disposable" classification:

1. **The harness prunes it already.** `crates/jcode-base/src/scratch_maintenance.rs`:
   `DEFAULT_SCRATCH_RETENTION_DAYS = 7`, overridable with `KCODE_SCRATCH_RETENTION_DAYS` (`0`
   disables), pruned at most once per 24 h behind `scratch-prune.stamp`. That stamp's mtime is
   2026-11-01 16:52. Age histogram confirms it works: **8,732 of 8,905 entries are 1-7 days old,
   only 125 are older than 7 days.**
2. **It holds running state.** 21 live processes have command lines inside scratch, including two
   `scratch/shared-target/debug/herdr server` processes up 3d12h (a live shared `CARGO_TARGET_DIR`)
   and three `git rebase` processes wedged in `scratch/wt-civis-1598` for 4d06h.

Real levers instead of deletion: lower `KCODE_SCRATCH_RETENTION_DAYS`, or relocate scratch via
`JCODE_SCRATCH_DIR` (a move, not a delete). The wedged rebase is an **agent hang**, not a disk issue.

Age profile (by directory mtime, `scratch-age-buckets.tsv`):

| Bucket | Dirs | MB |
|---|---:|---:|
| total | 6,893 | 53,998 |
| unchanged >= 1 day | 6,772 | 42,659 |
| unchanged >= 7 days | 125 | 6,976 |
| unchanged >= 14 days | 2 | 1 |
| unchanged >= 30 days | 0 | 0 |

Nearly all of it is between 1 and 7 days old — recent agent activity, not ancient sediment.

Top entries:

| GB | Path | What it is |
|---:|---|---|
| 10.00 | `scratch/omniroute-758` | registered git worktree of `OmniRoute`, detached HEAD `2193c05d` |
| 6.64 | `scratch/clean-758` | registered git worktree of `OmniRoute`, detached HEAD `f2762a8d` |
| 1.65 | `scratch/tracera-1209-refresh` | worktree |
| 1.61 | `scratch/tracera-main-probe` | worktree |
| 1.28 | `scratch/pmtest` | |
| 1.28 | `scratch/lane-e4` | |
| 1.14 | `scratch/repos` | |
| 0.82 | `scratch/fabric_capability_ffi_c_link_smoke_target` | |
| 0.69 | `scratch/PhenoObservability` | |
| 0.67 | `scratch/hd-g2-dd` | |

`OmniRoute` alone registers 10 worktrees, all in scratch, all detached HEAD.

## Harness siblings (outside `.jcode`)

| GB | Dir | Class |
|---:|---|---|
| 11.72 | `.forge` | MIXED — cache 3.63 + prompt-corpus 4.15 |
| 7.30 | `.codex` | MIXED — worktrees 1.13, sessions 0.78, recovery 0.69, .tmp 0.26 |
| 5.82 | `.kiro` | MIXED — `crew/` 5.74 |
| 3.08 | `.cursor` | MIXED — `chats/` 2.88 |
| 2.44 | `.hermes` | MIXED |
| 1.53 | `.paperclip` | MIXED |
| 1.46 | `.claude` | MIXED — plugins 1.14 |
| 1.19 | `.kcode` | FIXED — `builds/` 1.00, `models/` 0.09, `logs/` 0.05, `sessions/` 0.02 |
| 0.16 | `.helioslite` | FIXED |

**`~/.kcode` is 1.19 GB — 48x smaller than `~/.jcode`.** The kcode fork is not the space problem;
`~/.jcode/scratch` is.

Also: `~/.jcode/scratch` is where 31.2 GB of the host's linked worktrees live. `/private/tmp`
holds ~3.6 GB of worktrees, `~/.cache/ap-wt/1156` holds 2.6 GB.

## `~/CodeProjects` = 229.7 GB

| GB | Subtree |
|---:|---|
| 117.74 | `Phenotype/` |
| 55.22 | `Exports/` |
| 38.84 | `careers/` |
| 12.59 | `Tracera/` |
| 1.72 | `docs/` |
| 1.03 | `batch2/` |
| 0.78 | `herdr-pr/` |
| 0.71 | `backups/` |
| 0.68 | `learning/` |

### Regenerable artifacts inside it: 73.4 GB (671 dirs)

| Category | Dirs | MB | Verdict |
|---|---:|---:|---|
| `target` (Rust) | 15 | 59,445 | SAFE — `cargo build` regenerates |
| `node_modules` | 34 | 10,274 | SAFE — lockfile install |
| `.venv` | 12 | 4,337 | SAFE |
| `__pycache__` | 500 | 724 | SAFE |
| `.mypy_cache` | 4 | 141 | SAFE |
| `build` | 14 | 119 | check first |
| `.pytest_cache` | 47 | 54 | SAFE |
| `.ruff_cache` | 28 | 33 | SAFE |
| `.turbo` | 8 | 23 | SAFE |
| `dist` | 8 | 19 | check first |
| `venv` | 1 | 2 | SAFE |

Biggest single wins: `careers/wt-accept-dec/target` 11.20 GB, `Phenotype/repos/pheno/target` 9.59 GB,
`careers/wt-jcode-win-abandon/target` 6.98 GB, `Phenotype/repos/OmniRoute/node_modules` 6.29 GB,
`careers/wt-jcode-1824-model-picker/target` 4.15 GB.

Most of the biggest `target/` dirs sit in **abandoned worktree dirs**, not live trunks.

### Worktrees — and a correction

327 `.git` entries found (**re-verified: exactly 327**).

**CORRECTION (full census, 2026-11-03 04:25):** the earlier worktree figures were over-counted.
A deduplicated census running `git worktree list --porcelain` on all 327 `.git` entries gives:

| Quantity | Worker reported | Census measured |
|---|---:|---:|
| `.git` entries | 327 | **327 (confirmed)** |
| Unique worktree paths | 383 | **317** (over-counted by 66 / 21%) |
| Main worktrees | 283 | **178** |
| Linked worktrees | 100 | **139** |
| Linked worktrees existing | 72 | **139 (all exist)** |
| Linked footprint | 39.4 GB | **35.45 GiB across 139 paths** |
| Stale registrations | 28 | **0** — `git worktree prune -n` reports nothing across 400 repos |

The 383 figure double-counted paths that are a main worktree for one repo and a linked worktree
for another. **31.2 GB of the linked set lives inside `.jcode/scratch`** and was already counted
under `.jcode`; only **32** of the 139 linked paths sit outside `CodeProjects` entirely
(`/private/tmp`, `~/.cache/ap-wt*`, `~/.codex/worktrees`).

**The "28 stale registrations" claim is refuted, not merely unreproducible** — a prune dry-run
across 400 repositories returned zero candidates.

**CORRECTION (verified against real git state, 11:10):** the large `careers/wt-*` and
`Tracera/.worktrees/*` directories are **not registered worktrees and are not in the 35.45 GiB
linked set at all**. They are orphaned copies whose `.git` files point at gitdirs that no longer
exist:

| Pool | GB | Registered | Needs |
|---|---:|---:|---|
| `careers/wt-*` | 37.18 | 0 (16 orphaned, 1 nested clone) | plain `rm -rf` |
| `Tracera/.worktrees/*` | 11.48 | 0 (5 orphaned, 2 no git) | plain `rm -rf` |
| `Phenotype/repos/.wtree/*` | 2.71 | 7 | `git worktree remove` |

So the total worktree-shaped footprint is ~48.7 GB of orphans **plus** the 39.4 GB of registered
ones, not 39.4 GB alone. An earlier instruction to remove these via `git worktree remove` would have
failed on 23 of 31 paths.

Also verified: `~/CodeProjects/careers` is not a git repository, so `git -C careers worktree list`
errors out. And there are two unrelated Tracera repos — `CodeProjects/Tracera` and
`Phenotype/repos/Tracera` — which own different sets.

### `~/Downloads` = 9.54 GB

`KiroCrew.dmg` 0.90, `Orca.app` 0.67, `cmux-macos.dmg` 0.15, `Zed-aarch64.dmg` 0.08 -> **1.80 GiB for
all four**, or **1.13 GiB** excluding Orca (1,158 MB decimal). A 2.04 GiB chat export dir, 1.67 GiB
project dir, 1.06 GiB media dir. Re-measured 2026-11-03 at 9,771 MiB with zero drift.

### `~/Library` = 71.8 GB

| GB | Subtree | Class |
|---:|---|---|
| 24.14 | `Application Support` | mostly FIXED — `com.splice.Splice` 9.91, Edge 3.30, Ableton 1.33 |
| 15.27 | `Caches` | **CLEANABLE** — codex 2.31, Edge 1.96, Spotify 1.77, sccache 1.74, CloudKit 1.71, colima 1.30 |
| 6.11 | `Developer` | CoreSimulator 5.30 — CLEANABLE if iOS sims unused |
| 5.52 | `Containers` | MIXED |
| 3.78 | `Messages` | FIXED (personal) |
| 2.50 | `Group Containers` | MIXED |
| 2.48 | `pnpm` | **CLEANABLE** store |
| 1.58 | `Python` | CLEANABLE |

## Classification roll-up

### FIXED — leave alone (~140 GB)
`Documents` 10.87, `Pictures` 4.01, `Applications` 5.79, `.config` 3.24, `.local` 10.39 (binaries),
`.kcode` 1.19, `.helioslite` 0.16, `.claude` plugins 1.14, credentials (`auth*`, `mcp.json`,
`devices.json`), Library non-cache 41, `Library/Messages` 3.78, CodeProjects source trees,
`.jcode/sessions` recent slice, `.jcode/builds`.

### CLEANABLE — Tier 0, zero-risk garbage (37.3 GB)
`.Trash/.kcode-builds` 37.31 GB. One item. Nothing else is in there worth 1 MB.

### CLEANABLE — Tier 1, disposable scratch + abandoned work (29.2 GB)
Two earlier figures were overstated: 107 GB added the full linked-worktree total on top of scratch,
and 83.4 GB still counted scratch as disposable. Scratch is auto-pruned and in live use, so it is
removed from this tier entirely, and `~/.airlock` is reclassified as live.

| GB | Item |
|---:|---|
| 11.53 | abandoned home dirs: `.pr948-work` 4.07, `.forge.pre-migrate.bak` 3.01, `.fleet-rebase` 2.49, `.preservation-work` 1.96 (`.airlock` removed — it is live) |
| 8.14 | linked git worktrees outside scratch (`/private/tmp` 3.6, `.cache/ap-wt*` 2.9, `.codex/worktrees` 1.1, `CodeProjects` 0.5) |
| 9.54 | `Downloads/` installers 1.16 + export/media dirs |
| **29.2** | **total, no double counting** |

### CLEANABLE — Tier 2, regenerable build output (73.4 GB)
`CodeProjects` `target` 59.4 + `node_modules` 10.3 + `.venv` 4.3 + caches 0.95. Rebuild/install cost
only, no data loss.

### CLEANABLE — Tier 3, caches / re-download (~62 GB measured)
`Library/Caches` 18.00 (re-measured 10:42), `.cache` 10.34, `.bun/install` 10.20, `.colima` 8.29,
`Library/Developer/CoreSimulator` 5.30, `.npm` 3.98, `.forge/cache` 3.63, `Library/pnpm` 2.48.
Excludes `.cargo/git` + `.cargo/registry` (10.38), which are listed under MOVABLE instead so the
two tiers do not both claim them.

### CLEANABLE — Tier 4, history (lose audit trail) (~9.5 GB)
`.jcode/sessions` 3.42, `.jcode/logs` 2.37, `.cursor/chats` 2.88, `.codex/sessions` 0.78.

### MOVABLE — relocate to desk box, delete nothing (~330 GB)
`CodeProjects` 229.7, `.rustup` 13.03, `go` 11.26, `.cargo` 10.96, `.bun` 10.01, `.jcode` 57.6,
`.codex/worktrees` 1.13, `.github-actions-runner` 1.90.
`rbuild` already rsyncs a repo to `desk` and builds there — the tooling exists.

## Bottom line

- 739 GiB used, 133 GiB free. Nothing is critically tight, but 85% on a 926 GiB volume leaves
  little headroom for large Rust builds or model weights.
- **37.3 GB is literal trash** (a single trashed `.kcode-builds`).
- **~107 GB is disposable scratch/abandoned work** with no rebuild cost.
- **~73 GB is regenerable build output**; **~58 GB is re-downloadable cache**.
- **`~/.jcode` is 57.6 GB and 88% of that is `scratch/`**, not harness state. The fork `~/.kcode`
  is 1.19 GB. If the goal is "make jcode smaller", the lever is scratch reaping, not the harness.
- Home root has 290 first-level entries including dozens of `.bak`/`.patch`/`.tt`/`.log` files —
  this is agent debris accumulating in `$HOME`, and no reaper is configured for it.
- No deletion has been performed. Everything above is measured, not inferred.
  Nothing was found at `~/scratch` or `~/.scratch` — those paths do not exist on this host.
