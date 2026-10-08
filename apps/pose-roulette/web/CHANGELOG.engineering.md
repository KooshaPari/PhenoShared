# Pose Roulette — engineering change record

This file supports the product-facing CHANGELOG.md; it is not the default release announcement. Retrospective entries distinguish original implementation claims from later counterevidence. Historical test counts are historical reports, not tests rerun during this versioning task.

## Unreleased / remaining execution

- Native build admission, compilation, signing and physical installation remain open.
- Do not backport claims of working web deformation into native delivery status.
- Keep the full WBS/audit ledger and acceptance requirements; a version/changelog update earns no model-accuracy or product-readiness points.

## v0.7.1-rc.25 — 2026-10-08

Private QA candidate.

- Model selection, segmentation thresholds, inference deadlines and cache identities are unchanged.

### Evidence / provenance

- `tests-reliability/worker-generation-recovery.test.cjs`
- `tests-reliability/preparation-pause-idle.test.cjs`

## v0.7.1-rc.24 — 2026-10-08

Private QA candidate.

- Model selection, segmentation thresholds and inference deadlines are unchanged.

### Evidence / provenance

- `tests-reliability/anatomy-readiness.test.cjs`
- `tests-reliability/camera-mask-persistence.test.cjs`
- `tests-reliability/manual-mask-atomic-event.test.cjs`
- `tests-reliability/template-manifest.test.cjs`

## v0.7.1-rc.23 — 2026-10-07

Private QA candidate.

- No model, threshold or inference deadline changes.

### Evidence / provenance

- `tests-reliability/camera-mask-persistence.test.cjs`
- `tests-reliability/manual-mask-atomic-event.test.cjs`

## v0.7.1-rc.22 — 2026-10-07

Private QA candidate.

- Model flags, mask thresholds and independent mask fallback remain unchanged.

### Evidence / provenance

- `tests-reliability/pose-graphics.test.cjs`

## v0.7.1-rc.21 — 2026-10-07

Private QA candidate.

- No model flags, inference deadlines or mask-selection thresholds changed in this candidate.

### Evidence / provenance

- `tests-reliability/worker-lifecycle.test.cjs`
- `tests-reliability/prune-noise-bounds.test.cjs`
- `tests-reliability/deck-spin-roundtrip.test.cjs`
- `tests-reliability/runtime-phases.test.cjs`

## v0.7.1-rc.20 — 2026-10-07

Web release candidate.

- MODNet warmup has a separate 210-second bound. Model options and mask-selection policy remain unchanged. Shared worker cancellation is owner-qualified; valid imported/manual masks skip model warmup.

### Evidence / provenance

- `tests-reliability/coldstart.test.cjs`
- `tests-reliability/camera-generation.test.cjs`
- `tests-reliability/scheduler.test.cjs`

## v0.7.1-rc.19 — 2026-10-07

Web release candidate.

- Worker import/fileset/create/setOptions/detect/maskRead/close failures retain sanitized diagnostics. Reference errors persist through detail preparation and export. Cleanup diagnostics do not settle pending requests. Model options and mask selection are unchanged.

### Evidence / provenance

- `tests-reliability/pose-diagnostics.test.cjs`
- `tests-reliability/guide-status.test.cjs`
- `tests-reliability/scheduler.test.cjs`

## v0.7.1-rc.18 — 2026-10-07

Web release candidate.

- PosePreparation.remove now invalidates the revision, drops decoded/source/attempt state and queues, then cancels only matching active fast or detail work. Fast removal destroys its reference pose worker and cancels the mask worker; detail removal cancels only its mask worker. Twenty scheduler cases include owned fast, owned detail, unrelated queued removal and stale-result isolation.

### Evidence / provenance

- `tests-reliability/scheduler.test.cjs`
- `evidence-reliability/scheduler.json`
- `evidence-reliability/remove-active-release-20261007.json`

## v0.7.1-rc.17 — 2026-10-07

Web release candidate; deployed to existing Vercel site.

- Selection metadata stores normal/enhanced scores, uncapped scores, support, islands, bottom-edge and bottom-band occupancy, border runs, errors, winner, and final mask checks. It remains in ready preparation and its private deck export; no new public image data or selection rule is introduced. A real RC16 source blob at web HEAD 7c5c00be6b1183d0ed020b4319c1db3ad54b434d contained a literal truncation marker and failed JavaScript syntax, while the immutable RC16 masks asset matched canonical local source. Build preflight now rejects invalid canonical JavaScript before generating release assets. Core numerical suite has 33 cases: RC14 had 31 and RC15 added fragmented-bottom-contact and one-row-negative controls.
- Deployment dpl_2kmfs6kZT1ZiWPBywf4iTLcb1BDT reached READY from source 6e863ea1719d5489b696ab90a54dd599e189bc39. The existing live URL reported RC17 metadata and 16 versioned scripts. A separate manual deployment API request was rejected by the free daily quota; it did not prevent the Git webhook deployment.

