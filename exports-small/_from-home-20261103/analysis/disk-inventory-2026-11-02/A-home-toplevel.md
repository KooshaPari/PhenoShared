# LANE A — Home Directory First-Level Disk Inventory

- **Date:** 2026-11-02
- **Host:** macOS aarch64, user `kooshapari`
- **Measured at:** 2026-11-02T09:42Z – 10:14Z (approx. 32 min of wall-clock scanning, 3 parallel read-only `du` workers)
- **Command used (per entry, incremental append):**
  ```bash
  cd ~ && kb=$(du -skx "$entry" 2>/dev/null | awk 'NR==1{print $1}')
  ```
  `-k` = KiB units, `-x` = stay on one filesystem (do not cross mounts, do not follow symlinks), stderr discarded (permission errors expected). **No writes, moves, or deletions were performed.** `~/Google Drive` was to be skipped, but no such entry exists at first level on this host, so nothing was skipped for that reason.
- **Entries measured:** 291 of 353 listed by `ls -1A` (see NOT_MEASURED / gaps below).
- **Sum of measured first-level entries:** **338.4 GiB**
- **Volume used (`/System/Volumes/Data`):** 739.6 GiB used of 926.4 GiB (85%)
- **Residual / unaccounted:** **≈ 401 GiB** — this is *larger* than the home total, so it is not a measurement error in home alone. Candidate explanations, in order of likely magnitude: (a) `~/Library` internally contains files owned by other users / SIP-protected paths skipped by permission errors; (b) APFS local Time Machine snapshots (`tmutil listlocalsnapshots /`) which count toward volume usage but have no directory path; (c) data outside `~` (`/Applications`, `/usr/local`, `/opt`, container/VM images); (d) `CodeProjects` returned 0 KB in this pass (see below) and is a real, currently-unmeasured tree. **This residual is explicitly NOT absorbed into any home row.**

## Table — Top 60 entries by size

Class: FIXED (live system/app data) · CLEANABLE (build/cache/temp/backup/regenerable) · MOVABLE (external/remote/archive) · REVIEW (owner decision).

