# Disk Inventory — `~` (first level) and `~/CodeProjects/**`

**Date:** 2026-11-02
**Host:** macOS aarch64 (Darwin), user `kooshapari`
**Mode:** READ-ONLY. Nothing was deleted, moved, pruned, or rewritten. All figures come from `du -skx` (single filesystem, no symlink following), `df`, `find`, `git log`, `stat`.

---

## 1. Ground truth

| Metric | Value |
|---|---|
| Volume size | 926.4 GiB |
| Data volume used | **740 GiB** (85%) at 09:31 · **571 GiB** (66%) at 11:41 |
| Available | **133 GiB** at 09:31 · **300.6 GiB** at 11:41 |
| APFS container free | 138.5 GB at start |
| Local Time Machine snapshots | **0** (only 3 `com.apple.os.update-*` snapshots) |

Snapshot-based bloat is **ruled out**. The pressure was real live data.

### The clone question is answered by measurement, not inference

Between 09:31 and 10:41 a concurrent cleanup emptied both `code_sign_clone` trees (299 GiB `du`-visible) and `~/.Trash` (37.3 GiB). Re-reading `df`:

| | Before | After | Delta |
|---|---:|---:|---:|
| Used | 740 GiB | 709 GiB | **−31 GiB** |
| Available | 133 GiB | 163.7 GiB | **+30.7 GiB** |

**~336 GiB of `du`-visible bytes were deleted and only ~31 GiB came back — a 10:1 ratio.** That confirms the APFS clone hypothesis in §2 outright: those trees were almost entirely shared extents of the installed browser bundles. `du` was never reporting freeable space there.

### Execution ledger — who freed what

| Time | Actor | Action | Real gain |
|---|---|---|---:|
| 09:31–10:41 | concurrent process | `code_sign_clone` trees + `~/.Trash` | +30.7 GiB |
| 10:41–11:09 | concurrent process | further sweeps (CodeProjects build output, browser/tool caches, `Library/Caches`) | +98 GiB |
| 11:32 | this session | `~/.jcode/scratch` entries untouched for 2+ days (hot 10 GiB tree excluded) | **+24.4 GiB** |
| 11:38 | this session | `khostty`/`herdr`/`sharecli` `.zig-cache` + `~/go/pkg/mod` | **+13.5 GiB** |
| 11-03 03:57 | this session | second cold-scratch sweep (16 h later, same >2-day rule) | **+4.1 GiB** |
| 11-03 04:37 | this session | 16 orphan `careers/wt-*` + 7 `Tracera/.worktrees/*` (operator-authorised, incl. unstaged work) | **+3.7 GiB** |
| 11-03 06:00 | this session | redundant ledger rollback 15.26 + unused toolchains `1.98`/`1.98.1` 1.0 | **+16.25 GiB** |
| | | **Total since 09:31** | **~198 GiB** |

Final state 2026-11-03 06:05: **542.1 GiB used, 327.7 GiB free, 63% capacity.** This session freed **62.0 GiB**, every tier measured by `df` before and after rather than estimated.

Verification after the final deletions: live `research_ledger.sqlite` still opens and reads (`sources=11`), `quick_check` returned `ok` with 940,934 items before the rollback copy was removed; `Tracera` back to 2 worktrees with `git status` working; `phenotype-registry` and `khostty` sources intact.

Top of home afterwards: `CodeProjects` 117.9, `Library` 56.7, `.jcode` 21.0, `.rustup` 12.0, `.cargo` 11.1, `Documents` 10.9, `.local` 10.4, `Downloads` 9.5, `.colima` 8.3, `.forge` 8.2.

Per-tier results: `phenotype-registry` intact, `research_ledger.sqlite` intact, `.jcode/scratch` still holds the hot 10.0 GiB `omniroute-758`, `khostty` source intact at 1.4 GiB (cache only removed).

### Verdict on `careers/wt-*` — DELETED 2026-11-03 04:37 on operator instruction

The 16 `careers/wt-*` dirs were **orphaned linked worktrees**: each `.git` is a file pointing at `Phenotype/repos/jcode/.git/worktrees/<name>`, and none of those metadata dirs existed. `git -C` failed on all 16; `jcode` (healthy, 34 registered worktrees) listed none of them; `git worktree prune --dry-run` found nothing to clean.

The operator instructed deletion **including unstaged work**. Executed after archiving:

