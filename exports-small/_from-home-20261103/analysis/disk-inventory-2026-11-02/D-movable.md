# LANE D — MOVABLE / ARCHIVABLE SPACE (offload candidates)

**Date:** 2026-11-02
**Host:** macOS aarch64, user `kooshapari`
**Disk:** 926 GiB volume; Data volume 744 GiB used, 129 GiB avail (**86% full**). APFS container free 138.5 GB.
**Remote target:** `ssh desk` (5.5 TB, 64 GB RAM, 2 GPUs) — available for offload.

**Commands used (read-only):** `du -skx`, `df -h`, `diskutil info /`, `git -C <repo> worktree list`,
`git -C <repo> branch --format='%(committerdate:short)'`, `git -C <repo> status --porcelain`,
`stat -f '%Sm'`, `find -maxdepth 5 -type f -size +1G`, zsh glob + `stat -f %z`.
Nothing was moved, deleted, pruned, or fetched.

## Total MOVABLE identified: ~176 GiB
(Sum of every row marked YES-OFFLOAD or YES-ARCHIVE below. Of that, the ranked top-10 accounts for **~144 GiB**.)

Note: `du -skx` reports KiB; all values below converted to GiB (`/1048576`).

---

## 1. MOVABLE table

| GiB | Path | Kind | Cold? (evidence) | Move to remote? | Note |
|---:|---|---|---|---|---|
| 36.4 | `CodeProjects/careers/wt-*` (18 dirs) | 8 stale separate clones of `KooshaPari/KCode` | YES — all mtime 2026-10-17, no commits since | **YES-OFFLOAD** | Reproducible from GitHub. Largest single cluster. |
| 30.5 | `CodeProjects/Exports/analysis/{.rollback-gemini/research_ledger.sqlite, research_ledger.sqlite.pre-w9-11.bak}` | duplicate DB copies | YES — .bak mtime 2026-10-15; rollback 2026-10-30 | **YES-OFFLOAD** | Live `research_ledger.sqlite` (15.25) stays. |
| 18.3 | `~/.jcode/scratch/*` cold subset (12 dirs) | build/clone scratch | YES — 2026-10-19 → 2026-10-30 | **YES-OFFLOAD** | Excludes `omniroute-758` (10.0 GiB, touched today). |
| 15.2 | `CodeProjects/Phenotype/repos/{jcode-*,kcode-*,wt-*,zz-*} ` (55 dirs) | jcode/KCode worktree farm | YES — bulk Oct 17; only `jcode-rebase-v0.90` Nov 1 | **YES-ARCHIVE** | Many registered as `prunable`. Compress then offload. |
| 10.0 | `~/Documents` non-current (Ragrwal Spam, "Documents - Koosha's Laptop", SHINE ×4, home-2.zip, g-2, TestData, ProjectAkoma, tetetet, untitled folder) | documents / zips | PARTIAL — mixed | **YES-ARCHIVE** | `home-2.zip` (1.05) near-duplicate of tree. |
| 9.5 | `~/Downloads` | dmg/zip/mp4/mp3/png/json/js | PARTIAL — mixed ages | **YES-ARCHIVE** | mp4 1050 MiB/87, noext 838/2982, png 681/942, mp3 601/102, json 544/1390, js 144/5134. dmg/zip/pdf below top-15. |
| 7.6 | `~/.forge/prompt-corpus` (4.05) + `~/.forge/cache` (3.54) | prompt corpus / cache | YES — 2026-06-14 / 2026-10-07 | **YES-ARCHIVE** | Corpus is regenerable-ish; cache is pure cache. |
| 7.6 | `Phenotype/repos/{zz-archive 3.30, preservation-evidence 2.56, dino-audit-tmp 1.69}` | archive / audit evidence | YES — not touched recently | **YES-OFFLOAD** | Named archive dirs. |
| 5.3 | `CodeProjects/Exports/harvest-mac-20261014` | harvest snapshot + 2.76 GiB index.sqlite | YES — 2026-10-15 | **YES-OFFLOAD** | `prompts.ndjson` 2.56 GiB. |
| 5.3 | `~/Library/Developer/CoreSimulator` | iOS simulator runtimes | YES-ish — regenerable | **NO-KEEP-LOCAL** | Not offloadable; purged via Xcode/`simctl`. |
| 3.4 | `~/.local/share/containers` | container images/podman store | YES — 2026-09-12 | **YES-OFFLOAD** | Re-pullable. |
| 2.4 | `~/.jcode/logs` | harness logs | PARTIAL | **YES-ARCHIVE** | Compress. |
| 2.3 | `~/.config/superpowers` | tool config/data | YES — 2026-08-21 | **YES-ARCHIVE** | |
| 2.1 | `~/.codex/{worktrees 1.11, sessions 0.76, session-archive 0.24}` | codex state | YES — sessions 2026-10-10, archive 2026-04-28 | **YES-OFFLOAD** | Live sqlite files stay local. |
| 1.7 | `CodeProjects/{batch2/Batch2-Raw-Custody 1.03, backups/Batch2-files 0.66}` | raw custody + backup | YES — 2026-10-13/14 | **YES-ARCHIVE** | |
| 1.7 | `Phenotype/repos/{AgilePlus-recovered-20260822 0.77, chat2-recovery 0.46, argis-monitor-branches.bundle 0.45}` | recovered / bundles | YES | **YES-OFFLOAD** | |
| 1.2 | `CodeProjects/docs/_archive` | docs-3 archive | YES — 2026-10-14 | **YES-ARCHIVE** | Superseded by docs-5. |
| 0.9 | `CodeProjects/Exports/chatgpt-index` | index | YES — 2026-10-15 | **YES-OFFLOAD** | |
| 14.8 | `~/Library/Caches` | system/app caches | n/a | **NO-KEEP-LOCAL** | Purgeable, not offloadable. |
| 12.6 | `CodeProjects/Tracera` | active repo, 7 worktrees / 148 branches / 6 dirty | **HOT** — mtime 2026-11-01 | **NO-KEEP-LOCAL** | 5 worktrees are `prunable`. |
| 10.8 | `Phenotype/repos/OmniRoute` | active repo | **HOT** — 2026-10-30 | **NO-KEEP-LOCAL** | |
| 10.8 | `Phenotype/repos/pheno` | active repo | **HOT** — 2026-11-02 | **NO-KEEP-LOCAL** | |
| 10.4 | `Phenotype/repos/khostty` | active fork | **HOT** — 2026-10-29 | **NO-KEEP-LOCAL** | |
| 10.0 | `~/.jcode/scratch/omniroute-758` | live scratch tree | **HOT** — mtime 2026-11-02 | **NO-KEEP-LOCAL** | Cleanup candidate but in active use. |
| 5.6 | `~/.kiro/crew` | KiroCrew app data | WARM — 2026-11-02 | **NO-KEEP-LOCAL** | Live app state. |
| 1.5 | `~/.paperclip` | Paperclip instance DB | WARM — 2026-11-01 | **NO-KEEP-LOCAL** | |
| 1.2 | `~/.kcode` | harness state | **HOT** — 2026-11-02 | **NO-KEEP-LOCAL** | |
| 1.4 | `~/.claude` | harness state | WARM — 2026-10-30 | **NO-KEEP-LOCAL** | |
| 0.03 | `CodeProjects/jcode-archive`, `~/.agileplus-mcp-backups` (440 KiB) | tiny | n/a | **NO-KEEP-LOCAL** | Negligible. |