| GiB | Path | Class | One-line note |
|---:|---|---|---|
| 68.92 | `~/Library` | FIXED | Live app/system data; contains large regenerable caches (Caches, Containers, Application Support) but cannot be wholesale deleted. |
| 57.58 | `~/.jcode` | CLEANABLE | Agent harness state: sessions, scratch, build artifacts, logs. `scratch/` is regenerable; session history is low-value. |
| 37.31 | `~/.Trash` | CLEANABLE | Deleted files awaiting empty. Largest single easy reclaim after `.jcode`. |
| 13.03 | `~/.rustup` | CLEANABLE | Rust toolchains + downloads; reinstallable on demand (`rustup` re-fetch). |
| 11.26 | `~/go` | CLEANABLE | Go module cache / build cache; re-downloadable. |
| 11.08 | `~/.cargo` | CLEANABLE | Cargo registry + git checkouts; re-fetchable. |
| 10.87 | `~/Documents` | MOVABLE | User documents; archive or move to external/NAS. |
| 10.39 | `~/.local` | REVIEW | Mixed: installed binaries (`~/.local/bin`) plus Python/uv/venv trees. Needs a breakdown before classification. |
| 10.34 | `~/.cache` | CLEANABLE | Generic user cache directory (uv, pip, node, etc.); regenerable. |
| 10.01 | `~/.bun` | CLEANABLE | Bun install cache + global packages; re-installable. |
| 9.54 | `~/Downloads` | MOVABLE | Downloaded artifacts; archive/prune to external volume. |
| 8.28 | `~/.colima` | REVIEW | Colima/Docker VM disk images; cleanable only if the VMs are unused. Owner decision. |
| 7.30 | `~/.codex` | REVIEW | Codex CLI sessions/history + profiles; contains user work product. |
| 6.54 | `~/ComfyUI` | MOVABLE | Generative-model app plus model weights; weights are portable to external storage. |
| 5.79 | `~/Applications` | FIXED | User-installed applications; live software. |
| 5.60 | `~/.kiro` | REVIEW | Kiro/KiroCrew data (crew sessions, KAS engine bundle). |
| 4.54 | `~/.omlx` | MOVABLE | Model weights/caches for local inference; portable. |
| 4.07 | `~/.pr948-work.FD5cn1` | CLEANABLE | Temporary PR worktree/scratch directory (name encodes a PR + mktemp suffix). |
| 4.00 | `~/Pictures` | MOVABLE | Photos; archive to external/NAS or cloud. |
| 3.98 | `~/.npm` | CLEANABLE | npm cache (`_cacache`); wholly regenerable. |
| 3.52 | `~/.airlock` | REVIEW | Airlock tool data (two generations: `.airlock`, `.airlock-v2`); purpose/retention unclear from path alone. |
| 3.24 | `~/.config` | FIXED | Live application configuration for many tools. |
| 3.07 | `~/.cursor` | REVIEW | Cursor editor data: extensions, workspace storage, caches. Mixed. |
| 3.01 | `~/.forge.pre-migrate.bak` | CLEANABLE | Pre-migration backup of Forge state; superseded once migration verified. |
| 2.87 | `~/.factory` | REVIEW | Factory/Droid harness data; retention policy unknown. |
| 2.48 | `~/.fleet-rebase` | CLEANABLE | Rebase fleet working tree/scratch. |
| 2.38 | `~/.hermes` | REVIEW | Hermes harness state; retention policy unknown. |
| 1.96 | `~/.preservation-work` | CLEANABLE | Preservation/scratch work directory with a mktemp-style name. |
| 1.94 | `~/.github-actions-runner` | REVIEW | Self-hosted Actions runner installation; keep if the runner is registered, else remove. |
| 1.49 | `~/.paperclip` | REVIEW | Paperclip instance data incl. embedded Postgres DB; **do not touch without a diagnostic** (known prior startup fault). |
| 1.42 | `~/.claude` | REVIEW | Claude Code config, skills, plugin caches, project history. |
| 1.32 | `~/Movies` | MOVABLE | Video files; archive to external/NAS. |
| 1.16 | `~/.kcode` | REVIEW | KCode fork state (sessions, builds); same class as `.jcode` but smaller. |
| 1.15 | `~/.jcode-scratch` | CLEANABLE | Secondary jcode scratch dir; regenerable. |
| 0.90 | `~/.no-mistakes` | REVIEW | no-mistakes pipeline state/cache. |
| 0.86 | `~/.pr948-pristine.qeFHPV` | CLEANABLE | Pristine checkout copy for PR-948 inspection; disposable. |
| 0.85 | `~/.nuget` | CLEANABLE | NuGet package cache; re-downloadable. |
| 0.75 | `~/.local-codex` | REVIEW | Codex support/config directory; purpose unclear from path. |
| 0.43 | `~/Music` | MOVABLE | Audio files; archive to external/NAS. |
| 0.34 | `~/sdk` | MOVABLE | SDK archives/toolchains; portable, or re-downloadable rather than kept. |
| 0.29 | `~/.gradle` | CLEANABLE | Gradle caches (`caches/`, `daemon/`); regenerable. |
| 0.29 | `~/.linkedin-mcp-chrome-profile` | REVIEW | Dedicated Chrome profile for an MCP browser integration; contains a live login profile. |
| 0.27 | `~/.sonar` | CLEANABLE | Sonar scanner cache; regenerable. |
| 0.27 | `~/bin` | FIXED | Operator's shell utility scripts (includes `rbuild`, `host-status`). |
| 0.23 | `~/Splice` | REVIEW | Project/tool directory of unknown role from path alone. |
| 0.18 | `~/.gemini` | REVIEW | Gemini CLI state/config. |
| 0.15 | `~/.helioslite` | REVIEW | HeliosLite fork state; additive-only fork dir. |
| 0.12 | `~/.loop` | REVIEW | Loop/scheduler state; purpose unclear from path. |
| 0.12 | `~/flutter-sdk` | CLEANABLE | Flutter SDK copy; re-clonable. |
| 0.12 | `~/.harnessdesk` | REVIEW | Harness desk state; purpose unclear from path. |
| 0.11 | `~/.hutch` | REVIEW | Tool state dir; purpose unclear from path. |
| 0.10 | `~/.vibe-kanban` | REVIEW | Kanban board app data. |
| 0.09 | `~/xirp` | REVIEW | Xirp CLI/workspace directory. |
| 0.07 | `~/preservation-evidence` | REVIEW | Evidence artifacts for a prior preservation run. |
| 0.05 | `~/.copilot` | REVIEW | GitHub Copilot CLI state. |
| 0.04 | `~/rawbackup` | CLEANABLE | Pre-reorganization raw backup; superseded if reorg verified. |
| 0.04 | `~/.omniroute.bak-1788582603` | CLEANABLE | Timestamped backup of OmniRoute config; superseded. |
| 0.03 | `~/Desktop` | FIXED | Desktop contents (incl. `.DS_Store`, ~36 KB). |
| 0.03 | `~/.dx` | REVIEW | Small tool state dir. |
| 0.03 | `~/.gem` | CLEANABLE | RubyGems user install cache. |

## Top 10 CLEANABLE