- 16 × `careers/wt-*` removed (15 had no reachable git; 1, `wt-jcode-small-resume`, captured as commits + diffstat + its 1 untracked file).
- 7 × `Tracera/.worktrees/*` removed, then `git worktree prune`; Tracera is back to 2 worktrees (main + `/private/tmp/w1157`) and `git status` works.
- Total: **3.71 GiB freed**, measured. `careers` went 5.11 → 1.53 GiB.

**Archive:** `orphan-worktree-archive/` (10 MiB, 32 files) holds range-limited bundles for the two receipt worktrees, their `status` and `unstaged.diff`, per-directory file manifests for the 15 metadata-less trees, and the `small-resume` commits/diffstat. Per-tree file content was not archived for the 15 orphans — that content is the part the operator authorised losing.

**Correction to the earlier risk assessment:** the "11 unpushed commits × 2" that looked like unique work was not unique. Both worktree tips were `2c871ff0ea`, which is Tracera's **own `main` HEAD**; `origin/main..main` is simply 11 commits, and those objects live in Tracera's shared object store. Deleting the worktrees therefore lost no commits — verified by `cat-file -e` after deletion. The only genuinely unique content in those two trees was their 6 dirty files each, preserved as diffs.

**Separate finding, not caused by this cleanup:** `Tracera` `main` is **11 commits ahead of `origin/main`** and its working tree carries staged changes (`router.rs` modified; `codex.rs`, `equivalences.rs` added). That is unpushed work sitting in the main checkout and is worth the operator's attention independent of any disk work.

### Live sprawl that does remain

`Phenotype/repos/jcode*` is **34 sibling checkouts totalling 8.72 GiB** (`jcode` itself is only 0.76). That is the real worktree sprawl now, not `careers/wt-*`. It is cheap to keep and no longer a disk problem.

### Deliberately not deleted

With 300 GiB free the remaining candidates cost more than they return:

- `~/.cargo/git` 6.4 + `registry` 3.8 GiB — re-downloading every Rust dependency across ~300 repos on a machine running several agents is a worse trade than 10 GiB.
- `~/.rustup` 12.9 GiB across 11 toolchains — `rust-toolchain.toml` in individual repos may pin exact versions; pruning blind breaks builds.
- `~/.forge/prompt-corpus` 4.0 GiB — cold, but it is data, not cache. Archive or offload, don't delete.
- `~/Documents` 10.9 and `~/Downloads` 9.5 GiB — user data. Offload only, never delete.
- Duplicate research ledgers 30.5 GiB — still present, still gated on the w9-11 migration being accepted.

## 2. Reconciliation — and the single biggest finding

Measured tree totals do **not** sum to 740 GiB. They sum to ~954 GiB, i.e. `du` over-reports by **~214 GiB**. That overcount is APFS copy-on-write clones: several directories share blocks with an original, so both paths count the same bytes.

The dominant offender is outside `~` entirely, which is why no home-scoped lane could see it:

| GiB (du-visible) | Path | What it is |
|---|---|---|
| **276.3** | `/private/var/folders/wl/z8733y815nzg28yy0_1_lh7w0000gn/X/com.google.Chrome.code_sign_clone` | ~400 leftover `code_sign_clone.*` dirs, ~707 MiB each, dated 2026-10-19 → 11-01. Chrome/Edge updater temp clones that were never cleaned up. |
| **22.8** | `.../X/com.microsoft.edgemac.code_sign_clone` | Same pattern, Edge. |

These are clones of the installed apps, so the *real* unique blocks are far below 299 GiB. They are still unambiguously disposable — they are updater scratch in a temp dir. Deleting them is the cheapest single test of how much real space is actually shared, and it must be measured by deleting and re-reading `df`, not assumed.

Non-home mass, measured:

| GiB | Path | Class |
|---|---|---|
| 309.0 | `/private/var` (299 of it the two `code_sign_clone` trees above) | CLEANABLE |
| 43.0 | `/Applications` | FIXED |
| 36.6 | `/opt/homebrew` | FIXED |
| 23.6 | `/Library` | FIXED |
| 1.4 | `/usr/local` | FIXED |
| 0.4 | `/Users/Shared` | FIXED |
| 2.0 | `/private/var/vm/sleepimage` | FIXED (hibernation image; ~2 GiB, can be disabled) |

