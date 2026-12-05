# Branch and custody reconciliation

## Observed identities

Remote default `apps-extract` = `9aff44449ced738cae3e1cb28840e8bf59a964df`. Local canonical checkout is ahead by two README commits (`834ac61`, `c053113`) and has pre-existing untracked docs. This audit uses isolated `docs/completion-audit-20261016` worktree based on remote default; local README changes were not absorbed.

GitHub `archived:false` differs from the locally written sunset-shelf narrative. An archive intent document is not a GitHub archive flag and is not a source inventory across branches.

## How state moved

```text
Old apps/FocalPoint + shared imports
  +-- stale absorption/dependency branches retain large monorepo
  +-- 2026-09-16 FocalPoint archive commit 355016f8
  |     +-- archive/FocalPoint -> external gitlink b1f1b9ef
  +-- 2026-09-17 merges #168 / #169
        +-- remote apps-extract = archive shelf
              +-- #166 ResearchLedger reconciled app-only import (OPEN)
              +-- #167 SessionLedger + obsolete root imports (OPEN)
              +-- Pose Roulette candidate branches (OPEN)
Old main = separate Bifrost/extensions lineage
```

The arrow denotes observed commit/tree relationship, not permission to merge or delete. Default branch lacks app directories because archive operations changed its tree; current PRs still preserve other work. Archive commit message references 510 FocalPoint commits, 55 branches and 4,118 files, but that does not materialize external source.

## Gitlink false negatives

`git ls-tree HEAD archive/FocalPoint` returns mode `160000`, commit `b1f1b9ef2604fb7b2e59f6c6dcac5244f70cfe8d`. The local README's empty-placeholder statement loses that custody information. Recursive GitHub trees list gitlinks as `type:commit`; counting only blobs legitimately excludes their content but cannot establish they are empty products.

No Phinbox path exists in the 20 current branch trees. No Swift exists outside Pose Roulette's two platform files. This is a bounded branch inventory, not a search of all deleted/unreachable/history/external content. The repo is shallow locally. Native FocalPoint and Swift Phinbox recovery require exact external source identity; Phinbox's primary investigation is in PhenoShared.

## Open import and check evidence, observed 2026-10-16 Pacific

| PR | Head | Merge state | Observed checks | Meaning |
|---|---|---|---|---|
| #166 | c86d5a3548c8f2197ee44ac7a8ea485286b48ee9 | BLOCKED | Kilo Code Review FAILURE; several security/report checks SUCCESS/NEUTRAL | Not all green; previous successful tests do not certify current native app |
| #167 | 65a8c80d357ccb37b0f7c25555279ba4bcbc261c | BEHIND | TruffleHog scan FAILURE; Lint & Format FAILURE; secret-pull job CANCELLED | Convergence work needed; cancellation is not proof Infisical unavailable |
| #181 | 5a603d5aa9757c9626a1e2ae11fb4ec213d7963a | UNSTABLE | Security/report checks SUCCESS; no native accepted journey established | Device/runtime acceptance remains UNKNOWN |

Read-only `gh pr view --json headRefOid,statusCheckRollup,mergeStateStatus,updatedAt` evidence was collected; logs were not mined, failures not diagnosed here, and no already-green test was rerun. Checks are distinct from source inspection, installed artifacts and runtime acceptance. Free-tier/local gate policy remains governing; no paid CI proposal follows.

PR #166's body describes prior hosted frontend/Rust passes and a two-parent reconciliation preserving archive/app trees, plus runner-setup failures on later runs. Those are historical reported receipts, not freshly replayed tests. PR #167's body says only SessionLedger absorption, but its tree also contains the old FocalPoint/Helios/Parpoura/shared workspace; review must address that difference.

