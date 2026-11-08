# Lane D — Reclaimable Space (Repos + Downloads)

Read-only measurement, 2026-11-02. Nothing was deleted, moved, or modified.
Host: macOS aarch64, `/` = 926 GiB total / 24 GiB used / 132 GiB free (16%).

All recursive scans were rooted at a bounded path with `-maxdepth`; no `rg`/`grep -r`/`find`
was rooted at `$HOME` or `/`.

## 1. Build / dependency artifacts under `/Users/kooshapari/CodeProjects`

Scan: `find /Users/kooshapari/CodeProjects -maxdepth 7 -type d (...) -prune` → **671 directories**
(2m 42s). Sizes: `du -sxm` per path, `xargs -P 8` (2m 33s), sorted desc.
Artifacts: `reclaim-dirs.txt`, `reclaim-sizes.tsv`, `by-category.tsv`.

| category | dirs | total MB | safe-to-delete verdict |
|---|---:|---:|---|
| `target` (Rust) | 15 | 59,445 | SAFE — regenerable via `cargo build`; expect long rebuild |
| `node_modules` | 34 | 10,274 | SAFE — regenerable via lockfile + `npm/pnpm install` |
| `.venv` | 12 | 4,337 | SAFE — regenerable from `pyproject`/lockfile |
| `__pycache__` | 500 | 724 | SAFE — always regenerable |
| `.mypy_cache` | 4 | 141 | SAFE — regenerable |
| `build` | 14 | 119 | MOSTLY SAFE — verify no committed build output / no `build/` holding source |
| `.pytest_cache` | 47 | 54 | SAFE — regenerable |
| `.ruff_cache` | 28 | 33 | SAFE — regenerable |
| `.turbo` | 8 | 23 | SAFE — regenerable |
| `dist` | 8 | 19 | MOSTLY SAFE — may hold release artifacts you intend to keep |
| `venv` | 1 | 2 | SAFE — regenerable |
| **TOTAL** | **671** | **75,171 (~73.4 GB)** | |

### Top 20 individual reclaimable directories (MB)

| MB | path |
|---:|---|
| 11197 | `/Users/kooshapari/CodeProjects/careers/wt-accept-dec/target` |
| 9589 | `/Users/kooshapari/CodeProjects/Phenotype/repos/pheno/target` |
| 6981 | `/Users/kooshapari/CodeProjects/careers/wt-jcode-win-abandon/target` |
| 6289 | `/Users/kooshapari/CodeProjects/Phenotype/repos/OmniRoute/node_modules` |
| 4149 | `/Users/kooshapari/CodeProjects/careers/wt-jcode-1824-model-picker/target` |
| 4014 | `/Users/kooshapari/CodeProjects/Tracera/.worktrees/stubs-w5-journeys-worker-20261016/target` |
| 3977 | `/Users/kooshapari/CodeProjects/careers/wt-ci/target` |
| 3858 | `/Users/kooshapari/CodeProjects/Tracera/.worktrees/w6-export-import/target` |
| 3783 | `/Users/kooshapari/CodeProjects/Tracera/.worktrees/w7-search/target` |
| 3640 | `/Users/kooshapari/CodeProjects/careers/wt-portal-record-fixes/target` |
| 2636 | `/Users/kooshapari/CodeProjects/careers/wt-accept-base/target` |
| 1830 | `/Users/kooshapari/CodeProjects/Phenotype/repos/PhenoShared/target` |
| 1669 | `/Users/kooshapari/CodeProjects/careers/wt-accept-c6e594914/target` |
| 1628 | `/Users/kooshapari/CodeProjects/Phenotype/repos/portage/.venv` |
| 1606 | `/Users/kooshapari/CodeProjects/Phenotype/repos/.wtree/tracera-pr1158-fix/frontend/node_modules` |
| 1310 | `/Users/kooshapari/CodeProjects/Phenotype/repos/phenotype-registry/target` |
| 901 | `/Users/kooshapari/CodeProjects/Phenotype/repos/PhenoBot-bridge-restore-20261019/node_modules` |
| 882 | `/Users/kooshapari/CodeProjects/Exports/analysis/.venv` |
| 880 | `/Users/kooshapari/CodeProjects/Exports/chatgpt-index/.venv` |
| 803 | `/Users/kooshapari/CodeProjects/Phenotype/repos/PhenoBot/node_modules` |

Note the shape: the 15 `target/` dirs alone are 79% of the artifact total, and most of the
biggest ones sit inside **abandoned worktree directories** (`wt-accept-dec`,
`wt-jcode-win-abandon`, `wt-accept-base`, `wt-accept-c6e594914`, Tracera `.worktrees/*`),
not in live trunks.

## 2. Git worktrees

Located 327 `.git` entries under `CodeProjects` (maxdepth 6, artifact dirs pruned) →
`git worktree list --porcelain` on each → 3,962 rows with heavy cross-repo duplication.
Deduped to **383 unique worktree paths**, 377 of them local and 6 on other hosts.
`repos.txt`, `worktree-paths.txt`, `worktrees-raw.txt`.