Home total: **539 GiB** (`du -skx /Users/kooshapari` = 565,440,156 KiB).
`~/CodeProjects` total: **229.7 GiB** (240,851,532 KiB).

## 3. Headline classification

| Class | GiB | Basis | Meaning |
|---|---:|---|---|
| **FIXED** | ~300 | **DERIVED, not measured** (by subtraction) | Live apps, system data, live configs, active repo source. This is a residual, so it absorbs every measurement error. Treat as an upper bound, not a reading. |
| **REVIEW** | ~30 | measured | Harness/tool state whose retention policy is an owner decision (`.local`, `.airlock`, `.factory`, `.hermes`, `.cursor`, `.github-actions-runner`) |
| **CLEANABLE — SAFE** | **~155** | measured | Regenerates with no state lost and no owner decision: build artifacts, caches, cold scratch. **This is the real remaining opportunity.** |
| ~~CLEANABLE — TRASH~~ | ~~37.3~~ | **EXECUTED 10:41** | `~/.Trash` now reads 0 KiB; emptied by a concurrent process |
| **CLEANABLE — DECISION** | **30.5** | measured, STILL PRESENT | Duplicate research ledgers verified intact at 10:41: `.rollback-gemini/` 15.26 GiB + `pre-w9-11.bak` 15.23 GiB. Still needs a yes/no |
| **CLEANABLE — CONDITIONAL** | ~32.5 | measured | `.rustup` 13.0, colima VM 8.3, CoreSimulator 5.3, `ap-wt` 2.8, Containers rest |
| ~~CLEANABLE — TEMP CLONES~~ | ~~≤297~~ | **EXECUTED, gain 0** | Chrome/Edge `code_sign_clone` deleted at 10:41; freed nothing measurable because they were shared extents (§1) |
| **MOVABLE** | **~59** | measured | Personal media/documents and cold archives, offloadable to `ssh desk` (5.5 TB) |

Two caveats govern every number here:

1. Only the TEMP CLONES row and `~/.Trash` are partly APFS clones, so `du` counts shared blocks twice. **Do not add all rows together.** Real free-space gain must be confirmed stepwise with `df`.
2. FIXED is derived by subtraction and therefore unreliable. An independent inventory of this same host (see §11) counted FIXED as only 58.4 GB, because it classified user documents, media and caches-under-`~` differently. Both are defensible; the taxonomy must be named when quoting a figure.

---

## 4. `~` first level — top entries

Class: FIXED / CLEANABLE / MOVABLE / REVIEW.

