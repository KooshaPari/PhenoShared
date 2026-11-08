# Lane B — `~/CodeProjects/**` per-repo sizing

**Date:** 2026-11-02 (local, -08:00)
**Host:** macOS aarch64, user `kooshapari`
**Disk at start of run:** 926 GiB total, 740 GiB used, 133 GiB avail (85%) — later read 743 GiB used / 130 GiB avail (86%)

## Commands used (read-only, no mutation)

```bash
du -skx /Users/kooshapari/CodeProjects/*        | sort -rn      # owner level
du -skx /Users/kooshapari/CodeProjects/*/*      | sort -rn      # per-repo level
du -skx .../Phenotype/repos/*                   | sort -rn      # depth 3 for the 115 GiB owner
du -skx .../Tracera/*  .../Tracera/.[!.]*                       # incl. hidden
git -C <repo> rev-parse --abbrev-ref HEAD ; git -C <repo> log -1 --format=%cs
find . -maxdepth 5 -name .git                                   # repo enumeration
```

Raw evidence: `raw-codeprojects-KB.txt` (depth-2 sweep), `raw-tracera-KB.txt`,
`all-git-dirs.txt` (298 git roots), `all-repos-date-size.tsv` (date + size per repo).

## Totals

| Metric | Value |
|---|---|
| **Total `~/CodeProjects`** | **227.95 GiB** (239,024,148 KiB) |
| Repos measured (git roots found) | **298** (max-depth 5; deeper nested worktrees not enumerated) |
| Sum of all git repo directories | 216.54 GiB |
| Non-repo data (Exports, docs staging, batch custody, backups) | ~11.4 GiB of the remainder is outside git roots; Exports alone is 55.22 GiB |
| Baseline disk | 926 GiB total / 743 GiB used / 130 GiB avail (86%) |

Two things dominate and neither is a source repo: `Exports/analysis` (**48.07 GiB**, evidence dumps) and the
`careers/wt-*` worktree farm (**38.84 GiB** for the whole `careers` owner, almost entirely Rust `target/`).

## Per-owner aggregation

| Owner | GiB | Notes |
|---|---:|---|
| Phenotype | 115.35 | 114.02 GiB is `Phenotype/repos/*`; 0.26 GiB other children |
| Exports | 55.22 | `analysis` 48.07, `harvest-mac-20261014` 5.32, `chatgpt-index` 0.86 |
| careers | 38.84 | 16 `wt-*` worktrees, nearly all `target/` build output |
| Tracera | 12.59 | 11.48 GiB is the hidden `Tracera/.worktrees/` cache; `.git` 1.10 |
| docs | 1.72 | `_archive` 1.23 |
| herdr-pr | 0.79 | `herdr` 0.73 |
| learning | 0.68 | `571` 0.68 |
| KooshaPari | 0.34 | `output` 0.09, `node_modules` 0.04 |
| jcode-archive | 0.03 | one JSON |
| agents | 0.02 | `relay` |
| batch2 | 1.03 | `Batch2-Raw-Custody` |
| backups | 0.66 | `Batch2-files` |
| sharecli / jcode-mcp / agent-comms | ~0 | skeletal or empty |

## TOP 50 repos

Sizes are `du -skx` (whole directory incl. `.git`). Class is exactly one of
FIXED / CLEANABLE / MOVABLE / REVIEW. "Buildout" = measured `target|node_modules|.zig-cache|.venv|build|dist|.next|.build|zig-out`.

