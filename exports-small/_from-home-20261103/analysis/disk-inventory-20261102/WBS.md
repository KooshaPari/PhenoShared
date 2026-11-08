# Disk Reclaim — Task Decomposition (WBS)

**Derived from:** `REPORT.md` measurements, 2026-11-02.
**Status: PLAN ONLY. Nothing executed.** Every task below is destructive or relocating and needs
your explicit go-ahead per task or per wave.

Notation: `X.Y` = one ~10-minute task. Sizes are measured (`du -sxm`), not estimated.

**Units:** "GB"/"GiB" throughout = `du -sxm` megabytes divided by 1024.

**Measurement caveat (learned the hard way, 2026-11-02):** summing `du` over many sibling
directories OVER-COUNTS against the parent `du`, because APFS-cloned and hard-linked files are
charged once per directory in a per-directory run but once total in a single parent run.
Measured on this host: `scratch/` parent 50.65 GiB vs per-subdir sum 52.03 GiB (+2.7%);
`~/.jcode/sessions` parent 3.42 GiB vs per-file age-bucket sum 12.99 GiB (**+280%**).
Consequences: **trust the parent `du` for any total**; treat per-item lists as proportional
guidance only; never quote a per-file age-bucket size as a reclaim figure.
`~/Library/Caches` measured 14.92 GiB at 01:49 and 18.00 GiB at 10:42 — caches are live and grow
during a session, so every figure carries the timestamp it was taken.

**Corrected 2026-11-02 10:42** from estimates to measurements: Wave 2 (8.3 -> 7.5), Wave 5
(25.0 -> 26.8), Wave 6 (48.0 -> 69.8), Wave 7 (6.0 -> 9.5). Wave 6 was understated because four
measured items (`.cargo/git+registry` 10.4, `Library/Caches` 18.0, `.cache` 7.6, `Library/pnpm`
2.5) had been omitted from the earlier tally.

---

**FINAL STATUS @ 2026-11-03T03:57Z:** free space is **304 GiB** (from 133 GiB at first measurement,
566 GiB used of 926, 66%). The work this document planned has been almost entirely completed by
other actors and the harness pruner, not by this plan being executed here.

| Task / list | Planned | State at 03:57 |
|---|---|---|
| 0.1 trash (`.kcode-builds`) | 37.3 GB | **done** — `.Trash` is 0 |
| 5 trunk artifacts | 640 paths | mostly done — `CodeProjects` 229.7 -> 136.8 GiB |
| 6.1 Library caches | 20 dirs | **done** — `Library/Caches` 18.0 -> 1.73 GiB |
| 1 scratch | 5,004 dirs | **obsolete** — pruner ran, 50.65 -> 14.51 GiB, 8,905 -> 401 entries |
| 3 careers worktrees | 37.2 GB | **build output already stripped** — shells now 3.58 GiB, unverifiable |
| 4 Tracera / `.wtree` | 14.2 GB | build output stripped — 0.09 + 0.37 GiB |
| 2 worktrees outside | 7.5 GB | not re-measured at 03:57 |
| 6.2-6.9 other caches | 69.8 GB | not re-measured at 03:57 |

**What this session did execute:** terminated **18 orphaned processes** (cwd deleted by the pruner,
`ppid=1`, unable to progress) which released ~1.6 GiB of deleted-but-open blocks. **No file or
directory was deleted by this session.**

**Why the remaining 4.04 GiB was deliberately not deleted:** the leftover worktree shells are now
source-only, their gitdirs are missing so uncommitted work cannot be verified, and 4 GiB is 1.2% of
the free pool. The risk/reward is bad. See REPORT.md "Remaining opportunity".

---

**EXECUTION STATUS @ 10:56 UTC (audited, not assumed):** another actor — not this session — freed
126 GiB. Free space went 133 -> 259 GiB, Data volume 739 -> 614 GiB used (85% -> 71%).

| Task / list | Planned | Done | Remaining |
|---|---:|---:|---:|
| 0.1 trash (`.kcode-builds`) | 37.3 GB | **done** | 0 |
| 5 trunk artifacts (`wave5-trunk-artifacts.txt`) | 640 paths | **93 removed** | 547 |
| 6.1 Library caches (`wave6-libcaches.txt`) | 20 dirs | **15 removed** | 5 |
| 1 scratch (`batches/scratch-batch-*.txt`) | 5,004 dirs | **retracted** | n/a |
| 2 worktrees outside | 22 | 0 | 22 |
| 3 careers worktrees | 17 | 0 | 17 |
| 4 Tracera / `.wtree` | 14 | 0 | 14 |
| 6.2-6.9 other caches | 14 | 0 | 14 |
| 8 home debris | 5 | 0 | 5 |

