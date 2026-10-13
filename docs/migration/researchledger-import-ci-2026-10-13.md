# ResearchLedger import CI blockers — 2026-10-13

Scope: [PhenoApps #166](https://github.com/KooshaPari/PhenoApps/pull/166), branch `absorb-researchledger`. These are import-branch repairs, **not** a merge or proof of app functionality.

## 1. Trunk Action resolution

Attempt 2 of the older Trunk workflow failed in runner setup: `trunk-io/trunk-action@d90b9166660d5e5afae248a58172a3a0e99d56d5` does not resolve on GitHub. The upstream `v1.0.4` ref is `22e948f7bb9f870bc6c42625585f1ef27e9c5afc`, confirmed by GitHub Git ref and the upstream `action.yaml` at that ref. The two references were corrected in this branch at `e322cbc9d8d4e2f28695fad10ea7f03ae0b7874d`. A successful actual Trunk lint run must be demonstrated separately.

## 2. Orphaned worktree gitlink breaks actions/checkout

Both jobs in dedicated ResearchLedger app CI [run 38471099050](https://github.com/KooshaPari/PhenoApps/actions/runs/38471099050) failed before any install/test because `actions/checkout` executes `git submodule foreach` and the root tree contains an unmatched gitlink:

- path: `.claude/worktrees/agent-tpm-coord`
- tree mode: `160000` (submodule/gitlink)
- pointed commit SHA: `cd5640490747d9b0c201c4a6e19a57b950a23343`
- there is no matching root `.gitmodules` URL entry
- sparse-checkout of `ResearchLedger/` does **not** bypass this checkout failure (run 38471353007).

**Disposition:** remove the single unusable orphan gitlink from the import branch while preserving this exact pointer for potential recovery. The pointed commit's source repository, payload and independent persistence are **not verified**. Removing an invalid gitlink is not deletion of a verified worktree copy; do not describe it as confirmed WIP preservation. The pointer remains here for recovery.

Other `.claude/` content is to remain untouched. This fix should let the dedicated app smoke job reach the actual dependency and build checks; no success is claimed until hosted checks run.

## 3. Security scan recheck

Old [TruffleHog run 35059880205](https://github.com/KooshaPari/PhenoApps/actions/runs/35059880205) concluded success when its failed job was rerun (attempt 2). That is not proof of passing on the current import head.

## 4. Actual app tests

`.github/workflows/researchledger-app-validation.yml` runs a pinned Bun frozen install, TypeScript check, Vitest tests, Vite build and a Rust/Cargo manifest smoke. This does not substitute for full Tauri platform integration, a Rust test suite, or a launchable release. Retain all failures as evidence; do not turn import CI green by skipping real checks.

The research corpus is being preserved separately in [PhenoShared #429](https://github.com/KooshaPari/PhenoShared/pull/429). Missing later ResearchLedger revision `8822aa14baef2a964288076645edcc493c338688` is still a recovery gate.

## Additional orphan gitlink evidence

A second checkout failure identified root path `AtomsBot` as a Gitlink (mode `160000`), commit pointer `de10237a85a9faaffe89d0eea495825b61badafa`. The root has no `.gitmodules` file. **This pointer is preserved**, not deleted or interpreted as proof of the AtomsBot worktree's content. The ResearchLedger-only authenticated sparse Git fetch now bypasses all unrelated root gitlink traversal and was verified by the app smoke. A separate fleet cleanup should reconcile all root worktree/submodule pointers against their true owners; this import PR does not delete them.
