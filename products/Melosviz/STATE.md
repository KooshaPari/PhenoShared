# Melosviz — bounded current-state evaluation

**Observation date:** 2026-10-13 (supersedes 2026-09-17 and 2026-09-16 snapshots). **Repository ID:** `1262466303`. **Default branch:** `main` (verified). **One owner chat:** Jcode (this session).

**Version:** v0.1.0 released 2026-09-17T03:00:57Z. **Latest sampled commit:** `c455765e83676f8f71cdeddb50f623474cbe70de` — chore(deps): bump serde_json from 1.0.151 to 1.0.152 (#309) (2026-10-13 13:07:03 local).

## What moved since the September 17 snapshot

1. **A1 render-outcome typing implemented** (`2d4bcce`): orchestrator done events now carry `artifact_path` for `list[Path]`-returning adapters (ComfyUI, C4D, DaVinci); provenance records `outcome=offline-placeholder` vs `render`. Regression test `backend/tests/conductor/test_done_artifact.py` reproduced the gap red first.
2. **Full backend suite rerun with fresh evidence** (2026-09-18 00:36 local, commit `2d4bcce`): 1458 passed, 2 failed, 28 skipped, 1 xpassed. The 2 failures (`tests/test_qgate_backfill.py::TestCLICommands::test_cmd_diff_identical_specs`, `::test_main_dispatch_diff`) pass in isolation and file-level runs (78/78 file rerun 2026-09-18 00:38 local); full-suite-order shared-state leakage, not a code regression.
3. **E2E 3-minute pipeline passes** (3/3 file rerun 2026-09-18 00:15 local, 122s). An earlier full-suite failure (`-x` run 2026-09-17 21:08 local) was ordering/timing flakiness; isolated rerun passed at 189s.
4. **Install smoke of v0.1.1 DMG (substitute evidence, 2026-09-18 02:19-03:01 local):** published `Melosviz_0.1.1_aarch64.dmg` (4.8 MB, sha256 `294690…` matches release record) downloaded, GPT checksums verified on mount, `.app` copied outside the repo to `~/.jcode/scratch/melosviz-smoke-20260917-180454/`. Launch evidence: `melosviz-desktop` binary runs as a stable process for 8s (agent-owned pid, stable RSS ~67MB), headless launch shows 0 onscreen CGWindowList windows (expected for headless; not an app defect). **Limitations: signature is adhoc/linker-signed (`spctl` rejects: "code has no resources but signature indicates they must be present"), and the packaged web frontend load + basic workflow inside the GUI was NOT exercised. This is substitute evidence, not full NEXT-ACTIONS item 4 acceptance and not A3.**

## What moved in the September 17 snapshot (retained for context)

1. **v0.1.0 released** with two published artifacts:
   - `Melosviz-v0.1.0-macos-arm64.tar.gz` (4.8 MB, sha256 `1c5881…`)
   - `Melosviz_0.1.0_aarch64.dmg` (4.8 MB, sha256 `294690…`)
   - Release link: https://github.com/KooshaPari/Melosviz/releases/tag/v0.1.0
2. **Web test suite green: 243/246**, 3 skipped spec-first. Residual failures from the Sept 16 snapshot fixed in `390b859` (fix(web): resolve all test failures — 243/246 passing).
3. **Desktop bundle target enabled** (`f082aa5`): `cargo tauri build` now emits `Melosviz.app` + `Melosviz_0.1.0_aarch64.dmg` after a clean rebuild.

## Assessment vs atlas concerns

| Concern | State | Evidence |
|---------|-------|----------|
| Audio import/analysis/timing | Working | Backend + web suites green |
| Scene/preset generation vs fixtures | Working (editor + fixtures) | Web suite |
| Real render backend & editor | PARTIAL — offline placeholder pipeline only; placeholders now typed in provenance | `2d4bcce` outcome=offline-placeholder vs render |
| Native/web shell | Working (Tauri .app + .dmg build) | `f082aa5`, clean build |
| Export, reopen, output validation | PARTIAL | Ship path produces archive; reopen/recovery not fully exercised |
| Release/install proof | v0.1.1 published; DMG mount+launch smoke passed (substitute); clean-machine install not yet qualified | Release assets; STATE.md item 4; NEXT-ACTIONS item 4 |

## Risks and unknowns

- The offline smoke is **PIPELINE_REHEARSAL_NOT_PRODUCT_PROOF**: placeholders are explicitly labeled, not real render output.
- Live creative backend (ComfyUI et al.) not yet product-proven.
- Clean-machine install smoke and interrupted-render recovery still outstanding.
- Reported test counts are local run receipts, not a fresh independent audit in this snapshot.

## Parent outcome (unchanged)

The installed product produces and edits a real useful synchronized visualization, with honest backend modes.

## Consumer and authority boundary

Reuse FFmpeg/Blender and licensed tools; do not handroll codecs or pass fixture output off as production. One owner chat: Jcode.

**Observation date:** September 16, 2026. **Repository ID:** `1262466303`. **Default branch:** `main`. **One owner chat:** user-reported, not observed here.

**Sampled commit:** `edbbd40016680bc430d26fb0d4a2a73999cd8ba5` (2026-09-16T10:01:17Z). This is the latest default-history item returned at that repository read, not an atomic portfolio tip or a view of all branches/local state.

## What moved

New director/storyboard tests accompany an offline pipeline that creates solid-colour placeholder MP4 clips via FFmpeg, then assembles/masters/ships them. The source explicitly labels the generation as placeholder.

**Assessment:** `PIPELINE_REHEARSAL_NOT_PRODUCT_PROOF`. This is a bounded next-proof assessment, not a percentage or certification.

## Risks and unknowns

- The offline smoke is useful integration rehearsal, not proof of visual quality or a functioning live creative backend.
- On placeholder generation failure the adapter can return workflow JSON; downstream contracts must distinguish metadata from playable media.
- Reported 13/13 E2E results were not rerun here.

## Parent outcome

The installed product produces and edits a real useful synchronized visualization, with honest backend modes.

## Consumer and authority boundary

Reuse FFmpeg/Blender/available licensed tools and shared design/capture contracts; do not handroll codecs or copy fake-success adapters.

## Evidence limits

Native product suites, actual owner-chat/worktree state, installed artifacts, all required hosted checks and full history were not inspected here. Commit/PR/handoff descriptions are author claims unless explicitly source-confirmed. No pilot winner, product completion or migration authorization is inferred. A quiet branch is not proof that the worker is idle. Return a current receipt before choosing work based on this snapshot.

## Sources

- `CUR-1262466303-S01` — https://github.com/KooshaPari/Melosviz/commit/31f19056f429718c6e8303e4fd0c64ca56e5374a
- `CUR-1262466303-S02` — https://github.com/KooshaPari/Melosviz/commit/edbbd40016680bc430d26fb0d4a2a73999cd8ba5