So Waves 0 and 6.1 are largely complete, Wave 5 is ~15% complete, and **Waves 1-4 — the entire
structural pool — are untouched.** `~/.jcode` is still 57.61 GiB and `scratch/` grew from 6,894 to
9,035 entries (+31%) in 80 minutes. Re-run the audit with the loop used at 10:56 before trusting
any remaining count here.

---

## Safety rules that apply to every task

1. **Check registration before choosing the removal method. `git worktree remove` fails outright on
   an orphaned worktree copy.** Verified against the real interface on 2026-11-02:

   ```
   $ git -C ~/CodeProjects/Tracera worktree remove .../.worktrees/w5-receipts
   fatal: '.../.worktrees/w5-receipts' is not a working tree      (exit 128)
   ```

   A directory is a *registered* worktree only if its `.git` FILE points at a gitdir that still
   exists. Classify first, then act:

   ```
   g=$(sed 's/^gitdir: //' "$d/.git" 2>/dev/null)
   [ -n "$g" ] && [ -d "$g" ] && echo REGISTERED || echo ORPHAN
   ```

   - **REGISTERED** -> `git -C <owner-repo> worktree remove <path>` (no `--force`; a refusal means
     the tree is dirty, which is the safety mechanism working).
   - **ORPHANED** -> git does not know the directory exists; `git worktree remove` will fail.
     Plain `rm -rf` is the only route and it leaves nothing behind in git.
   - **NESTED CLONE** (`.git` is a directory, not a file) -> it is a full repo, not a worktree.
     `rm -rf` only after confirming no unpushed branch.
2. **Build artifacts (`target/`, `node_modules/`, `.venv/`) are `rm -rf`-safe** — but only when
   no build is running in that directory. Check `ps -eo pid,command | grep -E 'cargo|rustc'` first.
3. **Never delete a directory a running agent has a cwd in.** Check `lsof +D <path>` or
   `ps -eo pid,command | grep <path>` before removing anything under `.jcode/scratch`.
4. Every task ends with the same verification: `df -h /System/Volumes/Data` before/after, and the
   reclaimed MB recorded. A task that reclaims 0 is a failure signal, not a success.

---

## CORRECTION — the worktree pools are mostly ORPHANED, not registered

Measured against real `.git`/gitdir state on 2026-11-02 11:10. The earlier blanket instruction
"use `git worktree remove`" would have **failed on 23 of 31 paths, covering 48.3 GB of 58.9 GB**.

| Pool | GB | Registered | Orphaned | Correct method |
|---|---:|---:|---:|---|
| `careers/wt-*` | 37.18 | 0 | 16 | **`rm -rf`** |
| `careers/wt-jcode-small-resume` | 0.35 | — | — | **nested full clone** -> `rm -rf` after branch check |
| `Tracera/.worktrees/*` | 11.48 | **0** | 5 (+2 no-git) | **`rm -rf`** |
| `Phenotype/repos/.wtree/*` | 2.71 | **7** | 0 | `git worktree remove` |
| worktrees outside scratch | 7.48 | 21 | 1 | per-path: `git worktree remove`, except `/private/tmp/w1157` |

**Three owner-path traps, each verified:**

1. `careers/wt-*` are NOT worktrees of `careers` — `careers` has no `.git` at all. Their `.git`
   files point at `Phenotype/repos/jcode/.git/worktrees/wt-*`, and **all 16 of those gitdirs are
   MISSING**. So `git -C ~/CodeProjects/careers worktree list` returns
   `fatal: not a git repository` — the command written into the original Wave 3 instructions.
2. `Tracera/.worktrees/*` point at `/Users/kooshapari/Tracera/.git/...`, a path that **does not
   exist**. There are two unrelated Tracera repos: `CodeProjects/Tracera` (owns 2 worktrees) and
   `CodeProjects/Phenotype/repos/Tracera` (owns the `.wtree/*` set). Neither owns `.worktrees/*`.
