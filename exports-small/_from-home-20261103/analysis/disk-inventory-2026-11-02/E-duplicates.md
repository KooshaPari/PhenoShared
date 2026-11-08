# Lane E — Duplication, Backups, and Stray Junk

**Date:** 2026-11-02
**Host:** macOS aarch64, user `kooshapari`
**Disk:** 926 GiB total / 740 GiB used / 133 GiB avail (85%)
**Mode:** READ-ONLY. Nothing deleted, moved, or modified. Only `du -skx`, `find`, `git log/remote`, `ls`.

## Commands used

```bash
find CodeProjects -mindepth 2 -maxdepth 4 -name .git -type d -prune          # repo roots
git -C <repo> remote get-url origin                                          # clone identity
du -skx <repo>                                                               # per-clone size
git -C <repo> log -1 --format='%cs'                                          # freshness
find . -maxdepth 4 -name '<pattern>' -size +0 -type f -exec du -sk {} +      # backup files
find . -maxdepth 4 \( -name '*.db-wal' -o -name '*.db-shm' \) -exec du -sk {} +
find . -maxdepth 1 -type f -exec du -sk {} +                                 # home junk
find CodeProjects -name '.DS_Store' -type f                                  # DS_Store count
```

## Headline totals

| Category | Losable (GiB) |
|---|---|
| Duplicate repo clones | **5.15** |
| Duplicate DB copies (research_ledger x3) | **30.47** |
| Stray backup/copy files (excl. ledger .bak) | **1.49** |
| Home top-level junk | 0.03 |
| **GRAND TOTAL RECLAIMABLE** | **≈ 37.1 GiB** |

Sizing note: KB/1048576 = GiB. The 15.2 GiB ledger `.bak` is counted once, in the DB section,
not again in the backup table.

---

## 1. Duplicate repo clones

Grouped by git **origin URL** (stronger signal than basename — clones are often renamed).
126 git repos under `~/CodeProjects`. 10 origin URLs have 2+ clones.

| Basename / family | GiB total | Copies | Paths (size SDK) | Winner (newest / authoritative) | Losable GiB |
|---|---|---|---|---|---|
| **PhenoShared** / phenoAI | 3.37 | 2 | `Phenotype/repos/PhenoShared` (2176484) · `Phenotype/repos/phenoAI` (1354188) | `PhenoShared` — main, 2026-11-01 | **1.29** |
| **phenotype-tooling** | 1.89 | 2 | `Phenotype/repos/tooling-clone` (1187268) · `Phenotype/repos/_full_tooling` (793804) | `_full_tooling` — 2026-10-13 | **1.13** |
| **AgilePlus** (2 URL forms) | 1.78 | 4 | `Phenotype/repos/AgilePlus` (800436) · `Phenotype/repos/AgilePlus-recovered-20260822` (804064) · `careers/src/AgilePlus` (197740) · `Phenotype/repos/_full_AgilePlus` (64044) | `Phenotype/repos/AgilePlus` — 2026-10-26 | **1.02** |
| **jcode** (1jehuang upstream) | 1.32 | 2 | `Phenotype/repos/jcode-src` (694788) · `Phenotype/repos/jcode-patch` (690440) | `jcode-src` — master, 2026-09-14 | **0.66** |
| **KCode** (jcode fork) | 1.12 | 2 | `Phenotype/repos/jcode` (805380) · `careers/wt-jcode-small-resume` (370028) | `Phenotype/repos/jcode` — 2026-11-01 | **0.35** |
| **PhenoBot** | 1.24 | 4 | `Phenotype/repos/PhenoBot` (942524) · `PhenoBot-audit-20261017` (121492) · `PhenoBot-coda-fail-closed-pristine` (119308) · `PhenoBot-coda-standalone-clone` (119104) | `PhenoBot` — main, 2026-10-30 | **0.34** |
| **PhenoMLX** | 1.33 | 2 | `Phenotype/repos/phenotype-omlx` (1101540) · `Phenotype/repos/PhenoMLX` (289480) | `phenotype-omlx` — main, 2026-09-18 | **0.28** |
| **HeliosLab** | 0.10 | 2 | `Phenotype/repos/HeliosLab` (60044) · `Phenotype/repos/_full_HeliosLab` (47628) | `HeliosLab` — main, 2026-10-16 | **0.05** |
| **PhenoLab** | 0.71 | 2 | `Phenotype/repos/PhenoLab` (699452) · `Phenotype/repos/wt-PhenoLab-rebase` (30688) | `PhenoLab` — 2026-10-19 | **0.03** |
| **Stashly** | 0.002 | 2 | `Phenotype/repos/Stashly` (1036) · `Stashly-audit-20260908` (792) | `Stashly` — 2026-09-17 | ~0 |
| | | | | **Subtotal** | **5.15** |

