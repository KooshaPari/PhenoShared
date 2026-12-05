# shelf/focalpoint: FocalPoint sunset shelf

This directory holds the git history of the FocalPoint repository that was absorbed into the PhenoApps sunset shelf on 2026-12-05. It is read-only provenance. Do not open pull requests that add new work here.

## Source repositories

| Source | Visibility | Archived | Role here |
|---|---|---|---|
| `KooshaPari/zz-pause-inc-FocalPoint` | private | yes | the only FocalPoint-named repository in the `KooshaPari` account (discovered with `gh repo list KooshaPari --limit 1000`, 79 repositories scanned) |

No other FocalPoint-named repository exists under the account, so no second source was included.

## What the project was

The source default branch `main` (510 commits, tip `b1f1b9ef`, last commit 2026-09-15) is a pause tombstone. Its README says the repository was on permanent pause and that its code was absorbed into `phenotype-tooling`. The tree at `main` is a multi-application monorepo (AgentMCP, AgilePlus, AtomsBot and others, plus `.github` and `.circleci` CI config). Its README calls the project "Phenotype-org dependency management". The historical work is therefore preserved here, not the live product.

## Target layout

- `shelf/focalpoint/` holds the source `main` tree, with its full history joined through a second parent.
- `shelf/focalpoint/branches/<branch-name>/` holds each source branch that has commits not reachable from `main`. Each branch is joined into the history by a merge commit whose second parent is the source tip.
- The PhenoApps root (`README.md`, `archive/`, `docs/`) is unchanged. The `archive/FocalPoint/` placeholder is left as it was, and `shelf/civicwarfare/` is untouched.

## Branch dispositions

Each branch below was merged with its source tip as the second parent. Branches are listed as `branch | source tip | merge commit (short)`.