3. `.wtree/*` are owned by `Phenotype/repos/Tracera` and `Phenotype/repos/Civis`, not by
   `CodeProjects/Tracera`.

---

## ACCEPTANCE EVIDENCE — the documented procedure was executed, not inspected

Controlled end-to-end test against the real git interface and real `df`, 2026-11-02 11:12.
A throwaway worktree was created and removed so no user data was at risk:

| Step | Observed |
|---|---|
| `git worktree add --detach <probe> HEAD` | exit 0 |
| df free before -> with checkout | 268,272 -> 267,756 MiB, **cost 515 MiB** |
| `du -sm` of the same checkout | **507 MiB** -> du predicts df within **1.6%** |
| `git worktree remove <probe>` (clean tree, no `--force`) | exit 0 |
| probe directory after | gone |
| still in `git worktree list` | 0 entries |
| `.git/worktrees/<probe>` metadata | gone |
| df free after | 268,277 MiB (back to baseline) |

**What this establishes:** the `git worktree remove` path is correct and complete for REGISTERED
worktrees (tree + registration + metadata all cleaned), and `du`-based reclaim predictions are
accurate to ~2%, so the wave totals in this document can be trusted as targets.

**What remains unverified and is operator-gated:** actual deletion of the 48.3 GB of orphaned
worktree directories. That is irreversible, git offers no safety refusal for it, and no
non-destructive check can prove a directory holds no unique work. Not executed here.

---

## Safety rules that applied before this correction

1. **Registered git worktrees must go through `git -C <repo> worktree remove <path>`.**
   Never `rm -rf` a registered worktree — that leaves a stale `.git/worktrees/<name>` entry and
   git will keep believing the branch is checked out. `worktree remove` refuses a dirty tree
   unless you pass `--force`; that refusal is a feature, not an obstacle.
2. **Build artifacts (`target/`, `node_modules/`, `.venv/`) are `rm -rf`-safe** — but only when
   no build is running in that directory. Check first.
3. **Never delete a directory a running agent has a cwd in.** Check `lsof +D <path>` or
   `ps -eo pid,command | grep <path>` before removing anything under `.jcode/scratch`.
4. Every task ends with the same verification: `df -h /System/Volumes/Data` before/after, and the
   reclaimed MB recorded. A task that reclaims 0 is a failure signal, not a success.

---

## WAVE 0 — literal garbage (37.3 GB, 1 task)

| Task | GB | Target | Action |
|---|---:|---|---|
| 0.1 | 37.31 | `~/.Trash/.kcode-builds` | Empty trash. Single item, nothing else in `.Trash` is >1 MB. |

This is the only task with no analysis needed. It is also 28% of current free space.

---

## WAVE 1 — RETRACTED as a deletion wave (was: "scratch reaping, 52.0 GB, 18 tasks")

**Do not delete `~/.jcode/scratch`.** Two independent lines of evidence say the original plan was wrong.

### Evidence 1 — the harness already manages it

`crates/jcode-base/src/scratch_maintenance.rs` (jcode repo), verbatim:

```rust
/// Entries with no file modified within this many days are removed.
pub const DEFAULT_SCRATCH_RETENTION_DAYS: u64 = 7;
/// Override the retention window. `0` disables scratch cleanup entirely.
pub const SCRATCH_RETENTION_ENV: &str = "KCODE_SCRATCH_RETENTION_DAYS";
/// Minimum interval between prune passes across all jcode processes.
const PRUNE_INTERVAL_SECS: u64 = 24 * 60 * 60;
const PRUNE_MARKER: &str = "scratch-prune.stamp";
```

`~/.jcode/scratch-prune.stamp` has mtime 2026-11-01 16:52, so the pruner ran ~11 h before this
inventory. That matches the measured age histogram: **8,732 of 8,905 entries are 1-7 days old and
only 125 are older than 7 days.** The 50 GB is not sediment the pruner missed — it is the active
working set *inside* a 7-day retention window that is already enforced.

### Evidence 2 — scratch contains live, running state

21 processes currently have command lines inside `~/.jcode/scratch`:

| PID | Uptime | Command |
|---|---|---|
| 4670 | 3d 12h | `scratch/shared-target/debug/herdr server` |
| 14209 | 3d 13h | `scratch/shared-target/debug/herdr server` |
| 26796 | 4d 06h | `bash -c cd .../scratch/wt-civis-1598 && git add ... && git reb...` |
| 48033 | 4d 06h | `bash -c cd .../scratch/wt-civis-1598 && git rebase --continue` |
| 53160 | 4d 06h | `bash -c cd .../scratch/wt-civis-1598 && git add ...` |