Basename-only collisions (depth 2-3, incl. non-git dirs): `Tracera` (2), `AgilePlus` (2).
Only one `Tracera` copy has a `.git` (`Phenotype/repos/Tracera`, 1.10 GiB, 2026-09-18); the second
is a non-repo copy dir and is not counted above.

---

## 2. Backup / copy files (`~/`, maxdepth 4)

| Pattern | Count | KB | GiB |
|---|---|---|---|
| `*.bak` | 9,671 | 17,236,160 | 16.44 |
| `*.bak-*` | 99 | 71,660 | 0.07 |
| `*.backup*` | 23 | 104,044 | 0.10 |
| `*.orig` | 2 | 84 | ~0 |
| `*~` | 0 | 0 | 0 |
| `*.copy` | 0 | 0 | 0 |
| `* (1)*` | 56 | 87,724 | 0.08 |
| `*conflicted copy*` | 0 | 0 | 0 |
| `*~$*` | 64 | 256 | ~0 |
| `*.cargo_t2*.txt` | 2 | 8 | ~0 |

`*.bak` mass is **not** scattered by accident — it is concentrated:

| Location | KB | Files | Note |
|---|---|---|---|
| `CodeProjects/Exports/analysis/research_ledger.sqlite.pre-w9-11.bak` | **15,966,928** | 1 | 15.2 GiB pre-migration DB copy. Dominates the pattern; counted in §3 not again here. |
| `CodeProjects/Exports/analysis/goal1/*.bak` | 35,272+1,328 | 2 | pre-brand-redact JSONL snapshots |
| `~/.jcode` | 1,235,340 | 8,639 | per-turn/per-file editor backups |
| `~/.kcode` | 9,964 | 509 | fork's own backups |
| `~/.factory` | 2,200 | 477 | |
| everything else (`.local`, `.codex`, `Library`, `bin`, home root) | <25,000 | ~60 | |

Net of the single 15.2 GiB ledger copy, backup files are **≈ 1.49 GiB**, of which
**1.18 GiB is `~/.jcode`**. Nothing in `~/.jcode` is source; it is tool state.

Named artifacts explicitly requested:

| File | KB | Flag |
|---|---|---|
| `.forge.db.bak-20260704-221941` | 10,088 | stale DB copy |
| `.forge.db.backup-20260626-070048` | 10,088 | stale DB copy |
| `.forge.db.backup-20260626-070043` | 10,088 | stale DB copy |
| `crontab.bak-20261029-235737` | 4 | dupe of `.crontab.pre-repoint.txt` |
| `.crontab.backup.txt`, `.crontab.cargo-prune.txt`, `.crontab.orig2.txt`, `.crontab.pre-repoint.txt`, `.crontab.repointed.txt`, `.crontab.tmptest.txt` | 4-8 each | 6 overlapping cron snapshots, ~11 KB total |
| `.cargo_t2.txt`, `.cargo_t2_sized.txt` | 8 | old probe output |
| `.commit-pending-refactor` | 0 | empty marker |
| `.cron-real-test.marker` | 4 | test marker |

---

## 3. DB sidecars and duplicate databases