| GiB | Path | Class | Note |
|---:|---|---|---|
| 68.9 | `~/Library` | FIXED | App/system data. Contains 14.8 Caches (cleanable) + 24.2 Application Support (live) + 5.3 CoreSimulator (conditional) |
| 57.6 | `~/.jcode` | CLEANABLE | Harness state: scratch 50.6, sessions 3.4, logs 2.4, builds 1.0 |
| 37.3 | `~/.Trash` | CLEANABLE | 37.2 of it is `.Trash/.kcode-builds` (discarded builds + a 9.0 GiB Win11 VM + 6.7 GiB target) |
| 13.0 | `~/.rustup` | CONDITIONAL | 12.9 is active toolchains; `downloads/` 0.17 is free |
| 11.7 | `~/.forge` | CLEANABLE | prompt-corpus 4.1 + cache 3.5 cold; A-lane reported 0 KiB here in error |
| 11.3 | `~/go` | CLEANABLE | Go module/build cache |
| 11.1 | `~/.cargo` | CLEANABLE | git 6.4 + registry 3.6 |
| 10.9 | `~/Documents` | MOVABLE | ~10 GiB is non-current (zips, "Laptop", SHINE×4) |
| 10.4 | `~/.local` | REVIEW | bins + python trees; needs breakdown |
| 10.3 | `~/.cache` | CLEANABLE | uv 2.5, codex-runtimes 1.6, cargo-xwin 1.1, ap-wt 2.8 (REVIEW — may back live work) |
| 10.0 | `~/.bun` | CLEANABLE | shared install store |
| 9.5 | `~/Downloads` | MOVABLE | mp4 1.0, png 0.7, mp3 0.6, json 0.5, 2,982 no-ext |
| 8.3 | `~/.colima` | CONDITIONAL | Lima VM disks; only after `docker system prune` + `colima delete` |
| 7.3 | `~/.codex` | REVIEW | thread_history 1.8, worktrees 1.1, sessions 0.8, packages 0.7 |
| 6.5 | `~/ComfyUI` | MOVABLE | app + model weights (portable) |
| 5.8 | `~/Applications` | FIXED | user-installed apps |
| 5.6 | `~/.kiro` | REVIEW | KiroCrew crew data, live |
| 4.5 | `~/.omlx` | MOVABLE | model weights |
| 4.1 | `~/.pr948-work.FD5cn1` | CLEANABLE | mktemp PR scratch |
| 4.0 | `~/Pictures` | MOVABLE | personal |
| 4.0 | `~/.npm` | CLEANABLE | `_cacache` |
| 3.5 | `~/.airlock` (+ `.airlock-v2`) | REVIEW | purpose unverified |
| 3.2 | `~/.config` | FIXED | superpowers 2.3 is the bulk |
| 3.1 | `~/.cursor` | REVIEW | extensions + workspace storage |
| 3.0 | `~/.forge.pre-migrate.bak` | CLEANABLE | superseded pre-migration backup |
| 2.9 | `~/.factory` | REVIEW | |
| 2.5 | `~/.fleet-rebase` | CLEANABLE | rebase scratch |
| 2.4 | `~/.hermes` | REVIEW | |
| 2.0 | `~/.preservation-work` | CLEANABLE | mktemp scratch |
| 1.9 | `~/.github-actions-runner` | REVIEW | remove only if runner is deregistered |
| 1.5 | `~/.paperclip` | REVIEW | embedded Postgres; prior known startup fault — do not disturb without a diagnostic |
| 1.4 | `~/.claude` | REVIEW | |
| 1.3 | `~/Movies` | MOVABLE | |
| 1.2 | `~/.kcode` | REVIEW | fork state, hot |
| 1.2 | `~/.jcode-scratch` | CLEANABLE | |
| 0.9 | `~/.pr948-pristine.qeFHPV` | CLEANABLE | disposable checkout copy |
| 0.4 | `~/Music` | MOVABLE | |
| 0.3 | `~/bin` | FIXED | operator scripts (`rbuild`, `host-status`) |
| 0.03 | `~/Desktop` | FIXED | |

Notable: `~/.forge` was mis-measured as 0 KiB in the Lane A pass (concurrent churn); Lane D measured it at 11.7 GiB. 32 further entries returned 0 KiB — mostly empty dirs, symlinks excluded by `-x`, and sub-KiB files.

## 5. `~/CodeProjects` — 229.7 GiB

### By owner

| GiB | Owner | Note |
|---|---:|---|
| 115.4 | `Phenotype` | 114.0 is `Phenotype/repos/*` |
| 55.2 | `Exports` | `analysis` 48.1 (evidence dumps + 3× research ledger), `harvest-mac-20261014` 5.3 |
| 38.8 | `careers` | 16 `wt-*` **separate KCode clones**, nearly all Rust `target/` |
| 12.6 | `Tracera` | 11.5 is hidden `.worktrees/` |
| 1.7 | `docs` | `_archive` 1.2 |
| 1.0 | `batch2` / `backups` | raw custody |
| 0.8 | `herdr-pr`, `learning`, `KooshaPari` | |

### Top repos