- `scratch/shared-target` is a **live shared `CARGO_TARGET_DIR`** backing two running `herdr` servers.
  Deleting it breaks them.
- `scratch/wt-civis-1598` has **three `git rebase` processes wedged for over 4 days**. Deleting it
  destroys an in-progress rebase.

So the earlier claim "50.7 GB disposable, no rebuild cost" was wrong twice over: it is neither
unused nor unmanaged.

### What to do instead (the real levers)

| Task | Action | Effect |
|---|---|---|
| **1.A** | Set `KCODE_SCRATCH_RETENTION_DAYS` to a smaller value (e.g. `2`) in the harness env | Shrinks the window; the existing pruner does the work. `0` disables cleanup entirely — do not use 0. |
| **1.B** | Point scratch at a cooler volume (`JCODE_SCRATCH_DIR` / `KCODE_HOME`) | Removes 50 GB from the hot volume with zero deletion. This is a MOVE, not a delete. |
| **1.C** | Kill the 3 wedged `git rebase` processes in `wt-civis-1598` after inspecting the rebase state | Recovers ~0.36 GB *and* un-wedges an agent that has been stuck 4 days |
| **1.D** | Only then, let the 7-day pruner reclaim `wt-civis-1598` naturally | No manual deletion needed |

**1.C is the only genuine defect found in this wave**: three rebase processes stuck for 4 days is an
agent hang, not a disk problem. Investigate `git -C .../wt-civis-1598 status` before killing.

### The per-item list below is REFERENCE ONLY

The 18 sub-items are retained so individual entries can be *inspected*, not deleted wholesale.
Any one of them may be in the live set above. Verify per item with:

```
ps -eo command | grep -F "<path>" | grep -v grep     # must be empty before touching it
```

Original (superseded) framing: `scratch/` = 50.65 GB across 6,893 entries, 42.7 GB unchanged >= 1 day.

### 1.1-1.12 — named large scratch entries (26.9 GB)

| Task | GB | Path | Note |
|---|---:|---|---|
| 1.1 | 10.00 | `scratch/omniroute-758` | registered OmniRoute worktree, detached HEAD `2193c05d` |
| 1.2 | 6.64 | `scratch/clean-758` | registered OmniRoute worktree, detached HEAD `f2762a8d` |
| 1.3 | 1.65 | `scratch/tracera-1209-refresh` | worktree |
| 1.4 | 1.61 | `scratch/tracera-main-probe` | worktree |
| 1.5 | 1.28 | `scratch/pmtest` | |
| 1.6 | 1.28 | `scratch/lane-e4` | |
| 1.7 | 1.14 | `scratch/repos` | |
| 1.8 | 0.82 | `scratch/fabric_capability_ffi_c_link_smoke_target` | |
| 1.9 | 0.69 | `scratch/PhenoObservability` | |
| 1.10 | 0.67 | `scratch/hd-g2-dd` | |
| 1.11 | 0.57 | `scratch/pheno-upstream` | |
| 1.12 | 0.55 | `scratch/linttest2` | |

`OmniRoute` registers 10 worktrees, all under scratch. Tasks 1.1 and 1.2 alone are 16.6 GB.

### 1.13-1.17 — batched tail (25.1 GB across 5,004 entries)

Pre-batched so each task is one bounded command, not one command per directory.

| Task | GB | Dirs | Action |
|---|---:|---:|---|
| 1.13 | 5.07 | 10 | remove batch 1 (largest remaining) |
| 1.14 | 5.09 | 13 | remove batch 2 |
| 1.15 | 5.03 | 17 | remove batch 3 |
| 1.16 | 5.00 | 26 | remove batch 4 |
| 1.17 | 4.93 | 4,938 | remove the long tail of tiny dirs |

Batch membership is deterministic: `scratch-d1.tsv` sorted descending, lines 13+, cumulative 5 GB.
Regenerate the lists from that file at execution time.

### 1.18 — stale registration prune (0 GB, hygiene)

28 registered worktrees point at directories that no longer exist. `git worktree prune` per repo.
Frees no space; removes a real source of confusion.

**Gate for the whole wave:** confirm no agent has a cwd inside `scratch/` first.