### Evidence / provenance

- `tests-reliability/scheduler.test.cjs`
- `tests-reliability/export-selection.test.cjs`
- `tests-reliability/build-integrity.test.cjs`
- `evidence-reliability/candidate-selection-release-20261007.json`
- `evidence-reliability/source-integrity-20261007.json`
- `evidence-reliability/rc17-deployment-20261007.json`

## v0.7.1-rc.16 — 2026-10-07

Web release candidate; deployed to existing Vercel site.

- Retry eligibility is error/cancelled without a ready guide or ready-fast detail failure. The latter queues detail directly without invalidating the fast mask. A prior cached detail-failure warning remains recognizable.

### Evidence / provenance

- `tests-reliability/scheduler.test.cjs`
- `evidence-reliability/scheduler.json`
- `evidence-reliability/retry-incomplete-release-20261007.json`

## v0.7.1-rc.15 — 2026-10-07

Web release candidate; deployed to existing Vercel site.

- The existing coverage >18% and bounding box area >50% gates now accept either a sampled edge run >55%, or bottom-row foreground occupancy >40% with last-5%-of-rows occupancy >50%, each measured at alpha >=90. Score cap 0.58 enters the existing <0.62 enhanced retry. Offline scoring of the fresh RC14 saved mask: sampled bottom run 0.445, bottom row occupancy 0.4662, bottom band 0.5671, RC15 score 0.58 and risk true. This is a review heuristic, not an accuracy score.
- Live RC15 deployment dpl_J2seoeMKvhszQZJioPqtdZAq94Aj was READY from source 0e7266e232b4a36e91ed61baf41ee504e01d8b70. Initial navigation fetched 16 versioned scripts. Hard photo output remained the same mask bytes as RC12, zero confident joints. On a three-guide deck, the Retry incomplete action restarted all three ready guides because it used warning presence.

### Evidence / provenance

- `tests-reliability/core.test.cjs`
- `evidence-reliability/core.json`
- `evidence-reliability/fragmented-border-release-20261007.json`

## v0.7.1-rc.14 — 2026-10-07

Web release candidate; deployed to existing Vercel site.

- The bounded mask grid measures the longest foreground run on each image boundary. Coverage >18%, bounding box area >50% and edge run >55% cap shape consistency at 0.58; the existing <0.62 branch attempts enhanced inference. A persistent signal adds a review warning. Two synthetic adversarial cases and both saved actual model output masks were checked; this does not establish an accuracy metric.

### Evidence / provenance

- `tests-reliability/core.test.cjs`
- `evidence-reliability/core.json`
- `evidence-reliability/border-spill-release-20261007.json`

## v0.7.1-rc.13 — 2026-10-07

Web release candidate; deployed to existing Vercel site.

- Normalize anatomical weights using independently available core and body samples. Regression covers wrist-only support, unsupported wrist, low visibility/presence, off-image joints and contradictory measured torso. Android metadata reconciled to 0.5.8+10 source 15c26635745bcd4cc0607c7ff5ec5c4d4253164a; no fresh phone acceptance claimed.

### Evidence / provenance

- `tests-reliability/core.test.cjs`
- `evidence-reliability/core.json`
- `evidence-reliability/partial-anatomy-release-20261007.json`

## v0.7.1-rc.12 — 2026-10-04

Web release candidate; deployment evidence recorded separately.

- Shared masks.js landmark predicate now requires finite normalized in-image coordinates and finite visibility/presence in [0.35,1]. Six malformed/unmeasured evidence variants preserve exact mask-only score and connectivity. Twenty-eight L1 core cases and all eleven reliability files pass.

### Evidence / provenance

- `tests-reliability/core.test.cjs`
- `evidence-reliability/core.json`
- `evidence-reliability/mask-evidence-release-20261004.json`

## v0.7.1-rc.11 — 2026-10-04

Web release candidate; deployment evidence recorded separately.

- Registration Lock.update gates negative evidence by finite increasing observation timestamps before clearing state, and retains the watermark after a fresh miss. Twenty-three L1 registration cases and all eleven reliability files pass.

### Evidence / provenance

- `tests-v48/registration.test.cjs`
- `evidence-v48/registration-tests.json`
- `evidence-reliability/registration-order-release-20261004.json`