| Branch | Source tip | Merge commit | Disposition |
|---|---|---|---|
| `main` | `b1f1b9ef` | `95f5f515` | default branch, absorbed under `shelf/focalpoint/` |
| `apps-extract-all` | `3d8236cd` | `66698f78` | absorbed under `branches/` (180 unique commits) |
| `archive/2026-06-15-30-pillar-fleet` | `5df6904e` | `4af4f065` | absorbed (48 unique) |
| `audit/crossrepo-canonical-merge-2026-06-12` | `26918c77` | `8c6fb990` | absorbed (21 unique) |
| `chore-feature-FocalPoint` | `53bde68a` | `ffbb7e20` | absorbed (2 unique) |
| `chore-feature-focalpoint` | `53bde68a` | `25e77fbc` | absorbed (4 unique) |
| `chore-stabilize-FocalPoint` | `bcb8c63c` | `8cbecb9f` | absorbed (2 unique) |
| `chore/audit-safe-workflows-0605` | `50804921` | `38c37e8f` | absorbed (2 unique) |
| `chore/audit-safe-workflows-0605-r2` | `8bfaddad` | `2fa5895d` | absorbed (1 unique) |
| `chore/audit-safe-workflows-0605-r4` | `f0d6c476` | `cceb3e5a` | absorbed (1 unique) |
| `chore/focalpoint-ios-untrack-build-artifacts` | `417defb3` | `40659cc9` | absorbed (1 unique) |
| `chore/focalpoint-unblock-stack` | `512fff25` | `2a6039b8` | absorbed (2 unique) |
| `chore/focus-error-unification-2026-06-13` | `e0c58058` | `71360e93` | absorbed (39 unique) |
| `chore/hygiene-bundle-2026-06-08` | `7173f974` | `0619f791` | absorbed (3 unique) |
| `chore/l3-57-pheno-plugin-registry-2026-06-11` | `5728451b` | `d0d1912c` | absorbed (34 unique) |
| `chore/l4-80-pheno-otel-backends-2026-06-11` | `25617cfa` | `2daed9cf` | absorbed (7 unique) |
| `chore/l5-87-focus-repo-specs-2026-06-11` | `99e9b24c` | `005f3e64` | absorbed (58 unique) |
| `chore/l5-89-worktree-collapse-2026-06-11` | `ede14638` | `af2335ee` | absorbed (1 unique) |
| `chore/l5-91-stash-cleanup-2026-06-11` | `1566ba3b` | `8b79616c` | absorbed (12 unique) |
| `chore/pin-actions` | `69e53ace` | `183bad00` | absorbed (2 unique) |
| `chore/remove-status-2026-06-08` | `534de1eb` | `b491a7c7` | absorbed (1 unique) |
| `chore/renovate-2026-06-08` | `7dcaac56` | `67a4ed64` | absorbed (1 unique) |
| `chore/stale-pr-bot-2026-06-08` | `b84bae87` | `1104c230` | absorbed (1 unique) |
| `chore/tokio-tighten` | `0048c90b` | `173e7a26` | absorbed (1 unique) |
| `chore/v24-71-pillar-cycle-14-p1-2026-06-22` | `e1a03869` | `4d522d58` | absorbed (186 unique) |
| `chore/v24-T2-L14-p99-dashboard-2026-06-22` | `9eb9ef8d` | `50d83377` | absorbed (201 unique) |
| `chore/v25-71-pillar-cycle-15-p1-2026-06-22` | `d9c69f6e` | `b689cefe` | absorbed (187 unique) |
| `chore/w1-2-archive-cheap-llm-mcp-2026-06-15` | `fc1a774d` | `d493b0af` | absorbed (17 unique) |
| `chore/w5-adrs-sota-2026-06-15` | `1e2fd8af` | `fdb040fc` | absorbed (22 unique) |
| `chore/workflow-hygiene-ubuntu-24` | `4a25032c` | `315f2272` | absorbed (2 unique) |
| `chore/worklog-seed-FocalPoint` | `e7342bc2` | `77138db9` | absorbed (2 unique) |
| `chore/yamllint-2026-06-08` | `8437e3b3` | `541b2b86` | absorbed (1 unique) |
| `ci/pin-trufflehog` | `830034ef` | `d634a3e5` | absorbed (5 unique) |
| `cursor/workflow-permissions-conflict-1779` | `e2e2fe43` | `88fd365e` | absorbed (3 unique) |
| `dependabot/go_modules/BytePort/backend/byteport/go_modules-ef8c930ea6` | `f606777d` | `4bca690c` | absorbed (1 unique) |
| `docs/work-state-header` | `db7535b3` | `2dd90059` | absorbed (1 unique) |
| `feat/cargo-deny` | `18c822c2` | `2e4010d0` | absorbed (1282 unique) |
| `feat/v20-l27-pact-2026-06-22` | `921648b4` | `9048b41d` | absorbed (165 unique) |
| `fix/build5-untrack` | `ba7c78a1` | `7a01cc08` | absorbed (35 unique) |
| `fix/ci-checkout-phenoobservability` | `4da4eff3` | `a7e86fff` | absorbed (1 unique) |
| `fix/ci-sibling-repo-20260605` | `839106fe` | `487fc5c6` | absorbed (1 unique) |
| `fix/json-macro-and-msrv-clean` | `4a25032c` | `7a8ac1c7` | absorbed (2 unique) |
| `fix/mcp-http-sse-tests-private-tools` | `87a66b83` | `61bb2f22` | absorbed (12 unique) |
| `fix/notion-readwise-parsers-20260529` | `d9ea52ef` | `9c51f4fb` | absorbed (1 unique) |
| `fix/observably-macros-git-dep` | `81972551` | `ae13f31d` | absorbed (1 unique) |
| `fix/openssl-update` | `e60711cc` | `12401d8e` | absorbed (1 unique) |
| `fix/registry-restore-status-clean-2026-06-21` | `c5b68c0d` | `dd71a8a6` | absorbed (196 unique) |
| `fix/trufflehog-setup-pin-0605` | `d5398cda` | `2d8339b5` | absorbed (1 unique) |
| `fix/websocket-msg-text-20260605` | `a4cf360c` | `ca3a2246` | absorbed (1 unique) |
| `fix/worktree-cleanup-0605` | `18277a6e` | `ee33ab4a` | absorbed (1 unique) |
| `fp-rebase-pr82` | `f331d967` | `c4e72f3e` | absorbed (2 unique) |
| `gh-pages` | `c2390712` | `996786c8` | absorbed (1 unique) |
| `hygiene/canonical-cleanup` | `8ca84206` | `58390012` | absorbed (1 unique) |
| `phenotype-unity/migration-guide` | `e6a55b64` | `60fdfa3e` | absorbed (10 unique) |
| `wip-2026-06-19-v8-batch-11F-otel-coverage-llms` | `67ee8291` | `7d2c0c2b` | absorbed (11 unique) |
| `wip/2026-06-18-FocalPoint-l7-001-propagation` | `f2373d77` | `0e2c491e` | absorbed (1 unique) |
| `legacy/focalpoint-wip-snapshot-2026-07-15` | `be0570cb` | none | not merged: fully reachable from `main` (0 commits outside `main`), so it adds nothing |

Each branch was measured against `main`. Its unique commit count is given in parentheses, and a count of 1 for a branch with a single commit is a real count, not a rounding of zero.

## Verification

- Every branch merge commit has exactly two parents, and the second parent is the source tip.
- Every source tip is an ancestor of the final commit.
- Root-level changes relative to the PhenoApps `apps-extract` tip are zero, so every change lives under `shelf/`.
- Source objects missing from the final tree: 0 of 42808.

## Provenance

- Shelf prefix convention follows the existing `shelf/civicwarfare/` entry on `apps-extract`.
- Commit trailers: `tx-agent: jcode`, `tx-validated: manual`.