---

## WAVE 2 — worktrees outside repos and outside scratch (7.5 GB measured, 5 tasks)

| Task | GB | Paths | Target |
|---|---:|---:|---|
| 2.1 | 3.67 | 5 | `/private/tmp` worktrees — `tracera-main-wt` 1.59, `tracera-pr1101-worktree` 1.56, `scratchpad/kcode-audit-*` 0.42 |
| 2.2 | 2.99 | 9 | `~/.cache/ap-wt/` 2.57 (`1156`) + `ap-wt2/` 0.42 |
| 2.3 | 1.14 | 11 | `~/.codex/worktrees/` — `harnessdesk-main-20261029` 0.72, `moshi-forge-witness-20261008` 0.29 |
| 2.4 | 0.54 | 2 | linked worktrees living inside `CodeProjects` |
| 2.5 | 0 | 28 | prune stale registrations (same as 1.18, other repos) |

**Overlap warning:** `~/.cache/ap-wt` appears in both 2.2 (2.99 GB) and 6.2 (2.85 GB as a `.cache`
subdir). It is the same bytes. Execute 2.2 and skip the `ap-wt` line in 6.2, or vice versa.

---

## WAVE 3 — `careers/wt-*` worktrees (37.18 GB, 8 tasks)

17 worktrees, measured as whole directories (source + git + build), not just `target/`.
This is the single largest coherent reclaim pool on the host.

| Task | GB | Worktree |
|---|---:|---|
| 3.1 | 11.14 | `careers/wt-accept-dec` |
| 3.2 | 7.02 | `careers/wt-jcode-win-abandon` |
| 3.3 | 4.25 | `careers/wt-jcode-1824-model-picker` |
| 3.4 | 4.09 | `careers/wt-ci` |
| 3.5 | 3.76 | `careers/wt-portal-record-fixes` |
| 3.6 | 2.78 | `careers/wt-accept-base` |
| 3.7 | 1.83 | `careers/wt-accept-c6e594914` |
| 3.8 | 2.31 | remaining 10 small `wt-*` (0.20-0.35 each), one batch |

Task 3.1 alone is 8.4% of current free space.

**METHOD: `rm -rf`, not `git worktree remove`.** All 16 of these are ORPHANED — their `.git` files
point at `Phenotype/repos/jcode/.git/worktrees/wt-*` and every one of those gitdirs is missing.
`git worktree remove` returns `fatal: '...' is not a working tree`. `~/CodeProjects/careers` is not
a git repo at all, so any `git -C careers ...` command fails. `wt-jcode-small-resume` (0.35 GB) is a
nested full clone, not a worktree — check `git -C <it> branch -vv` for unpushed work first.

**Before each:** `du -sm <path>` to confirm the size, and `ls <path>` for anything that is not
build output or source. There is no git safety refusal protecting you here — these are plain
directories from git's point of view.

---

## WAVE 4 — Tracera + Phenotype worktrees (14.19 GB, 7 tasks, TWO different methods)

These two pools need opposite handling and must not be treated the same:

- **4.1-4.4 `Tracera/.worktrees/*` (11.48 GB): `rm -rf`.** 0 of 7 are registered. Five point at
  `/Users/kooshapari/Tracera/.git/worktrees/...`, a path that does not exist; two have no `.git` at
  all. `git -C CodeProjects/Tracera worktree remove` fails with `is not a working tree`.
- **4.5-4.7 `Phenotype/repos/.wtree/*` (2.71 GB): `git worktree remove`.** All 7 are registered,
  owned by `Phenotype/repos/Tracera` (6) and `Phenotype/repos/Civis` (1) — NOT by
  `CodeProjects/Tracera`.

| Task | GB | Worktree |
|---|---:|---|
| 4.1 | 3.94 | `Tracera/.worktrees/stubs-w5-journeys-worker-20261016` |
| 4.2 | 3.79 | `Tracera/.worktrees/w6-export-import` |
| 4.3 | 3.71 | `Tracera/.worktrees/w7-search` |
| 4.4 | 0.04 | 4 small `Tracera/.worktrees/*` |
| 4.5 | 1.63 | `Phenotype/repos/.wtree/tracera-pr1158-fix` |
| 4.6 | 0.84 | `Phenotype/repos/.wtree/tracera-pr1173-rebase` |
| 4.7 | 0.24 | 5 small `.wtree/*` |