| Rank | Path | GiB |
|---:|---|---:|
| 1 | `~/.jcode` | 57.58 |
| 2 | `~/.Trash` | 37.31 |
| 3 | `~/.rustup` | 13.03 |
| 4 | `~/go` | 11.26 |
| 5 | `~/.cargo` | 11.08 |
| 6 | `~/.cache` | 10.34 |
| 7 | `~/.bun` | 10.01 |
| 8 | `~/.npm` | 3.98 |
| 9 | `~/.forge.pre-migrate.bak` | 3.01 |
| 10 | `~/.fleet-rebase` | 2.48 |
| | **Total (top 10)** | **160.08** |

(Plus, beyond the top 10: `~/.pr948-work.FD5cn1` 4.07, `~/.preservation-work` 1.96, `~/.jcode-scratch` 1.15, `~/.pr948-pristine.qeFHPV` 0.86, `~/.nuget` 0.85, `~/.gradle` 0.29, `~/.sonar` 0.27, `~/flutter-sdk` 0.12, `~/rawbackup` 0.04, `~/.omniroute.bak-1788582603` 0.04, `~/.gem` 0.03 → a further ~9.7 GiB. **Total CLEANABLE across all measured entries ≈ 169.7 GiB.**)

## Top 10 MOVABLE

| Rank | Path | GiB |
|---:|---|---:|
| 1 | `~/Documents` | 10.87 |
| 2 | `~/Downloads` | 9.54 |
| 3 | `~/ComfyUI` | 6.54 |
| 4 | `~/.omlx` | 4.54 |
| 5 | `~/Pictures` | 4.00 |
| 6 | `~/Movies` | 1.32 |
| 7 | `~/Music` | 0.43 |
| 8 | `~/sdk` | 0.34 |
| | **Total (8 qualifying)** | **37.58** |

**Only 8 first-level entries qualify as MOVABLE at this granularity.** Reaching 10 would require descending into subdirectories (e.g. `~/Library/Caches`, `~/.colima` VM disks), which is out of scope for this lane.

## NOT_MEASURED / permission-denied / gaps

| Path | Status | Why |
|---|---|---|
| `~/CodeProjects` | **NOT_MEASURED (reported 0 KB)** | `du -skx CodeProjects` produced no output in this pass, concurrently with a sibling lane scanning the same tree. Reported as `UNREADABLE`, not as zero. **Must be re-measured** — this is likely multiple tens of GiB and is the largest known hole in this report. |
| `~/Google Drive` | NOT_MEASURED (not present) | Instructed to skip; no first-level entry of that name exists on this host, so nothing was excluded. |
| `~/Library` | measured, but incomplete by nature | `du` traverses ~68.9 GiB; paths inside owned by other users or protected by SIP return permission errors that were discarded. True size is ≥ 68.92 GiB. |
| 32 entries returned 0 KB | measured-but-zero or unreadable | `du` returned nothing for: `workplace`, `Public`, `paperclip-workspace`, `out.tt`, `herdr-wiring.md`, `.zshrc.agent`, `.zcompaudit-last`, `.tmp_tests`, `.thumbnails`, `.tart`, `.swiftpm`, `.snipe`, `.python_history`, `.pheno-tmp`, `.ops`, `.nix-profile`, `.minio`, `.klipdot`, `.gsutil`, `.forge.pre-migrate-inventory.txt`, `.forge.db.bak-20260704-221941-wal`, `.forge.db.backup-20260626-070048-wal`, `.forge.db.backup-20260626-070043-wal`, `.forge.db-wal`, `.forge.db`, `.forge`, `.flC398304E`, `.commit-pending-refactor`, `.cmux`, `.cargo-build-slots`, `.biome`, `.benchmarks`. Most are empty dirs, symlinks (excluded by `-x`), or sub-1 KiB files that round to 0; a few (`.forge`, `.forge.db`) are worth an explicit re-check. |
| 62-entry count gap | NOT_MEASURED | `ls -1A` listed 353 names; the measurement globs enumerated 291. The difference is not accounted for in this pass (candidates: names with unusual bytes, entries created/removed during the 32-minute window, and sibling-lane churn). Coverage should be reconciled before this report is treated as exhaustive. |

## Method notes / evidence

- Three read-only workers appended `KiB<TAB>flag<TAB>path` rows incrementally (checkpointing), so a mid-run kill could not lose completed work.
- Merge rule: for any path measured twice (overlapping `.k*`–`.z*` ranges), the **maximum** value was kept; `.local` differed by 40 KiB and `.rustup` was identical, consistent with concurrent file churn rather than a measurement fault.
- KiB → GiB uses 1024^2, matching the task's unit convention.
- Raw files: `A-raw-dot-KB.txt`, `A-raw-dotlate-KB.txt`, `A-raw-nondot2-KB.txt`, merged into `A-merged-KB.txt` (291 rows).