15 open PRs and 3 issues were enumerated in the inventory. Five current open Dependabot alerts concern archived JS locks (#226-230); dismissed alerts were excluded from that denominator. Source-only archive status does not erase security ownership, and an alert is not automatically a deployed exposure.

## Branch inventory

| Branch | Commit | File blobs | Gitlinks |
|---|---|---:|---:|
| `absorb-researchledger` | `c86d5a3548c8f2197ee44ac7a8ea485286b48ee9` | 2222 | 1 |
| `absorb-sessionledger` | `65a8c80d357ccb37b0f7c25555279ba4bcbc261c` | 18803 | 16 |
| `apps-extract` | `9aff44449ced738cae3e1cb28840e8bf59a964df` | 1901 | 1 |
| `archive-phenoinfra` | `c54ff0629fa8f78624b0c3c9cfe6e68e37b75978` | 19853 | 16 |
| `chore/add-zz-tbd-header` | `ab647f0dcf18a0a07a03b497cda9eedc3434570f` | 17899 | 16 |
| `dependabot/go_modules/archive/PhenoInfra/_archived/byteport/backend/byteport/go_modules-bc7dc874f7` | `088601408784b8b274d03b2e440f60cf60e3f129` | 1901 | 1 |
| `dependabot/go_modules/kwality-wtrees/gitignore-pycache/go_modules-9508a36777` | `541e1dd5c0e96a604511e46138a5bec3e3d1497e` | 18915 | 16 |
| `dependabot/npm_and_yarn/apps/helios-app/npm_and_yarn-239ff72845` | `f14297ff3ab39f6b9b76b31c56e1f783c435cb54` | 18915 | 16 |
| `dependabot/npm_and_yarn/archive/PhenoInfra/_archived/byteport/frontend/web/npm_and_yarn-7462689bbc` | `57b24d46190834721c769071b26f1eb19cca2fdb` | 1901 | 1 |
| `main` | `6a41bf015b9b4a333d2a2efd8d1f8670706a7a06` | 1371 | 0 |
| `main-focalpoint-archive` | `355016f895aba8ee33f7d3e96ae2d0e727d767ab` | 0 | 1 |
| `pose-roulette/camera-lifecycle-20261007` | `8d1d56662760abc48ca5ce54ac6914b083d4e0a1` | 1993 | 1 |
| `pose-roulette/native` | `dfb2225b909396848f1c017583c75d68ea34631c` | 1938 | 1 |
| `pose-roulette/native-render-runtime-20261008` | `6ded45a4736be93ed4b97c2c5047f11de66f29ec` | 1990 | 1 |
| `pose-roulette/regression-qa-20261007` | `3495c9861fedfed3c584c0177d1ac6ef07ac7a93` | 2274 | 1 |
| `pose-roulette/reliability-build-evidence-20260930` | `a5f03f25ed62b5d200ed1bcc0891eab074d61e5e` | 1968 | 1 |
| `pose-roulette/strict-reference-boundary-20261008` | `1a83093cf79030fff9650467c5d02a1fe7892406` | 1991 | 1 |
| `pose-roulette/web` | `9ddd2cd7ac91c3a6d219738a96faa2955d552c2e` | 2183 | 1 |
| `pose-roulette/web-rc25-lifecycle-20261008` | `5a603d5aa9757c9626a1e2ae11fb4ec213d7963a` | 2296 | 1 |
| `pose-roulette-ci-default` | `303040fc7b31e18ca0faa2b71d5d6bc70e5aead9` | 1930 | 1 |

Every recursive API tree returned `truncated:false`. Paths inside node_modules count as blobs in this table; they are excluded from package source/test counts. Branches are preserved; no movement or absorption was performed.

## Reconciliation constraints

- Keep archive source byte-preserved and app lifecycles independent.
- Isolate SessionLedger import before integrating any old root workspace; do not naively merge all retained directories.
- Preserve ResearchLedger app/PhenoShared authority split and copied-vault migration receipts.
- Choose one Pose Roulette candidate per platform with explicit dependencies; never infer one PR includes all others.
- Record external gitlink target/owner/license before claiming recovery. No upstream issue/PR publication authorized.