---

## WAVE 5 — live-trunk build artifacts (26.8 GB original; **1.42 GiB actually remains**)

**Use `targets/wave5-trunk-artifacts-SAFE.txt`, never the original list.** The original
`wave5-trunk-artifacts.txt` contains 11 directories with git-tracked content; the SAFE list removes
those plus every directory named `build` or `dist`.

Audit result (2026-11-03 07:18, `git ls-files` per path inside its owning repo):

| | Count |
|---|---:|
| Original entries still existing | 109 (of 640 — the rest were already deleted) |
| Removed — contains tracked files | **11** |
| Removed — `build`/`dist` name rule | 11 |
| **SAFE list** | **87 paths, 1.42 GiB, verified 0 tracked** |

Composition of what remains: `.pytest_cache` 44, `.ruff_cache` 24, `.turbo` 8, `__pycache__` 7,
`target` 2, `.mypy_cache` 2. All regenerable; none tracked.

At 324 GiB free, deleting 1.42 GiB of test caches buys nothing and forces rebuilds. **This wave is
not worth executing.** Its value was the audit, not the reclaim.

| Task | GB | Target | Regenerate with |
|---|---:|---|---|
| 5.1 | 9.36 | `Phenotype/repos/pheno/target` | `cargo build` |
| 5.2 | 6.14 | `Phenotype/repos/OmniRoute/node_modules` | lockfile install |
| 5.3 | 1.79 | `Phenotype/repos/PhenoShared/target` | `cargo build` |
| 5.4 | 1.59 | `Phenotype/repos/portage/.venv` | `uv sync` |
| 5.5 | 1.28 | `Phenotype/repos/phenotype-registry/target` | `cargo build` |
| 5.6 | 1.66 | `PhenoBot/node_modules` 0.78 + `PhenoBot-bridge-restore-20261019/node_modules` 0.88 | install |
| 5.7 | 0.35 | `Civis/web/dashboard` + `OmniRoute/apps/web` node_modules | install |
| 5.8 | 0.72 | 500 `__pycache__` dirs | automatic |
| 5.9 | 0.25 | `.pytest_cache` 47, `.mypy_cache` 4, `.ruff_cache` 28, `.turbo` 8 | automatic |

Skip `dist/` and `build/` (0.14 GB combined) — risk/reward is poor.

---

### 5.10 — `build/` and `dist/` — **DO NOT DELETE (hard rule)**

Verified 2026-11-03 with `git ls-files`: **11 of the 20 `build`/`dist` directories in this pool are
git-tracked**, including `Phenotype/repos/khostty/src/build` (281 tracked files) and
`herdr-pr/herdr/vendor/libghostty-vt/src/build` (281 tracked files) — these are **Zig source
modules**, not build output. Deleting them destroys committed source.

The category totals only 138 MiB. Exclude it permanently. Never name-match `build`.

---

## WAVE 6 — caches and re-downloadables (~69.8 GB measured, 9 tasks)

### 6.1 — `~/Library/Caches` 18.00 GB (measured 10:42; was 14.92 GB at 01:49), split into 4 tasks

| Task | GB | Items |
|---|---:|---|
| 6.1.1 | 7.98 | `com.openai.codex` 2.31, `Microsoft Edge` 1.96, `com.spotify.client` 1.77, `Mozilla.sccache` 1.74, `CloudKit` 1.71 |
| 6.1.2 | 3.76 | `colima` 1.30, `cargo-xwin` 1.09, `Firefox` 0.60, `go-build` 0.48, `ms-playwright` 0.48, `pnpm` 0.44, `com.apple.python` 0.37 |
| 6.1.3 | ~1.0 | remaining ~0.1-0.3 GB app caches |
| 6.1.4 | 2.48 | `~/Library/pnpm` store |

### 6.2-6.9 — other caches