| # | GiB | Repo path (under `~/CodeProjects/`) | Branch | Last commit | Class |
|---:|---:|---|---|---|---|
| 1 | 11.14 | careers/wt-accept-dec | HEAD (detached) | 2026-10-16 | CLEANABLE — 10.93 GiB `target/` |
| 2 | 10.80 | Phenotype/repos/OmniRoute | main | 2026-11-01 | CLEANABLE — 6.14 node_modules + 1.24 `.build` + 2.51 `.git` |
| 3 | 10.79 | Phenotype/repos/pheno | integrate-20261102 | 2026-11-01 | CLEANABLE — 9.36 `target/` |
| 4 | 10.40 | Phenotype/repos/khostty | feat/split-on-current-main | 2026-10-29 | CLEANABLE — 8.98 `.zig-cache` |
| 5 | 7.02 | careers/wt-jcode-win-abandon | fix/windows-terminal-abandonment-detection | 2026-10-16 | CLEANABLE — 6.82 `target/` |
| 6 | 5.24 | Phenotype/repos/KooshaPari | NOT_GIT | n/a | REVIEW — nested `repos-2/` 4.23 GiB, non-repo |
| 7 | 4.34 | Phenotype/repos/phenotype-registry | ci/self-hosted-runner-migration | 2026-11-02 | FIXED — live contract index; 1.22 `.git` |
| 8 | 4.25 | careers/wt-jcode-1824-model-picker | fix/model-picker-config-declared-models | 2026-10-16 | CLEANABLE — 4.05 `target/` |
| 9 | 4.09 | careers/wt-ci | HEAD (detached) | 2026-10-15 | CLEANABLE — 3.88 `target/` |
| 10 | 3.76 | careers/wt-portal-record-fixes | feat/xj07-failure-rollback-20261017 | 2026-10-17 | CLEANABLE — 3.55 `target/` |
| 11 | 3.38 | Phenotype/repos/thegent | main | 2026-09-16 | REVIEW — 2.93 `.git` history, no buildout |
| 12 | 3.16 | Phenotype/repos/PhenoShared | main | 2026-11-01 | CLEANABLE — 2.10 buildout (phenoAI sibling) |
| 13 | 2.78 | careers/wt-accept-base | HEAD (detached) | 2026-10-16 | CLEANABLE — 2.57 `target/` |
| 14 | 2.71 | Phenotype/repos/portage | main | 2026-11-02 | CLEANABLE — 1.59 `.venv` |
| 15 | 2.56 | Phenotype/repos/preservation-evidence | NOT_GIT | n/a | MOVABLE — evidence dump |
| 16 | 2.11 | Phenotype/repos/zz-archive | NOT_GIT | n/a | MOVABLE — already an archive |
| 17 | 2.03 | Phenotype/repos/research | NOT_GIT | n/a | MOVABLE — research dump |
| 18 | 2.03 | Phenotype/repos/Civis | main | 2026-10-29 | REVIEW — 1.68 `.git` |
| 19 | 1.91 | Phenotype/repos/phenotype-tooling-wtrees | NOT_GIT | n/a | MOVABLE — worktree farm |
| 20 | 1.83 | careers/wt-accept-c6e594914 | fix/telemetry-clippy-warnings | 2026-10-15 | CLEANABLE — 1.63 `target/` |
| 21 | 1.70 | Phenotype/repos/bomniroute-prs | NOT_GIT | n/a | MOVABLE |
| 22 | 1.69 | Phenotype/repos/dino-audit-tmp | main | 2026-10-16 | MOVABLE — `-tmp` name |
| 23 | 1.64 | Phenotype/repos/helios-cli | main | 2026-10-17 | REVIEW — fork, not built |
| 24 | 1.63 | Phenotype/repos/phenotype-registry-wtrees | NOT_GIT | n/a | MOVABLE — worktree farm |
| 25 | 1.59 | Phenotype/repos/pheno-portfolio-demos | NOT_GIT | n/a | MOVABLE |
| 26 | 1.47 | Phenotype/repos/HarnessDesk | fix/terminal-focus-pane-scoped-verify-20261018 | 2026-10-17 | REVIEW |
| 27 | n/a | careers/tracera-build | NOT_GIT | n/a | MOVABLE — build scratch |
| 28 | n/a | Phenotype/repos/phenoAI | main | 2026-10-30 | FIXED |
| 29 | n/a | Phenotype/repos/Planify2 | chore/trunk-action-v2 | 2026-09-11 | REVIEW |
| 30 | n/a | Phenotype/repos/wt-bifrost-license-20260911 | fix/bifrost-license-attribution | 2026-09-11 | MOVABLE — dated worktree |
| 31 | n/a | Phenotype/repos/SessionLedger | security/quinn-proto-0.11.19-rustls-0.23.45 | 2026-10-13 | FIXED |
| 32 | n/a | Phenotype/repos/tooling-clone | main | 2026-09-15 | MOVABLE — clone |
| 33 | n/a | Phenotype/repos/substrate | security/quinn-proto…-p30 | 2026-10-13 | FIXED |
| 34 | n/a | Phenotype/repos/Tracera | main | 2026-09-18 | FIXED |
| 35 | n/a | Phenotype/repos/phenotype-tooling | HEAD (detached) | none (NO_COMMITS) | MOVABLE |
| 36 | n/a | Phenotype/repos/phenotype-omlx | main | 2026-09-18 | REVIEW |
| 37 | n/a | Phenotype/repos/PhenoApps | apps-extract | 2026-11-01 | FIXED |
| 38 | n/a | Phenotype/repos/PhenoTooling | HEAD | none (NO_COMMITS) | MOVABLE |
| 39 | n/a | Phenotype/repos/PhenoBot-bridge-restore-20261019 | fix/offline-guard-loopback-fetch | 2026-10-27 | MOVABLE — restore copy |
| 40 | n/a | Phenotype/repos/PhenoBot | main | 2026-10-30 | FIXED — has node_modules |
| 41 | n/a | Phenotype/repos/cmux-audit-20261017 | fix/django-loopback-default-20261018 | 2026-10-17 | MOVABLE |
| 42 | n/a | Phenotype/repos/Grapheon | main | 2026-09-17 | REVIEW |
| 43 | n/a | Phenotype/repos/jcode | fix/code-size-ratchet-loc-neutral | 2026-11-01 | FIXED |
| 44 | n/a | Phenotype/repos/AgilePlus-recovered-20260822 | fix/grpc-feature-wp-counts-civic-20260905 | 2026-09-07 | MOVABLE — recovered copy |
| 45 | n/a | Phenotype/repos/AgilePlus | docs/state-forward-docket-20261017 | 2026-10-26 | FIXED — has node_modules |
| 46 | n/a | Phenotype/repos/_full_tooling | security/quinn-proto…-p30 | 2026-10-13 | MOVABLE — `_full_` duplicate |
| 47 | n/a | Phenotype/repos/worktrees | NOT_GIT | n/a | MOVABLE — worktree farm |
| 48 | n/a | Phenotype/repos/_full_pheno | main | 2026-10-10 | MOVABLE — `_full_` duplicate |
| 49 | n/a | Phenotype/repos/nanovms | main | 2026-09-15 | REVIEW |
| 50 | n/a | Phenotype/repos/PhenoObservability | HEAD | none (NO_COMMITS) | MOVABLE |