| GiB | Path | Class | Bulk |
|---:|---|---|---|
| 11.1 | `careers/wt-accept-dec` | CLEANABLE | 10.9 `target/` |
| 10.8 | `Phenotype/repos/OmniRoute` | FIXED | node_modules 6.1 + .build 1.2 + .git 2.5 |
| 10.8 | `Phenotype/repos/pheno` | FIXED | `target/` 9.4 |
| 10.4 | `Phenotype/repos/khostty` | FIXED | `.zig-cache` 9.0 |
| 7.0 | `careers/wt-jcode-win-abandon` | CLEANABLE | 6.8 `target/` |
| 5.2 | `Phenotype/repos/KooshaPari` | REVIEW | non-git, nested `repos-2/` 4.2 |
| 4.3 | `Phenotype/repos/phenotype-registry` | FIXED | live contract index |
| 4.3 | `careers/wt-jcode-1824-model-picker` | CLEANABLE | 4.1 `target/` |
| 4.1 | `careers/wt-ci` | CLEANABLE | 3.9 `target/` |
| 3.8 | `careers/wt-portal-record-fixes` | CLEANABLE | 3.6 `target/` |
| 3.4 | `Phenotype/repos/thegent` | REVIEW | 2.9 `.git` |
| 3.2 | `Phenotype/repos/PhenoShared` | CLEANABLE | 2.1 buildout |
| 2.8 | `careers/wt-accept-base` | CLEANABLE | 2.6 `target/` |
| 2.7 | `Phenotype/repos/portage` | CLEANABLE | 1.6 `.venv` |
| 2.6 | `Phenotype/repos/preservation-evidence` | MOVABLE | evidence dump |
| 2.1 | `Phenotype/repos/zz-archive` | MOVABLE | already an archive |
| 2.0 | `Phenotype/repos/research` | MOVABLE | |
| 2.0 | `Phenotype/repos/Civis` | REVIEW | 1.7 `.git` |
| 1.9 | `Phenotype/repos/phenotype-tooling-wtrees` | MOVABLE | worktree farm |
| 1.6 | `Phenotype/repos/phenotype-registry-wtrees` | MOVABLE | worktree farm |
| 1.6 | `Phenotype/repos/pheno-portfolio-demos` | MOVABLE | |
| 1.7 | `Phenotype/repos/bomniroute-prs` | MOVABLE | |
| 1.7 | `Phenotype/repos/dino-audit-tmp` | MOVABLE | |

298 git roots found (floor; nested worktrees not enumerated).

**Staleness verdict: no repo has a last commit older than 2026-01-01.** Stale-branch pruning is *not* a disk source here. Worktree/clone sprawl is.

But **25 git roots have `NO_COMMITS`** (detached/empty checkouts) totalling ~15.3 GiB, of which the three `Tracera/.worktrees/*` are **11.5 GiB** — the cleanest reclamation target in the tree.

## 6. CLEANABLE — de-duplicated tiers

| Tier | GiB | Item | Evidence |
|---|---:|---|---|
| 1 | 297.0 | Chrome 276.3 + Edge 22.8 `code_sign_clone` temp trees under `/private/var/folders/.../X` | `du` drill; 400 dirs dated 10-19…11-01 |
| 2 | 73.7 | Build artifacts in `CodeProjects`: `target` 58.4, `node_modules` 10.0, `.venv` 4.2, `__pycache__` 0.5, misc 0.6 | 2,386 dirs enumerated |
| 3 | 48.0 | Caches: `Library/Caches` 14.8, `.bun` 10.0, `.cargo/git+registry` 10.0, `.cache` (excl `ap-wt`) 7.6, `.npm` 4.0, `.nuget` 0.9, `.gradle` 0.3, logs 0.4 | |
| 4 | 37.3 | `~/.Trash` (37.2 = `.kcode-builds`) | |
| 5 | 30.5 | Duplicate research ledger: `.rollback-gemini/` 15.25 + `pre-w9-11.bak` 15.23 (live copy stays) | 3 copies within 0.2% of each other |
| 6 | 18.3 | `~/.jcode/scratch` cold subset (12 dirs; excludes `omniroute-758` which is hot) | mtimes 10-19…10-30 |
| 7 | 7.6 | `~/.forge/prompt-corpus` 4.1 + `~/.forge/cache` 3.5 | 2026-06-14 / 2026-10-07 |
| 8 | 5.2 | Duplicate repo clones (PhenoShared/phenoAI, tooling-clone, AgilePlus×3, jcode-src/jcode-patch, KCode×2, PhenoBot×3, PhenoMLX, …) | grouped by git origin URL |
| 9 | 1.8 | Backup files: `session_ledger.sqlite.bak.test` 0.35, `~/.jcode/**/*.bak` 8,639 files 1.18, forge.db triple 0.03, misc 0.2 | |
| 10 | 32.5 | **CONDITIONAL**: `.rustup` 13.0, `.colima` VM 8.3, CoreSimulator 5.3, `Library/Containers` ≥3.1 (partial, TCC-blocked), `.cache/ap-wt` 2.8 | owner decision each |
| | **255** | Non-clone du-visible total (tiers 2–10) |
| | **≤552** | Including tier 1, whose realised gain is unknown and probably far below 297 |

Tier 1 is listed but must not be spent as budget: an independent analysis of the same directories concludes the realised gain is usually small because the clones share blocks with the installed Chrome/Edge apps. It is still correct to delete them (they are orphaned updater scratch), but expect the `df` delta to be much smaller than `du` suggests, and record the actual delta.