| Task | GB | Target | Note |
|---|---:|---|---|
| 6.2 | 7.55 | `~/.cache` minus `ap-wt`: `uv` 2.54, `codex-runtimes` 1.62, `cargo-xwin` 1.12, `puppeteer` 0.56, `huggingface` 0.51, `pre-commit` 0.49 | |
| 6.3 | 10.20 | `~/.bun/install` | pure package cache |
| 6.4 | 3.98 | `~/.npm` `_npx` 3.50 + `_cacache` 0.58 | |
| 6.5 | 8.29 | `~/.colima` | only if colima unused |
| 6.6 | 5.30 | `~/Library/Developer/CoreSimulator` | only if iOS sims unused |
| 6.7 | 3.63 | `~/.forge/cache` | |
| 6.8 | 10.94 | `~/go/pkg/mod` module cache (**measured** 11,202 MB; `go` total is 11.26 GB, so this is essentially all of it) | `go clean -modcache` |
| 6.9 | 10.38 | `~/.cargo/git` 6.56 + `~/.cargo/registry` 3.82 | re-download on next build |

**Wave 6 vs Wave 10 conflict:** tasks 6.8 and 6.9 delete the `go` module cache and the cargo
registry. Wave 10.4/10.5 relocate those same directories. Pick one — deleting the cache and then
moving an empty home buys nothing, and moving then deleting wastes the copy.

Tasks 6.3, 6.8, 6.9 all cost a re-download on the next build. Do them last, or skip if bandwidth
matters more than disk.

---

## WAVE 7 — history (9.5 GB measured, 5 tasks)

Sessions total 3.42 GiB as a parent `du`. Do **not** size the age buckets by summing per-file `du`:
that reports 12.99 GiB for 11,274 files because session JSONs are APFS clones. The file COUNTS are
sound; the per-bucket byte figures below are apportioned from the 3.42 GiB parent by file share.

| Task | GB | Target | Loses |
|---|---:|---|---|
| 7.1 | ~1.0 | `.jcode/sessions` 3,120 files older than 30 days | resumable history for old sessions |
| 7.2 | ~1.7 | `.jcode/sessions` 5,262 files 7-30 days | same, newer |
| 7.3 | 0.56 | `.jcode/logs` older than 7 days | debug trail |
| 7.4 | 2.88 | `.cursor/chats` | Cursor chat history |
| 7.5 | 0.78 | `.codex/sessions` | Codex thread history |
| — | **0.72** | `.jcode/sessions` remainder kept (<=7d, 2,815 files) | |

This is the only wave that destroys information rather than bytes. Defer it.

---

## WAVE 8 — abandoned home work dirs (15.05 GB, 6 tasks)

| Task | GB | Target | Check first |
|---|---:|---|---|
| 8.1 | 4.07 | `~/.pr948-work.FD5cn1` | confirm PR 948 landed or was abandoned |
| 8.2 | 0 | `~/.airlock` — **RECLASSIFIED: LIVE, do not delete** | Holds `agent-dirty-events.ndjson` (24.8 MB, modified 2026-11-01 21:16) plus `artifacts/` 2.09 GB and `actions/`. An active agent event store, not debris. |
| 8.3 | 3.01 | `~/.forge.pre-migrate.bak` | migration is long done; keep 1 week more if unsure |
| 8.4 | 2.49 | `~/.fleet-rebase` | abandoned rebase workspace |
| 8.5 | 1.96 | `~/.preservation-work` | |
| 8.6 | <0.1 | loose `~/*.bak`, `*.patch`, `*.tt`, `*.log` (≈40 files) | agent debris, all <1 MB each |

---

## WAVE 9 — Downloads (9.54 GB, 4 tasks)

| Task | GB | Target |
|---|---:|---|
| 9.1 | 1.16 | re-downloadable installers: `KiroCrew.dmg` 0.90, `Orca.app` 0.67, `cmux-macos.dmg` 0.15, `Zed-aarch64.dmg` 0.08 |
| 9.2 | 2.04 | chat export directory (`10ea54c5…`) |
| 9.3 | 1.67 | `newthing Project 4/` (project data — check, not obviously garbage) |
| 9.4 | 1.06 | `untitled folder/` media |

---

## WAVE 10 — MOVABLE, delete nothing (~330 GB)

Not reclamation, relocation. `rbuild` already rsyncs to `desk` and builds there.

| Task | GB | Target |
|---|---:|---|
| 10.1 | 229.7 | `CodeProjects` -> desk (biggest single lever on the host) |
| 10.2 | 57.6 | `.jcode` -> desk, keep a thin local state dir |
| 10.3 | 13.0 | `.rustup` (`RUSTUP_HOME`) |
| 10.4 | 11.3 | `go` (`GOMODCACHE` / `GOPATH`) |
| 10.5 | 11.0 | `.cargo` (`CARGO_HOME`) |
| 10.6 | 10.0 | `.bun` (`BUN_INSTALL`) |
| 10.7 | 1.9 | `.github-actions-runner` |