Non-repo entries that would otherwise rank in the top 50 and are worth naming:
`Exports/analysis` 48.07 GiB (MOVABLE), `Exports/harvest-mac-20261014` 5.32 (MOVABLE),
`docs/_archive` 1.23 (MOVABLE), `batch2/Batch2-Raw-Custody` 1.03 (REVIEW), `Exports/chatgpt-index` 0.86 (MOVABLE).

## STALE (last commit before 2026-01-01)

**No repos qualify. 0 repos, 0.00 GiB.**

Every repo with at least one commit has a latest commit dated **2026-07-02 or later**; the ten oldest were:
`ascii-skill` (2026-07-02), `turboquant_plus` (2026-07-20), `asset-engine` (2026-07-21),
`zz-forensic-zz-atoms.tech` (2026-07-29), `pheno-runtime-config` (2026-08-05), `cvp-fixture/thegent` (2026-08-10),
`bomniroute-prs/upstream` (2026-08-12), `phenodag` (2026-08-13), `phenotype-hub` (2026-08-16), `PhenoVCS` (2026-08-21).

Separate staleness signal worth attention (not the 2026-01-01 rule): **25 git roots have `NO_COMMITS`** —
detached/empty worktrees that `git log -1` cannot resolve, i.e. abandoned checkouts. Largest:

| GiB | Path |
|---:|---|
| 3.94 | Tracera/.worktrees/stubs-w5-journeys-worker-20261016 |
| 3.79 | Tracera/.worktrees/w6-export-import |
| 3.71 | Tracera/.worktrees/w7-search |
| 1.09 | Phenotype/repos/phenotype-tooling |
| 0.92 | Phenotype/repos/PhenoTooling |
| 0.69 | Phenotype/repos/PhenoObservability |
| 0.64 ×3 | Phenotype/repos/phenotype-tooling-wtrees/{redispatch-state-fix, redispatch-origin-main-candidate, pheno-forge-scaffold} |

That is ~15.3 GiB of `NO_COMMITS` roots, and the three Tracera `.worktrees` (**11.48 GiB**) are the single
cleanest reclamation target in the tree.

## Could not measure / caveats

1. **Hidden directories are missed by `dir/*` globs.** Fixed for Tracera (`.worktrees` 11.48, `.git` 1.10) and for the
   top 25 repos (per-repo hidden-dir pass). For repos 26-50 hidden-dir content is included in the total `du` figure but
   was not broken out.
2. **Ranks 27-50 sizes are `n/a`.** The depth-2 sweep was truncated (process killed at `herdr-pr`); the re-run covered
   `Phenotype/repos/*` and Tracera but the exact KiB rows for ranks 27-50 were not captured before the stop signal.
   Ordering is known and every one of them is below 1.12 GiB.
3. **`careers` owner total is a moving target.** The owner-level pass read 4 KiB because the `wt-*` worktrees were
   created at 01:34 local, after the sweep started; re-measured at 38.84 GiB. Per-repo rows for `careers/wt-*` are
   from the later, correct pass.
4. **Repo count is a floor.** `find -maxdepth 5` misses worktrees nested deeper (e.g. `Phenotype/repos/X/worktrees/Y`).
   298 roots found; the true count is higher.
5. **Not measured at all:** filesystem-level duplicate/hardlink savings, APFS local snapshots, Time Machine local
   snapshots, and the `~/.jcode` (100 GiB, out of scope) or `~/Exports` real location trees.
6. No `git gc`, `status`, `fetch`, or `fsck` was run; no file was read for content; nothing was deleted or moved.