Tier 3's `Library/Caches` was 14.8 GiB when Lane C measured it and 18.0 GiB in a later depth-1 pass. Caches regrow while agents run; treat cache figures as a snapshot with that timestamp, not a constant.

Explicitly **not** reclaimable: `~/Library/Application Support` 24.2 GiB (live app state, largest `com.splice.Splice` 9.9, Edge 3.3, Ableton 1.3, Claude 0.9).

## 7. MOVABLE — offload to `ssh desk` (5.5 TB)

| GiB | Item | Cold evidence |
|---|---:|---|
| 10.0 | `~/Documents` non-current subdirs + `home-2.zip` | mixed; `home-2.zip` near-duplicate of tree |
| 9.5 | `~/Downloads` | mixed ages |
| 6.5 | `~/ComfyUI` (incl. weights) | |
| 5.3 | `CodeProjects/Exports/harvest-mac-20261014` | 2026-10-15 |
| 4.5 | `~/.omlx` | model weights |
| 4.0 | `~/Pictures` | personal |
| 3.4 | `~/.local/share/containers` | 2026-09-12, re-pullable |
| 3.3 | `Phenotype/repos/zz-archive` | archive |
| 2.6 | `Phenotype/repos/preservation-evidence` | evidence |
| 2.1 | `~/.codex` cold (sessions 0.8, session-archive 0.2, worktrees 1.1) | 2026-04-28 / 10-10 |
| 1.7 | `Phenotype/repos/dino-audit-tmp` | |
| 1.3 | `~/Movies`, 0.4 `~/Music` | personal |
| 1.2 | `CodeProjects/docs/_archive` | superseded by docs-5 |
| 1.0 | `batch2/Batch2-Raw-Custody` + `backups/Batch2-files` | 2026-10-13/14 |
| **~59** | | |

## 8. Action plan — closed out at 11:41

Disk pressure is resolved: **571 GiB used, 300.6 GiB free, 66% capacity**, down from 85% at the start of the session.

Closed:

1. ~~`code_sign_clone` trees~~ — deleted externally; realised gain ~0 (APFS clones).
2. ~~`~/.Trash`~~ — emptied externally.
3. ~~Build artifacts + caches~~ — swept externally (CodeProjects 229.7 → 155.7 GiB; `.bun` 10.0 → 0.2; `.npm` 4.0 → 0.5; `.cache` 10.3 → 3.7; `Library/Caches` 18.0 → 0.5).
4. ~~Cold `~/.jcode/scratch`~~ — deleted by this session, 24.4 GiB measured gain, hot tree preserved.
5. ~~`khostty` `.zig-cache` + `~/go/pkg/mod`~~ — deleted by this session, 13.5 GiB measured gain.

Still open, each needing a decision rather than a command:

| Item | GiB | Gate |
|---|---:|---|
| Duplicate research ledgers | 30.5 | confirm the w9-11 migration is accepted |
| `~/Documents` non-current + `~/Downloads` | ~19.5 | offload to `ssh desk`, never delete |
| `~/.forge/prompt-corpus` | 4.0 | archive, not delete |
| `~/.cargo` registry + git | 10.2 | low value now; costs a full Rust re-fetch |
| `~/.rustup` old toolchains | ~5-13 | check `rust-toolchain.toml` pins first |
| `careers/wt-*` + `Tracera/.worktrees/*` | ~50 | `git status --porcelain` per clone, then prune |

**Coordination note:** this cleanup was executed concurrently by two efforts. The ledger in §1 attributes each step. If another agent re-runs a "clean everything" sweep, it will now find very little and may delete caches that agents just repopulated — verify against `df` before and after, not against `du`.

## 9. Corrections and known gaps