**NOT_MEASURED:** `~/Library` total and its top-level breakdown (the scan had not returned when the report was written). Given the Data volume shows 744 GiB used and the accounted-for items above total ~400 GiB, a substantial remainder (order 300+ GiB) sits in `~/Library` and/or hidden dot-dirs not enumerated here. Treat Library as **UNKNOWN** for MOVABLE purposes — do not plan an offload budget against it.

---

## 2. Worktree / stale-branch summary

Branches "stale" = committerdate earlier than 2026-01-01.

| Repo | Physical worktrees | Registered worktrees | Prunable | Branches | Stale (<2026-01-01) | Dirty files | Note |
|---|---:|---:|---:|---:|---:|---:|---|
| `KooshaPari/KCode` (via `careers/wt-ci`) | ~19 present | **58** | **~19** (`/private/tmp/scratchpad/*`, `~/.kcode-builds/*`, `~/wt-*`) | ~499 | 0 | 0–7 per clone | Registrations point at deleted paths → `git worktree prune` would clear metadata (no reclaim, paths already gone). |
| `Tracera` | 2 present | **7** | **5** (`/private/tmp/w1157`, `~/Tracera/.worktrees/*`) | 148 | 0 | 6 | Main repo HOT. |
| `Exports/analysis` | 1 | 1 | 0 | 1 | 0 | **114** | Large uncommitted set + 3×15 GiB DB copies. |
| `careers/wt-*` | 18 dirs | n/a — **separate clones**, not linked worktrees | n/a | ~498 each | 0 | 0–7 | This is the real disk leak: 36.4 GiB of parallel KCode clones. |

No branch anywhere is older than 2026-01-01, so stale-branch pruning is **not** a disk source. Worktree/clone sprawl is.

---

## 3. Large individual files (>= 1 GiB, maxdepth 5)

| GiB | Path | Class | Cold? |
|---:|---|---|---|
| 15.25 | `CodeProjects/Exports/analysis/research_ledger.sqlite` | DB (live) | HOT — 2026-11-02 |
| 15.25 | `CodeProjects/Exports/analysis/.rollback-gemini/research_ledger.sqlite` | DB (duplicate) | 2026-10-30 |
| 15.23 | `CodeProjects/Exports/analysis/research_ledger.sqlite.pre-w9-11.bak` | DB (backup) | 2026-10-15 |
| 2.76 | `CodeProjects/Exports/harvest-mac-20261014/index.sqlite` | DB (harvest index) | 2026-10-15 |
| 2.56 | `CodeProjects/Exports/harvest-mac-20261014/prompts.ndjson` | dataset (NDJSON) | 2026-10-15 |

