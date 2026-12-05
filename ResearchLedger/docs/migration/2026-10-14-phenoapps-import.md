# ResearchLedger import lineage and CI: October 14, 2026

This is a **migration receipt**, not an assertion that the app is installed or the research corpus is complete.

The ResearchLedger application directory is imported into PhenoApps under `ResearchLedger/`. The import branch was reconciled with the current `apps-extract` base via Git merge commit `3dd68ae1e2ff84438361f403e56e80e433a76a25` using two parents: the existing import head and current base `9aff44449ced738cae3e1cb28840e8bf59a964df`.

The base contained **only** the `archive/` root subtree. The resolution preserved it exactly at SHA `472ac1b01fedebc0fb05911dbad2a1306cf67386`, preserved the imported ResearchLedger subtree SHA `442ebedf313fc15df0a30b86cb33073102ebab20`, and added only dedicated ResearchLedger validation workflows and migration notes. Old unrelated root workflows/worktree gitlinks were not reintroduced. Historical conflicts and Gitlink pointers are recorded in `docs/migration/researchledger-import-ci-2026-10-13.md` at the repo root.

The original hosted application tests ([run 38472767284](https://github.com/KooshaPari/PhenoApps/actions/runs/38472767284)) **passed** frontend frozen installation, TypeScript, Vitest, Vite build, Rust manifest and `cargo test --locked --lib` with isolated dependencies. These ran on an earlier head; the reconciled branch must be tested again before merge. They do not establish native packaged app launch, macOS release or vault-data migration.

The associated historic derived research corpus is preserved separately in [PhenoShared #429](https://github.com/KooshaPari/PhenoShared/pull/429), not under the UI application tree. The later September 9 source revision `8822aa14baef2a964288076645edcc493c338688` remains inaccessible through the current GitHub connector; do not treat an older Wave 5 fallback as superseding it.

**Outstanding acceptance:** reviewed ownership boundary, current-head isolated tests, broad app CI disposition, native smoke where an appropriate runner is available, verified data migration, research source recovery and reviewed branch merge. No secrets, raw third-party text or old YouTube API data are included in this receipt.