## v0.7.1-rc.10 — 2026-10-04

Web release candidate; deployment evidence recorded separately.

- Explicit persistenceWarning signal reaches the active camera before its existing-mask early return. Two actual-handler L2 regressions cover visible warning/no reload and unrelated or inactive camera isolation; scheduler asserts successful retry clears the signal. Eleven scheduler cases and all eleven reliability files pass.

### Evidence / provenance

- `tests-reliability/persistence-warning-ui.test.cjs`
- `tests-reliability/scheduler.test.cjs`
- `evidence-reliability/visible-cache-warning-release-20261004.json`

## v0.7.1-rc.9 — 2026-10-04

Web release candidate; deployment evidence recorded separately.

- 11 L2 preprocessing scheduler cases pass; all 10 reliability test files pass. No new model or target-device evidence.

### Evidence / provenance

- `tests-reliability/scheduler.test.cjs`
- `evidence-reliability/manual-cache-release-20261004.json`

## v0.7.1-rc.8 — 2026-10-04

Web release candidate; deployment evidence recorded separately.

- Three L2 regressions exercise the actual extracted template-pack handler with mocked browser media APIs.

### Evidence / provenance

- `tests-reliability/template-recovery.test.cjs`

## v0.7.1-rc.7 — 2026-10-04

Web release candidate; deployment evidence recorded separately.

- Ten L2 scheduler and twenty-two L1 registration cases pass; native lifecycle, tracking and candidate anchors are separately qualified. Native TPS rendering remains open.

### Evidence / provenance

- `tests-reliability/scheduler.test.cjs`
- `tests-v48/registration.test.cjs`
- `tests-reliability/recap-recovery.test.cjs`

## v0.7.1-rc.6 — 2026-10-04

Web release candidate; deployment evidence recorded separately.

- Semantic visibility requires finite confidence within the accepted range.
- Added missing-knee, invalid-confidence and occluded-wrist regressions.

### Evidence / provenance

- `tests-v4/semantics.test.cjs`

## v0.7.1-rc.5 — 2026-10-03

Web release candidate; deployment pending.

- Three L1 regressions cover invalid bounds, malformed output and unsampled nonfinite anchors.

### Evidence / provenance

- `tests-reliability/core.test.cjs`
- `tests-reliability/tps.test.cjs`

## v0.7.1-rc.4 — 2026-10-01

Web release candidate; phone acceptance pending.

- storageStatus assigns help for opening, failed and available storage on every update.
- L2 VM regression exercises actual function across startup, failure and recovery.

### Evidence / provenance

- `tests-reliability/storage-status.test.cjs`

## v0.7.1-rc.3 — 2026-10-01

Web release candidate; phone acceptance pending.

- Replay version comes from meta app-version; wiring assertion prevents hardcoded drift.
- Compared only authoritative top-level public/ archive members, excluding embedded v47src snapshots.

### Evidence / provenance

- `evidence-reliability/variant-reconciliation.json`
- `tests-reliability/wiring.test.cjs`

## v0.7.1-rc.2 — 2026-10-01

Web release candidate; phone acceptance pending.

- Real IndexedDB write watchdog aborts the transaction at 4 s; preparation cache wrapper settles at 5 s.
- New L2 regression reproduces indefinite queue before fix and passes after fix. Tests use mocked storage, not a physical device.

### Evidence / provenance

- `evidence-reliability/scheduler.json`
- `evidence-reliability/storage.json`

## v0.7.1-rc.1 — 2026-09-30

Source candidate; not deployed or device-qualified.

- Mask-only acceptance threshold and direction ambiguity behavior from v0.6.0 preserved; the v0.5.2 relaxed rough-shape threshold was not adopted.
- Model and device calibration gates remain open.
- Three-way reconciliation preserves v0.7.0 template exports; restores replay helpers and control removed on the parallel branch.

### Evidence / provenance

- `evidence-reliability/results.json`

## v0.7.0 — 2026-09-30

Web package.

- PoseRecap.create supports bounded timeline segments while preserving the full-recap path.
- Template pack renders 0–3150 ms, 3150–4450 ms and 4450–8200 ms windows with audio disabled.
- Web Share Level 2 is runtime capability-checked and falls back to individual downloads.

### Evidence / provenance

- `v0.7.0 template-pack Chromium smoke with real MediaRecorder encoding`
- `clean-original byte-preservation assertion`
- `11/11 template-pack checks`

## v0.6.0 — 2026-09-29

Web package.

- Native and web orientation-rescue work existed on parallel tracks; this entry does not claim native binary parity.

### Evidence / provenance