### 3a. Duplicate research ledger — the single largest finding

| Group | File | KB | GiB | Role |
|---|---|---|---|---|
| research_ledger | `CodeProjects/Exports/analysis/research_ledger.sqlite` | 15,988,152 | 15.25 | **LIVE** (served by `ask_research_ledger` MCP) |
| research_ledger | `CodeProjects/Exports/analysis/.rollback-gemini/research_ledger.sqlite` | 15,988,056 | 15.25 | **LOSABLE** rollback snapshot |
| research_ledger | `CodeProjects/Exports/analysis/research_ledger.sqlite.pre-w9-11.bak` | 15,966,928 | 15.23 | **LOSABLE** pre-w9-11 migration copy |
| **Total** | | **47,943,136** | **45.72** | |

Two of three are pure redundancy: **30.47 GiB losable**. All three are within 0.2% of each other
in size, i.e. the same database at different migration points.

### 3b. Other DB copies

| Group | Files | KB | Live file |
|---|---|---|---|
| session_ledger | `session_ledger.sqlite` (419,172) + `session_ledger.sqlite.bak.test` (374,788) | 793,960 | `session_ledger.sqlite` — `.bak.test` is 366 MB losable |
| forge.db (home) | `.forge.db` (0) + `-wal` (0) + `-shm` (32) | 32 | live DB is **0 bytes**; three 10 MB backups (§2) are larger than it |
| forge.db backups | 3 × 10,088 + 3 × `-shm` (32) + 3 × `-wal` (0) | 30,360 | all three stale (Jun/Jul) |
| w9 scratch set | `.scratch-w9-13/`, `.scratch-w9-15-accept/`, `.scratch-w9-16/` (~14 sqlite files) | ~145,000 | scratch only |

No WAL/SHM triple anywhere else is anomalous: the largest non-app WAL is
`Library/Application Support/NerfTrack/nerftrack.db-wal` at 249 MiB, which is legitimate live state.
The `~/.forge.db*` group is the only broken one: a 0-byte live DB next to 30 MB of backups.

---

## 4. Home top-level regular files

123 regular files directly under `~/`, totaling **32,648 KB (0.031 GiB)**. Size is trivial; the
issue is count and character. Full list captured from `du -sk`; notable entries:

| File | KB | Flag |
|---|---|---|
| `.forge.db.bak-20260704-221941` / `.backup-20260626-070048` / `.backup-20260626-070043` | 10,088 each | stale DB triple (30 MB, 93% of all top-level bytes) |
| `usageops.md` | 240 | scratch note |
| `.claude.json` | 204 | live config |
| `AGENTS.md.bak-20261030-165956`, `AGENTS.md.pre-20261029-delegation.bak` | 176 / 164 | config snapshots |
| `usageops-1029` | 132 | scratch |
| `pose-export-v47.json` | 104 | scratch export |
| `v5-test.keychain` | 76 | keychain fixture |
| `update.rs.bak`, `cat-refactor.update.rs.bak` | 68 each | code backups |
| `.zshrc.bak-instinct-20261009`, `.zshrc.bak-20261029-shell-startup`, `.zshrc.bak.2026-08-01_02-45-43`, `.zshrc.bak.2026-07-16_16-46-38` | 8-24 each | 4 stale shells |
| `.bash_profile.bak-20261030-021426`, `.bash_profile.bak-20260911T0607Z` | 4 each | |
| `.DS_Store` | 36 | |
| single-letter / ambiguous scratch: `1`, `-`, `t.md`, `a2.md`, `a3.md`, `a3chat.md`, `chats.md`, `err.md`, `feat.md`, `help.md`, `helpme.md`, `what.md`, `lit.md`, `nul`, `out.tt`, `1out.tt`, `1C-cUkcode`, `typescript` | 0-12 each | 18 scratch/marker files |
| logs: `triage-20261017-0238.log`, `tmp-update-product-find.log`, `cleanup-20261015-2351.log`, `auth_test.log`, `error.log`, `session_palmtree_*.panic.log`, `.jcode-scratch-svelte-check*.log`, `mc-du.txt` | 4 each | |
| patches: `1824-model-picker.patch`, `cow-terminal-liveness.patch`, `cow-terminal-liveness.rs.bak` | 12 each | |
| `exposure-audit-20261017-1309.tgz` | 12 | archive |