No disk images, model weights, videos, or VMs >= 1 GiB were found at maxdepth 5. Note the 15 GiB DB triad means **30.5 GiB is pure duplication** of one logical dataset.

---

## 4. Agent / harness state breakdown

| GiB | Path | Of which | Cold? |
|---:|---|---|---|
| 57.6 | `~/.jcode` | scratch **50.6**, sessions 3.42, logs 2.37, builds 0.95 | scratch cold except `omniroute-758` |
| 11.7 | `~/.forge` | prompt-corpus 4.05, cache 3.54, audits 0.39, snapshots 0.34 | 2026-06-14 / 2026-10-07 |
| 7.3 | `~/.codex` | thread_history_1.sqlite 1.81, worktrees 1.11, state_5.sqlite 0.87, sessions 0.76, packages 0.73, recovery 0.67, plugins 0.54, session-archive 0.24 | sessions/archive cold |
| 5.6 | `~/.kiro` | crew 5.60, logs 0.0003 | warm (live app) |
| 3.2 | `~/.config` | superpowers 2.29, goose 0.43, herdr 0.24, phenotype-backups 0.20 | superpowers 2026-08-21 |
| 1.5 | `~/.claude` | — | 2026-10-30 |
| 1.5 | `~/.paperclip` | — | 2026-11-01 |
| 1.2 | `~/.kcode` | — | HOT 2026-11-02 |
| 0.15 | `~/.helioslite` | — | — |
| NOT_MEASURED | `~/.herdr` | — | path absent / empty |

`~/.jcode/scratch` one level deeper (top 14 of ~50 dirs):

| GiB | Dir | mtime |
|---:|---|---|
| 10.00 | `omniroute-758` | 2026-11-02 (HOT) |
| 6.63 | `clean-758` | 2026-10-30 |
| 1.65 | `tracera-1209-refresh` | 2026-10-27 |
| 1.61 | `tracera-main-probe` | 2026-10-26 |
| 1.28 | `pmtest` | 2026-10-28 |
| 1.28 | `lane-e4` | 2026-10-29 |
| 1.14 | `repos` | 2026-10-19 |
| 0.82 | `fabric_capability_ffi_c_link_smoke_target` | — |
| 0.67 | `hd-g2-dd` | — |
| 0.57 | `pheno-upstream` | — |
| 0.55 | `linttest2` | — |
| 0.52 | `omni-verify2-GbThky` | — |
| 0.52 | `omni-final-X5Rm3h` | — |
| 0.52 | `omni-pristine-fIvNNt` | — |

---

## 5. Media / documents

| GiB | Path | Note |
|---:|---|---|
| 14.8 | `~/Library/Caches` | purgeable, not offloadable |
| 10.87 | `~/Documents` | see §1; ~10 GiB non-current |
| 9.54 | `~/Downloads` | see §1 |
| 5.30 | `~/Library/Developer/CoreSimulator` | regenerable |
| 4.01 | `~/Pictures` | NO-KEEP-LOCAL (personal) |
| 1.32 | `~/Movies` | NO-KEEP-LOCAL (personal) |
| 0.43 | `~/Music` | NO-KEEP-LOCAL |
| 0.03 | `~/Desktop` | negligible |
| UNKNOWN | `~/Library` (total) | NOT_MEASURED |

---

## 6. Ranked top-10 "offload now"

| # | GiB | Item | Verdict |
|---:|---:|---|---|
| 1 | 36.4 | `CodeProjects/careers/wt-*` — 18 stale KCode clones | YES-OFFLOAD |
| 2 | 30.5 | `Exports/analysis` duplicate `research_ledger.sqlite` (rollback + pre-w9-11.bak) | YES-OFFLOAD |
| 3 | 18.3 | `~/.jcode/scratch` cold subset (12 dirs, excl `omniroute-758`) | YES-OFFLOAD |
| 4 | 15.2 | `Phenotype/repos` jcode/kcode/wt/zz worktree farm (55 dirs) | YES-ARCHIVE |
| 5 | 10.0 | `~/Documents` non-current subdirs + `home-2.zip` | YES-ARCHIVE |
| 6 | 9.5 | `~/Downloads` (archives, media) | YES-ARCHIVE |
| 7 | 7.6 | `~/.forge/prompt-corpus` + `~/.forge/cache` | YES-ARCHIVE |
| 8 | 7.6 | `Phenotype/repos` zz-archive + preservation-evidence + dino-audit-tmp | YES-OFFLOAD |
| 9 | 5.3 | `CodeProjects/Exports/harvest-mac-20261014` | YES-OFFLOAD |
| 10 | 3.4 | `~/.local/share/containers` | YES-OFFLOAD |
| | **143.8** | **top-10 total** | |

Implementing the top-5 alone reclaims **~110 GiB**, moving the Data volume from 86% to roughly 74%.

**Do first, cheaply, with no data moved:** `git worktree prune` in KCode and Tracera clears ~24 dead registrations (metadata only, no disk reclaimed) and prevents future agents from recreating clones at dead paths.
