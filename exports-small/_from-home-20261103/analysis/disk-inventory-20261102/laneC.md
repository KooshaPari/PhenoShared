# Lane C — Harness / agent state directories (read-only inventory)

Measured: 2026-11-02T09:38–10:04Z on macOS (aarch64), user `kooshapari`.
Method: `du -sxm <dir>` per directory (never a recursive search from `$HOME` or `/`),
then `du -xd 1 -m` on the largest directories. **No file was deleted, moved, renamed,
or modified. No credential file was opened.**

Host disk context: `/System/Volumes/Data` 741 GiB used / 132 GiB available (85%).

Scope note: `~/.jcode` is listed here only as the comparison baseline requested by the
brief; the deep analysis of `~/.jcode` belongs to its own lane.

## Master table

| Size (MB) | Directory | Category | Cleanability verdict | Suggested action |
|---|---|---|---|---|
| 58,959 | `~/.jcode` | LIVE STATE + scratch | Mostly reclaimable **after** live-session check | `scratch` = 51,861 MB; verify no live sessions, then prune old scratch dirs |
| 24,733 | `~/Library/Application Support` | LIVE STATE (app data) | NOT cleanable | Leave alone (largest item is `com.splice.Splice` 10,149 MB, an app's own data) |
| 15,183 | `~/Library/Caches` | REGENERABLE CACHE | Partial | Safe to prune individual app caches; OS/apps rebuild them |
| 13,338 | `~/.rustup` | VENDORED INSTALL | Partial | `toolchains` 13,164 MB — prune only toolchains no longer referenced |
| 12,006 | `~/.forge` | mixed | Partial | `cache` 3,629 MB is regenerable; `prompt-corpus` 4,146 MB is data, keep |
| 11,228 | `~/.cargo` | REGENERABLE CACHE + vendored bins | Partial | `git` 6,557 MB + `registry` 3,816 MB regenerable; `bin` 833 MB is installed tools |
| 10,584 | `~/.cache` | REGENERABLE CACHE | YES (whole dir) | Largest: `ap-wt` 2,853, `uv` 2,543, `codex-runtimes` 1,615, `cargo-xwin` 1,117 |
| 10,255 | `~/.bun` | REGENERABLE CACHE | YES (`install` subtree) | `install` 10,195 MB is package cache |
| 7,479 | `~/.codex` | **FIXED** (holds `auth.json` + config) | NOT cleanable as a unit | Contains 41 `*.bak` configs + `worktrees` 1,133 MB; only those are candidates |
| 5,736 | `~/.kiro` | **FIXED** (holds `auth-store-staging`) | NOT cleanable | `crew` 5,738 MB is the whole app state |
| 4,075 | `~/.npm` | REGENERABLE CACHE | YES | `_npx` 3,495 MB + `_cacache` 579 MB |
| 3,149 | `~/.cursor` | HISTORICAL + fixed state | Partial | `chats` 2,882 MB is chat history |
| 2,439 | `~/.hermes` | VENDORED INSTALL + state | Partial | `tools` 939 MB + `installs` 347 MB are re-downloadable binaries |
| 1,526 | `~/.paperclip` | LIVE STATE | NOT cleanable | `cli` 1,376 MB, `instances` 150 MB |
| 1,458 | `~/.claude` | **FIXED** (credentials/state) | NOT cleanable | `plugins` 1,136 MB reinstatable, but leave unless verified |
| 1,186 | `~/.kcode` | LIVE STATE + installed builds | Partial | `builds/versions` 1,003 MB holding 4 builds (559/207/132/106 MB) |
| 876 | `~/.nuget` | REGENERABLE CACHE | YES | package cache |
| 298 | `~/.gradle` | REGENERABLE CACHE | YES | build cache |
| 185 | `~/.gemini` | **FIXED** (credentials possible) | NOT cleanable | small |
| 158 | `~/.helioslite` | VENDORED INSTALL | Partial | `bin` holds `forge`, `forge_dbd`, `forge-dev`, `helioslite`, `helioslite.bak-2.9` |
| 1 | `~/.chirp` | state stub | negligible | none |
| 1 | `~/.docker` | config stub | negligible | none |
| absent | `~/scratch`, `~/.scratch` | — | does not exist | — |

`.cargo` measured 11,228 MB in the summary pass and 11,346 MB in the depth-1 pass 90 s later
(write activity between passes); treat the figure as approximate.

## Directories whose name indicates pure cache (measured)

| Size (MB) | Path |
|---|---|
| 15,183 | `~/Library/Caches` (umbrella for app caches) |
| 10,584 | `~/.cache` |
| 10,195 | `~/.bun/install` |
| 6,557 | `~/.cargo/git` |
| 3,816 | `~/.cargo/registry` |
| 3,629 | `~/.forge/cache` |
| 3,495 | `~/.npm/_npx` |
| 2,543 | `~/.cache/uv` |
| 2,853 | `~/.cache/ap-wt` |
| 1,615 | `~/.cache/codex-runtimes` |
| 1,117 | `~/.cache/cargo-xwin` |
| 579 | `~/.npm/_cacache` |
| 564 | `~/.cache/puppeteer` |
| 506 | `~/.cache/huggingface` |
| 489 | `~/.cache/pre-commit` |
| 491 | `~/Library/Caches/go-build` |
| 448 | `~/Library/Caches/pnpm` |
| 244 | `~/.hermes/cache` |
| 71 | `~/.jcode/cache` |
| 10 | `~/.kcode/cache` |

Pure-cache subtotal (deduplicated, excluding the `Library/Caches` umbrella to avoid
double counting): **~45,700 MB**. With `~/Library/Caches`: **~60,900 MB**.

## FIXED directories (name/size only, never opened)

`~/.codex` (7,479 MB), `~/.claude` (1,458 MB), `~/.gemini` (185 MB), `~/.kiro` (5,736 MB) —
all are treated as credential-bearing and **not** cleanable without an explicit operator
decision. Total FIXED footprint: **14,858 MB**.

## `~/.kcode` vs `~/.jcode`

| Dir | Size (MB) | Ratio |
|---|---|---|
| `~/.jcode` | **58,959** | 49.7x |
| `~/.kcode` | **1,186** | 1x |

`~/.jcode` is ~58.9 GB, dominated by `scratch` (51,861 MB). `~/.kcode` is ~1.2 GB,
dominated by installed builds (`builds/versions`, 4 build trees). The KCode fork is not
the disk problem; the legacy jcode scratch tree is.

## Reclaimable summary (suggested only — nothing was executed)

| Tier | MB | Basis |
|---|---|---|
| Package/build caches outside FIXED dirs | 38,855 | `.cache` + `.bun/install` + `.npm` + `.cargo/{git,registry}` + `.forge/cache` |
| Add `~/Library/Caches` | +15,183 | app caches, rebuild on demand |
| **Justifiable total** | **54,038 MB (~52.8 GiB)** | |
| Conditional upside | +51,861 | `~/.jcode/scratch`, only after proving no live sessions reference it |
| Conditional upside | +1,812 | stale `*.bak` configs in `.codex` (41 files) and `~/.helioslite/bin/helioslite.bak-2.9` |

Measured artifacts: `laneC-sizes.txt`, `laneC-sizes2.txt`, `laneC-depth1.txt`, `laneC-depth1b.txt`
(same directory).