- `Canonical product changelog in PhenoApps pose-roulette/native`
- `manual-mask oracle reported approximately 68% shape lock for supplied reclining pair; standing negative approximately 46%`

## v0.5.2 — 2026-09-29

Web package.

- The private replay path is diagnostic evidence, not an external telemetry backend.

### Evidence / provenance

- `Canonical product changelog in PhenoApps pose-roulette/native`

## v0.5.1 — 2026-09-29

Web package.

- No perception/registration/scoring algorithm change.
- Diagnostic export is privacy-minimized and intentionally excludes image bytes and camera device/group IDs.
- Vendored upstream MIT thin-plate-spline 0.1.0 source as a local ES module; license retained and service-worker cached. No solver algorithm was newly designed for this patch.

### Evidence / provenance

- `v0.5.1 release-validation suite`
- `camera diagnostics DOM/static regression`
- `vendored thin-plate-spline 0.1.0 affine-reduction smoke test`

## v0.5.0 — 2026-09-29

Web package.

- Migration changes only presentation, release metadata, release-history tooling and packaging. Perception, scoring, registration and capture algorithms are unchanged from the preserved v5.0 web package.
- Preserve preprocessing schema token 4.9.0-human-aware-preprocess, model cache key and deck export schema 1. App version and data/model schema versions are separate namespaces.
- The former v5.0 TPS runtime remains an optional external module; this packaging pass does not certify it.

### Evidence / provenance

- `pose-roulette-v5.0-source.zip::RELEASE-v5.0.md`
- `pose-roulette-v5.0-vercel.zip`
- `conversation: current changelog/SemVer request`

## v4.9 — 2026-09-29

Web package.

- Bounded principal-axis deformation after rigid SHAPE registration. A candidate is used only if overlap improves; canonical and adapted overlap stay separate.
- Historical evidence: 18 registration and 20 capability-browser assertions with synthetic/mocked perception. No new execution claimed here.

### Evidence / provenance

- `pose-roulette-v4.9-source.zip::RELEASE-v4.9.md`
- `pose-roulette-v4.9-vercel.zip`

## v4.8 — 2026-09-29

Web package.

- Independent live Image Segmenter lane; rigid mask registration; capability-driven SEARCH/SHAPE/POSE.
- Audit identified early return on empty canonical landmarks. Counterexample repairs address empty-input, camera-roll and hidden-wrist semantics.
- Native source repairs were separate from the delivered web package; no native compilation or binary was established.

### Evidence / provenance

- `pose-roulette-v4.8-source.zip::RELEASE-v4.8.md`
- `pose-roulette-v4.8-vercel.zip`

## v4.7 — 2026-09-29

Web package.

- Parallel fast matte/pose lanes; human-support/component heuristics; enhanced ROI candidate selection; deterministic semantic/DOF scaffold.
- The 13 progress checks were source-string contracts, not end-to-end proof of inference liveness.
- Foundation Models/Gemini and direct GPT authorization work remained architecture/backlog, not implemented app access.

### Evidence / provenance

- `pose-roulette-v4.7-source.zip::README.md`
- `pose-roulette-v4.7-vercel.zip`
- `Pose-Roulette-Audit-and-Plan.zip::CURRENT-STATE-AND-NEXT.md`

## v4.6 checkpoint — 2026-09-29

Source checkpoint.

- Preserved as an unconfirmed-release checkpoint, not retroactively promoted to shipped. Original filenames and source annotations retained.

### Evidence / provenance

- `pose-roulette-v4.6/pose-roulette.html`
- `pose-roulette-v4.6/BACKLOG-ADDENDUM.md`
- `conversation: v4.6 implementation interval`

## v4.5 — 2026-09-29

Web package.

- Loading surface plus timeout/fallback attempts and ROI matting.
- Later audited as incomplete liveness evidence; report user failure as a regression, not a completed fix.

### Evidence / provenance

- `pose-roulette-v4.5-source.zip::README.md`
- `pose-roulette-v4.5-vercel.zip`
- `conversation: V45 gets stuck at 34% and permanently at 72%`

## v4.4 — 2026-09-29

Web package.

- Compact HUD and silhouette-signal color in web; native changes were separate source commits and not evidence of native delivery.

### Evidence / provenance

- `pose-roulette-v4.4-vercel.zip`
- `pose-roulette-v4.4-source.zip::public/coach.js`
- `conversation: bar popup is overwhelming`

## v4.3 — 2026-09-29

Web package.

- SEARCH/FRAME/POSE state checks, pose-mask consistency checks and spread-sensitive metrics.
- Treat model-mask/landmark agreement as correlated evidence, not independent proof of human presence.