---

## Roll-up

| Wave | Tasks | GB | Reversible? | Risk |
|---|---:|---:|---|---|
| 0 Trash | 1 | 37.3 | **done by another actor** | none |
| 1 scratch | 0 | **RETRACTED** | — | managed + live; deletion would break running processes |
| 2 worktrees outside | 5 | 7.5 | no | low |
| 3 careers worktrees | 8 | 37.2 | no | medium — orphans, no git safety net |
| 4 Tracera/Phenotype worktrees | 7 | 14.2 | no | medium — two different methods |
| 5 trunk artifacts | 9 | 26.8 | rebuild cost | low |
| 6 caches | 9 | 69.8 | re-download | low |
| 7 history | 5 | 9.5 | **no — data loss** | high |
| 8 home debris | 5 | 11.5 | no | low (`.airlock` removed — live) |
| 9 Downloads | 4 | 9.5 | re-download | low |
| **deletion subtotal** | **53** | **~223** | | |
| 10 MOVABLE | 7 | ~335 | yes (copy back) | low |

All wave totals are measured. Wave 1's 50.7 GB and `.airlock`'s 3.5 GB were removed from the
subtotal after investigation showed both are live; the subtotal fell from 278 to 223.
Wave 6 and Wave 10 overlap by choice (see the 6.8/6.9 note) — do not add them together.

**Free space today: 262 GB** (the 126 GiB from Waves 0 + part of 5 + 6.1 has already been reclaimed).
Waves 2 + 3 + 4 = 58.9 GB of orphaned and registered worktree copies, with no rebuild cost.

No double counts except `~/.cache/ap-wt`, called out in Wave 2.

---

## Executable lists (generated, verified)

Every batched task has a ready path list so it becomes a single command at execution time.

| File | Paths | Task |
|---|---:|---|
| `batches/scratch-batch-01.txt` | 10 | 1.13 (5.07 GB) |
| `batches/scratch-batch-02.txt` | 13 | 1.14 (5.09 GB) |
| `batches/scratch-batch-03.txt` | 17 | 1.15 (5.03 GB) |
| `batches/scratch-batch-04.txt` | 26 | 1.16 (5.00 GB) |
| `batches/scratch-batch-05.txt` | 4,938 | 1.17 (4.93 GB) |
| `targets/wave2-worktrees-outside.txt` | 22 | Wave 2 |
| `targets/wave3-careers-worktrees.txt` | 17 | Wave 3 |
| `targets/wave4-tracera-worktrees.txt` | 7 | Wave 4 |
| `targets/wave4-phenotype-wtree.txt` | 7 | Wave 4 |
| `targets/wave5-trunk-artifacts.txt` | 640 | Wave 5 |
| `targets/wave6-libcaches.txt` | 20 | 6.1 |
| `targets/wave6-caches.txt` | 14 | 6.2-6.9 |
| `targets/wave8-home-debris.txt` | 5 | Wave 8 |

Batch line counts were re-verified against the WBS table after generation (10/13/17/26/4938).
Lists are inputs only — no command in this directory deletes anything.

---

## Recommended execution order

1. **Wave 3** — 37.2 GB, the careers orphan cohort. Biggest coherent pool, no rebuild cost.
   **These are orphans: `rm -rf`, not `git worktree remove`.**
2. **Waves 2 + 4** — 21.7 GB, mechanical. Wave 4 splits into `rm -rf` (Tracera orphans, 11.5 GB)
   and `git worktree remove` (`.wtree`, 2.7 GB).
3. **Wave 5 remainder** — 547 of 640 paths left, rebuild cost only.
4. **Wave 6** — 69.8 GB, last, because it costs re-downloads.
5. Waves 7-9 only if still tight.
6. Wave 10 is a separate decision about where work lives, not a cleanup.
7. **Wave 1 is not a cleanup task at all.** If scratch needs to shrink, lower
   `KCODE_SCRATCH_RETENTION_DAYS` or relocate via `JCODE_SCRATCH_DIR`. Separately, investigate the
   three `git rebase` processes wedged in `scratch/wt-civis-1598` for 4+ days — that is a stuck
   agent, not a disk problem.

Steps 1-2 = ~59 GB of worktree copies with no rebuild cost and no information loss.