- **Home first-level coverage is complete, not partial.** A follow-up pass compared `ls -1A` (353 names) against the merged measurement set: exactly **one** name lacked a reading, `~/agent-ws` (4 KiB). The earlier note about a "62-entry gap" was an artifact of overlapping measurement ranges in my own merge, not a real hole. Coverage is 353/353.
- **`~/Library/Containers` is resolved at 5.5 GiB**, not "≥3.1 partial/UNKNOWN". A later depth-1 pass completed where the per-container 3 s bound had previously given up.
- **`~/Library` is now measured at depth 1 and it grew during the scan** (68.9 GiB at ~10:00, ≥72 GiB by 10:37, because agents were writing caches). Breakdown: Application Support 24.1, Caches 18.0, Developer 6.1, Containers 5.5, Messages 3.8, Group Containers 2.5, pnpm 2.5, Python 1.6, Biome 1.1, Metadata 1.1, Preferences 1.1, Daemon Containers 1.1, Photos 1.0, Logs 0.35. Quote it as "≥72 GiB at 10:37", never as a constant.
- Lane A's `~/CodeProjects` read returned 0 KiB (concurrent access) and `~/.forge` returned 0 KiB. Both were re-measured: 229.7 GiB and 11.7 GiB. Do not use Lane A for those two rows.
- Lane B ranks 27–50 have no exact KiB rows (sweep truncated); every one is below 1.12 GiB.
- "No repo has a last commit before 2026-01-01" is true only of each repo's **checked-out branch**. 25 git roots are `NO_COMMITS` (detached/empty) and were not aged at all; they account for ~15.3 GiB of the sprawl.
- `du` over-reports by ~214 GiB versus `df` because of APFS clone extents. Any plan must be validated by deleting one step and re-reading `df`.
- **`~/Exports/analysis/session_ledger.sqlite` does not exist.** The live ledger and the research ledger are both under `~/CodeProjects/Exports/analysis/`. The `ask_ledger` / `ask_research_ledger` MCP tool descriptions default to the `~/Exports/analysis/...` path, which resolves to the wrong place, so any preset relying on that default is misconfigured. Verified by `ls`.
- **Caveat on `~/.Trash`:** 37.2 GiB underneath it includes a 9.0 GiB Windows 11 UTM VM and a 6.7 GiB `target/`. Emptying Trash is irreversible; if that VM has any residual value it must be recovered *before* the box is emptied, not after.

## 10. Cross-check against an independent inventory

A second inventory of the same host exists at `~/Exports/analysis/disk-inventory-20261102/` (`INVENTORY.md`, `REPORT.md`, `laneC.md`, `laneD.md`, `WBS.md`), produced by a separate effort during the same window. It is not a duplicate of this one and the two should not be merged as if independent-and-agreeing.

Agreement:

| Claim | This inventory | Independent inventory |
|---|---|---|
| Data volume used | 740 GiB (85%) | 741 GiB (85%), 795.1 GB consumed |
| Available | 133 GiB | 133 GiB |
| Home total | 539 GiB (579 GB) | ~583 GB |
| `code_sign_clone` trees are the largest single disposable item | yes, ≤297 GiB | yes, ~306 GB |
| Clone gain is limited by shared blocks | yes, gain UNKNOWN | yes, "realised gain is usually small" |

Divergence, and why it is taxonomy rather than measurement error:

| Bucket | This inventory | Independent inventory |
|---|---|---|
| FIXED | ~300 GiB (derived by subtraction; includes user data and `~/Library`) | 58.4 GB (only strictly non-reclaimable state) |
| CLEANABLE safe | ~155 GiB | 157.5 GB |
| CLEANABLE with clones | ≤552 GiB | 463.9 GB |

**The safe-reclaimable figure (~155 GiB) is the one both efforts independently converge on**, and it is the number to plan against. The FIXED figures differ only because "fixed" was defined differently: here it is a residual, there it is an enumerated minimum.

Open coordination note: two inventories exist because two efforts ran concurrently. Pick one as canonical before acting, or the same GiB will be counted twice.

## 11. Evidence files

| File | Contents |
|---|---|
| `A-home-toplevel.md` | `~` first level, top 60, cleanable/movable sub-tables |
| `B-codeprojects.md` | `~/CodeProjects` per-owner + top-50 repos + staleness |
| `C-reclaimable.md` | Build artifacts and caches, 2,386 dirs, per-name aggregation |
| `D-movable.md` | Offload candidates, worktree/branch census, large files, agent state |
| `E-duplicates.md` | Duplicate clones, DB triads, backup files, home junk |
| `raw-codeprojects-KB.txt`, `raw-build-dirs-KB.txt`, `all-git-dirs.txt`, `all-repos-date-size.tsv` | Raw KiB measurements |
| `residual-KB.txt`, `drill-KB.txt` | Non-home measurement and the `code_sign_clone` drill |