### Evidence / provenance

- `pose-roulette-v4.3-source.zip::README.md`
- `pose-roulette-v4.3-vercel.zip`
- `conversation: v4.3 user feedback and demo recordings`

## v4.2 — 2026-09-29

Web package.

- Fast-first plus quality queue, priority requests and separate live/reference workers. Historical copied public README still said 1.3.0.

### Evidence / provenance

- `pose-roulette-v4.2-source.zip::README.md`
- `pose-roulette-v4.2-vercel.zip`

## v4.1 — 2026-09-29

Web package.

- README and some embedded version labels retained 1.3/4.0 values; the package label and executable modules, not copied README headings alone, identify this release.
- The public code contains upload preparation, coach and three recap templates. A report-only claim would understate that package, but a proven performance claim would overstate it.

### Evidence / provenance

- `pose-roulette-v4.1-vercel.zip::preprocess.js`
- `pose-roulette-v4.1-vercel.zip::coach.js`
- `pose-roulette-v4.1-vercel.zip::recap-art.js`

## v4.0 groundwork — 2026-09-29

Source checkpoint.

- Source version token 4.0.0-mpfull1-modnet7aaa survives in the v4.1 preparation module. No retroactive v4.0 Git tag or fabricated artifact.

### Evidence / provenance

- `pose-roulette-v4.1-vercel.zip::preprocess.js`
- `pose-roulette-v4.1-source.zip::patch_camera_v4.py`

## v3.0.1 — 2026-09-29

Web package · camera-era branch.

- Distinct archive, not declared byte-identical to v1.3. Preserve the three-part legacy name instead of inventing an arithmetic SemVer conversion.
- Historical recap evidence includes a real encoded synthetic clip; camera and neural inputs were simulated.

### Evidence / provenance

- `pose-roulette-v3.0.1-source.zip::README.md`
- `pose-roulette-v3.0.1-source.zip::docs/INTENT-AUDIT.md`
- `pose-roulette-v3.0.1-vercel.zip`

## camera v1.3 — 2026-09-29

Web package · camera-era branch.

- MODNet/ONNX path, local correction tools, byte-preserving still route and separate encoded recap.
- Legacy camera-v1.3 and v3.0.1 are overlapping development lineages; do not relabel them as one identical release.

### Evidence / provenance

- `pose-roulette-camera-v1.3-source.zip::README.md`
- `pose-roulette-camera-v1.3-vercel.zip`

## camera v1.2 — 2026-09-29

Source checkpoint · camera prototype.

- Camera prototype referenced both v1.2 and v2-style internal test filenames. Do not invent an independent public v2.x release from test names alone.

### Evidence / provenance

- `pose-camera-v1.2/README.md`
- `pose-camera-v1.2/pose-roulette.html`
- `pose-roulette-v3.0.1-source.zip::test-results/camera-v2-log.txt`

## v1.0.2 / Vercel drop — 2026-09-28

Web package.

- The recovered drop embeds app-version 1.0.2. Unversioned replacement artifacts are retained by filename/hash rather than assigned invented patch numbers.

### Evidence / provenance

- `pose-roulette-drop.zip::index.html`
- `pose-roulette-drop.zip::vercel.json`
- `conversation: Zero change. Vercel deploy?`

## Initial startup fixes — 2026-09-28

Web artifact.

- No dependable standalone semantic release number recovered for the fixed HTML artifact. Keep its exact filename and historical report.

### Evidence / provenance

- `pose-roulette-fixed.zip`
- `conversation: Add photo btn grayed out; Zero change`

## Initial release / v1.0 era — 2026-09-28

Web package.

- Original user-requested baseline. Files include standalone HTML, static site, optional Python development server and browser fixtures.
- Exact initial patch-level chronology is not recovered; do not fabricate v1.0.1/v1.1 tags to fill gaps.

### Evidence / provenance

- `pose-roulette-source.zip::pose-roulette/README.md`
- `pose-roulette.zip`
- `pose-roulette-v1.0.html`

## Audit constraints

The local evidence-versioning/history-provenance.json records checksums for every recoverable cited artifact and member. It does not infer historical publication times from the mounted file modification dates. Archive mutation is avoided: old ZIPs stay untouched; their hashes are recorded. Retrospective labels provide navigation, not fabricated release tags.

The previous v5.0 source contained a stale root build_web.py targeting a different local camera-v1.2 folder and an old 1.3.0 help label. The migration package archives that generator and uses the current public/ tree, a single VERSION file, and local release-note rendering. The model/processing cache version is deliberately unchanged.