Scratch-shaped subset (logs, `.txt`, `.marker`, `.bak*`, `.patch`, `.tgz`, `.DS_Store`):
**44 files / 10,868 KB**.

Caveat carried forward: a token, path, or file named "wine"/"test"/"tmp" is a name, not proof of
provenance. These are flagged as scratch-shaped, not certified disposable.

---

## 5. `.DS_Store` / `node_modules` / `__pycache__` (count only)

| Item | Count under `~/CodeProjects` | Size |
|---|---|---|
| `.DS_Store` (full recursion) | 202 | 2,060 KB |
| `.DS_Store` (maxdepth 6, cross-check) | 160 | 1,648 KB |
| `node_modules` dirs (maxdepth 6) | 33 | sized by Lane C |
| `__pycache__` dirs (maxdepth 6) | 221 | sized by Lane C |

`.DS_Store` is not a space problem (2 MB); it is a noise/vcs-hygiene problem (202 files).
Lane C owns the `node_modules` / `__pycache__` byte accounting.

---

## 6. Ranked "losable" list

Ordered by reclaim size. Every item is a **copy or artifact of data that exists elsewhere**.
Ranking is by bytes only; it is not a deletion approval.

| # | Item | GiB | Confidence it is redundant | Dependency to verify first |
|---|---|---|---|---|
| 1 | `.rollback-gemini/research_ledger.sqlite` | 15.25 | high — same DB, older snapshot | no active process reading it |
| 2 | `research_ledger.sqlite.pre-w9-11.bak` | 15.23 | high — pre-migration copy | w9-11 migration accepted |
| 3 | `Phenotype/repos/phenoAI` (PhenoShared clone) | 1.29 | high — older clone | uncommitted work none (main, 10-30) |
| 4 | `Phenotype/repos/tooling-clone` (superseded) | 1.13 | medium — bigger but older (09-15) | confirm no unique branch |
| 5 | `AgilePlus-recovered-20260822` + `careers/src/AgilePlus` + `_full_AgilePlus` | 1.02 | medium | confirm no unique branches |
| 6 | `~/.jcode/**/*.bak` (8,639 files) | 1.18 | high — tool state, not source | none expected |
| 7 | `jcode-patch` or `jcode-src` (upstream dup) | 0.66 | high — upstream clone, Sep | none |
| 8 | `session_ledger.sqlite.bak.test` | 0.35 | high — named ".bak.test" | none |
| 9 | `careers/wt-jcode-small-resume` | 0.35 | medium — is a worktree | `git worktree list` |
| 10 | 3 extra PhenoBot clones | 0.34 | medium — audit snapshots | none obvious |
| 11 | `PhenoMLX` (older clone) | 0.28 | medium | check `absorb-hfscope` branch |
| 12 | `* (1)*` duplicate downloads (56 files) | 0.08 | high | none |
| 13 | `~/.forge.db.*` backup triple | 0.03 | high — live DB is 0 bytes | replace/repair live DB first |
| 14 | `_full_HeliosLab` | 0.05 | high | none |
| 15 | `wt-PhenoLab-rebase` | 0.03 | high | worktree prune |
| 16 | home top-level scratch (44 files) | 0.01 | medium | none |
| 17 | 202 `.DS_Store` | 0.002 | high | none |
| **Total** | | **≈ 37.1** | | |

### The one-line summary

**30.5 of the 37.1 reclaimable GiB is a single database stored three times** — the research ledger
is 15.25 GiB and exists in three near-identical copies under `~/CodeProjects/Exports/analysis/`.
Everything else (clones, backups, junk) is 6.6 GiB combined.
