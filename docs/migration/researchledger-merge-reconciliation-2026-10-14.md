# ResearchLedger import — explicit apps-extract reconciliation

**Date:** 2026-10-14. **Status:** reviewable PR-branch merge resolution, not a default-branch merge or release.

## Why this resolution is necessary

PR #166's import head diverged from `apps-extract`. Exact Git tree inspection at base `9aff44449ced738cae3e1cb28840e8bf59a964df` found only `archive/` at the root. The historical import branch retained an older, unrelated root monorepo. A direct naive merge would risk restoring obsolete worktrees, unrelated workflows and projects.

## Explicit preserved paths

The resolved tree is built **from the complete latest apps-extract tree**, then adds only:

- `ResearchLedger/`: exact tree `442ebedf313fc15df0a30b86cb33073102ebab20` from import head `9b15abc7604e07be3f3c2f887646ce3cfc1936d7`.
- `.github/workflows/researchledger-app-validation.yml`: isolated frontend build/tests and actual Rust library tests.
- `.github/workflows/researchledger-lockfile-candidate.yml`: manual-only diagnostics, no automatic dependency upgrade.
- `docs/migration/researchledger-import-ci-2026-10-13.md`: evidence on broken root Gitlinks, CI pin and lockfile repairs.
- This reconciliation record.

The historical `.github/workflows/trunk-check.yml` and `scorecard.yml` are **not** copied into this base: they belonged to the old unrelated root. Nor are `AtomsBot`, `.claude`, or any old unrelated directory copied back. Their Gitlink identities remain in the imported migration notes; this branch does **not** independently archive their working contents.

## Preserved evidence and acceptance

Hosted isolated smoke [38472272777](https://github.com/KooshaPari/PhenoApps/actions/runs/38472272777) passed frontend frozen install, TypeScript, Vitest, Vite build and Rust manifest. Hosted isolated [38472767284](https://github.com/KooshaPari/PhenoApps/actions/runs/38472767284) additionally passed Rust `cargo test --locked --lib` in an isolated build. These verify previous source revisions, and should be rerun at the resolved PR head. They do not establish full packaged Tauri launch or vault-data migration.

Canonical provenance and related corpus remain in [PhenoShared PR #429](https://github.com/KooshaPari/PhenoShared/pull/429), **draft and unmerged**; old September 9 source `8822aa14baef2a964288076645edcc493c338688` remains unrecovered. Do not silently substitute the historical Wave 5 fallback. No live YouTube API refresh, repository secret transfer, real language-agent benchmark, or production deployment was performed by this resolution.

## Gate

Verify that the resulting tree preserves the base `archive/` subtree byte-for-byte, that the imported ResearchLedger subtree SHA is exact, and that no other root paths are present. Check that the merged PR becomes conflict-free; execute its newly isolated relevant tests on the resolved head. **Do not merge to apps-extract until owner review and current-head CI succeed.**