- Main (repo-root) worktrees: 283
- **Linked (extra) worktrees: 100 registered paths**, of which **72 still exist on disk**
  (28 are stale registrations pointing at deleted directories). `worktree-linked-raw.txt`,
  `worktree-sizes.tsv`.
- **Total linked-worktree footprint: 40,327 MB (~39.4 GB) across 72 existing paths.**
- Overlap with §1: effectively zero — only 2 linked worktrees live under `CodeProjects`, and
  none of them contain a matched artifact dir. The two totals are additive, not double-counted.
- Additional dangling worktree-like dirs (never registered, or orphaned): 34 `wt-*` /
  `.worktrees` / `.wtree` directories under `CodeProjects` at depth ≤ 4. Their build output is
  already inside the §1 total.

### 10 biggest linked worktrees (MB)

| MB | path |
|---:|---|
| 10240 | `/Users/kooshapari/.jcode/scratch/omniroute-758` |
| 6795 | `/Users/kooshapari/.jcode/scratch/clean-758` |
| 2627 | `/Users/kooshapari/.cache/ap-wt/1156` |
| 1693 | `/Users/kooshapari/.jcode/scratch/tracera-1209-refresh` |
| 1651 | `/Users/kooshapari/.jcode/scratch/tracera-main-probe` |
| 1626 | `/private/tmp/tracera-main-wt` |
| 1598 | `/private/tmp/tracera-pr1101-worktree` |
| 739 | `/Users/kooshapari/.codex/worktrees/harnessdesk-main-20261029` |
| 581 | `/Users/kooshapari/.jcode/scratch/pheno-upstream` |
| 541 | `/Users/kooshapari/CodeProjects/Phenotype/repos/pheno/.git/modules/BytePort` (submodule, not a worktree) |

Where they leak: `.jcode/scratch` and `.cache/ap-wt*` hold the largest worktrees (22.5 GB of the
39.4 GB), and `/private/tmp` adds ~3.2 GB of measured worktrees (`/private/tmp` overall = 13,404 MB).
Several are registered but already deleted (28 stale entries) — those are free cleanup of
`.git/worktrees/<name>` metadata only.

## 3. Downloads

`du -sxm /Users/kooshapari/Downloads` = **9,771 MB (~9.5 GB)**. Top 20 items (depth ≤ 2):

| MB | item | type |
|---:|---|---|
| 2088 | `10ea54c5…43ebde5e0b504b4fa9f3c44f5024dd1c/` | dir (chat export: `.chat.html`, `.dat`) |
| 1706 | `newthing Project 4/` | dir (incl. `Samples/` 1309, `Backup/` 101) |
| 1081 | `untitled folder/` | dir (video 619, audio 147) |
| 923 | `KiroCrew.dmg` | dmg installer |
| 690 | `Orca.app/` | app bundle (extracted) |
| 191 | `Takeout/` | dir (Google Takeout) |
| 191 | `melosviz-render/` | dir |
| 150 | `cmux-macos.dmg` | dmg installer |
| 103 | `conversations.json` | json export |
| 90 | `Archive.zip` | zip |
| 85 | `Zed-aarch64.dmg` | dmg installer |

Remainder is smaller files. The installers (`KiroCrew`, `cmux-macos`, `Zed` = 1,158 MB) are
re-downloadable; `Orca.app` (690 MB) already has a copy at `~/Downloads` per prior records.
Media in `newthing Project 4/` and `untitled folder/` is the second-largest chunk.

## 4. Loose archives / installers directly in `/Users/kooshapari` (no recursion)

`ls -lS ~` + extension filter → exactly one match:

| MB | file |
|---:|---|
| 0.0 | `exposure-audit-20261017-1309.tgz` |

**No reclaimable space here** — nothing material sits loose in `$HOME`.

## TOTAL RECLAIMABLE BY CATEGORY

```
node_modules                    10,274 MB   (34 dirs)
target                          59,445 MB   (15 dirs)
.venv + venv                     4,339 MB   (13 dirs)
pycache + caches (.mypy/.pytest/.ruff/.turbo)   952 MB   (587 dirs)
dist + build                       138 MB   (22 dirs)
                                ---------
build/dependency artifacts      75,171 MB   (671 dirs)
linked git worktrees (72 live)  40,327 MB   (72 paths; ~zero overlap with above)
Downloads (whole dir)            9,771 MB
loose installers in $HOME            0 MB
                                ---------
TOTAL OBSERVED RECLAIMABLE     125,269 MB  (~122.3 GB)
```

Caveats:
- `target/` MB are on-disk (apparent, x1000) sizes; APFS may report more/less actual free gain.
  Realised free space after deleting a large `target/` is typically close to the `du` figure.
- `dist` and `build` need a per-repo glance before deletion; they are only 138 MB together, so
  the risk/reward is poor — skip them.
- `NOT_MEASURED`: total size of `/Users/kooshapari/.jcode/scratch` (the `du` run was terminated
  after ~2 minutes). The two largest worktrees inside it (17,035 MB) are measured individually.
- 28 of the 100 registered linked worktrees point at directories that no longer exist; pruning
  those is metadata-only and frees no measurable space but removes future confusion.
