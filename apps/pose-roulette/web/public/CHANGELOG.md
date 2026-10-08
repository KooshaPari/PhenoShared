# Pose Roulette — What’s new

**Current release: v0.7.1-rc.25 · early-access web app**

Keep tracking retries and paused preparation under the current session. Earlier labels remain visible so saved ZIPs and old messages still make sense.

**How to read this history:** “Web package” means a downloadable web build existed, not that it was deployed, validated on both phones, or delivered as an APK/IPA. “Source checkpoint” is explicitly not a confirmed separate release. Earlier entries were reconstructed from preserved files, conversation records and subsequent audits; the camera-era numbering was inconsistent.

## Unreleased

Not released yet — tracked separately, no delivery date promised.

- Android physical-device installation and acceptance; signed iPhone IPA after owner resumes signing.
- Real-phone validation of matching, cutout quality, processing time and camera quality; remaining reliability work.
- Optional Snapchat effects/sharing, stronger remote segmentation and on-device semantic-model interpretation.
- Optional direct Instagram professional-account publishing remains permission/account-gated; verified native editor deep-link behavior is still open.

No date or feature-completion promise is implied by this section.

## [v0.7.1-rc.25] — 2026-10-08 — Keep tracking retries and paused preparation under the current session

**Availability:** Private QA candidate.

Tracking retries ignore retired-worker errors; blocked worker startup releases its frame; paused or hidden preparation stays paused before starting the next model step.

### Fixed

- Retired body and silhouette worker errors cannot cancel a newer tracking request.
- Blocked body-worker creation rejects asynchronously and closes its unused camera frame so retry remains available.
- Detail preparation rechecks pause and page visibility after its idle wait.

### Still open / qualification

- Controlled Worker and queue tests do not certify successful model inference, cutout accuracy or physical-camera acceptance.
- Actual WebGL body inference, difficult-reference joint coverage and attached-background cutout quality remain open.
- Production remains RC19; signed iOS installation is paused.

## [v0.7.1-rc.24] — 2026-10-08 — See observed anatomy and complete corrected guides

**Availability:** Private QA candidate.

Partial joints and observed image angles are explained; corrected guides wait for validation and exported packs describe their exact files.

### Added

- Coach detail shows observed reference/live elbow and knee angles with missing regions.
- Template manifest records ordered media filenames, sizes, checksums and clip metadata.

### Fixed

- Wide camera frames retain valid joints when measuring pose geometry.
- Guide readiness distinguishes partial and missing joint evidence.
- Mask editor waits for validated replacement and exposes session-only storage failures.

### Still open / qualification

- Synthetic/injected feature regressions do not certify successful model inference or physical-camera acceptance.
- New native renderer/export source requires compile and device checks.
- Production remains RC19.

## [v0.7.1-rc.23] — 2026-10-07 — Keep corrected masks with their original pose

**Availability:** Private QA candidate.

Stale manual saves cannot affect another pose, and invalid corrected masks do not replace the previous guide.

### Fixed

- Mask serialization checks pose, mask and session ownership before publishing a correction.
- Corrected masks are validated before canonical deck persistence.

### Still open / qualification

- Injected regression evidence only; actual-device editor acceptance remains open.
- Fresh guide inference and physical-phone E2E remain unaccepted.
- Production remains RC19.

## [v0.7.1-rc.22] — 2026-10-07 — Explain unavailable body-model graphics

**Availability:** Private QA candidate.

Body detection exits clearly when required graphics support is unavailable.

### Fixed

- Unavailable worker WebGL2 produces an actionable graphics diagnostic before model loading, releasing the job for retry.

### Still open / qualification

- Fresh actual-model guide generation is not accepted.
- Cloud browser WebGL2 context creation failed on main and worker.
- Physical-phone validation remains open; production remains RC19.

## [v0.7.1-rc.21] — 2026-10-07 — Recover guide retries and preserve recaps

**Availability:** Private QA candidate.

Guide worker failures release retry state; fragmented masks use bounded cleanup buffers; deck imports preserve the last spin.

### Fixed

- Worker transport failures clear pending jobs and permit immediate retry.
- Unreadable dedicated model cache falls back to prepared model files.
- Mask island cleanup uses typed buffers while preserving its keep rules.
- Export and empty-profile import preserve recap selection.

### Diagnostics

- Guide processing reports model, crop, inference and refinement phases.

### Still open / qualification

- Fresh actual-model generation and real-phone camera acceptance remain open.
- The original production deployment remains RC19.

## [v0.7.1-rc.20] — 2026-10-07 — Give guide models time to initialize

**Availability:** Web release candidate.

Model loading is separated from photo processing, and camera actions cancel only work they own.

### Fixed

- Prepared cutout-model files are reused by the matte worker after integrity verification.
- A bounded model-loading stage completes before shorter photo-inference deadlines start.
- Camera and preparation cancellation cannot stop another owner’s mask job.
- Guide generation and editing controls explain when the reference image is still loading.

### Still open / qualification

- The reported guide-generation failure is not accepted as fixed until a fresh actual-model journey completes.
- Live camera capture and physical Samsung/iPhone acceptance remain untested.

## [v0.7.1-rc.19] — 2026-10-07 — See which prepared guides need review

**Availability:** Web release candidate.

Prepared guides now show their limitations on the photo tile and in the preparation summary.

### Changed

- Guide labels identify missing reference joints and cutout edge risk without relying on hover text.
- Preparation totals distinguish processing completion from guides needing review.

### Added

- Private preparation exports retain bounded, sanitized body-model failure stages and stack locations for diagnosis.

### Still open / qualification

- These changes do not improve the demonstrated pavement cutout or zero-joint model results.
- Targeted UI and injected worker tests passed; actual-model and target-phone validation remain open. Deployment observations are recorded separately.

## [v0.7.1-rc.18] — 2026-10-07 — Removing a reference stops its active preparation

**Availability:** Web release candidate.

Deleting a reference now stops its own active body and mask work and clears its preparation status.

### Fixed

- Removing an active reference cancels its owned fast or detailed mask work.
- A removed reference cannot leave its name in the preparation status or publish a late result.

### Preserved

- Removing another queued reference does not interrupt the active one.

### Still open / qualification

- The observed browser timeout is not attributed to this defect; the removal race was identified in source and exercised in a mocked scheduler.
- No new actual-model, browser removal-flow, or target-phone acceptance is claimed. Deployment status is recorded separately.

## [v0.7.1-rc.17] — 2026-10-07 — See why a mask pass was selected

**Availability:** Web release candidate; deployed to existing Vercel site.

Private deck exports retain the normal and enhanced mask checks, any retry error, and the reason one pass was kept.

### Added

- The selected guide records the normal and enhanced pass results, edge measurements, retry errors and selection reason for later diagnosis.

### Fixed

- Release packaging rejects damaged JavaScript source before writing output files. A corrupted unversioned mask source is restored from the verified RC16 immutable script.

### Still open / qualification

- The rule for choosing a mask is unchanged. Equal capped scores can retain the normal pass even when uncapped scores differ.
- RC17 has not yet completed actual model rerun or phone acceptance. A manual Vercel deployment request hit the free daily quota, but the Git webhook deployed this source successfully.
- Deck exports contain private photos and mask data; share them intentionally.

## [v0.7.1-rc.16] — 2026-10-07 — Retry incomplete work without restarting ready guides

**Availability:** Web release candidate; deployed to existing Vercel site.

Retry incomplete now targets failed or cancelled references and detail failures that have a usable fast guide.

### Fixed

- A warning on a completed guide no longer makes it eligible for the bulk retry action.
- A failed detail pass can retry while the usable fast guide stays selected.

### Preserved

- Corrected masks stay in place when retrying other references.

### Still open / qualification

- The 14 scheduler cases use a Node VM and mocked canvas, models and storage; the new behavior still needs live browser and target-phone acceptance.
- The actual RC15 hard-photo cutout retained attached pavement after an enhanced attempt; this queue fix does not improve segmentation.
- Older saved ready-fast guides with a recognizable detail failure message are eligible for detail retry. Other finished warnings stay finished.

## [v0.7.1-rc.15] — 2026-10-07 — Fragmented image-edge masks also request review

**Availability:** Web release candidate; deployed to existing Vercel site.

Preparation can catch a broad, broken-up mask along the image bottom and request a closer look.

### Improved

- A fragmented but broad bottom-edge mask can trigger an enhanced crop attempt and a review warning.

### Preserved

- The signal never deletes masked pixels; you can inspect and correct the guide manually.

### Still open / qualification

- RC15 actual-model hard-photo inference detected edge risk (score 0.58) and ran an enhanced matte, yet selected the normal result with attached pavement; segmentation remains open.
- A deliberately cropped person or valid foreground along the bottom may trigger review. Attached background away from an edge can evade this check.
- Previously saved guides need manual reprocessing; no annotated ground truth or target-phone acceptance is available.

## [v0.7.1-rc.14] — 2026-10-07 — Broad image-edge masks request a closer look

**Availability:** Web release candidate; deployed to existing Vercel site.

When a large cutout runs across an image edge, preparation tries an enhanced pass and flags the guide for review.

### Improved

- A broad edge-contact signal can trigger one enhanced subject crop during preparation.
- If the chosen guide still meets the signal, the app asks you to inspect the mask for attached background.

### Preserved

- The app never removes masked pixels based on this signal alone; manual editing remains available.

### Still open / qualification

- A real RC12 mask with pavement attached to the person triggers the new signal in an offline check. RC14 enhanced inference and phone acceptance are not yet verified.
- A deliberately cropped subject may receive the same review warning. Background merged away from image edges remains undetected.
- Previously cached guides retain their saved preparation state until manually reprocessed; the preparation cache schema is unchanged.

## [v0.7.1-rc.13] — 2026-10-07 — Partial joints preserve useful silhouette evidence

**Availability:** Web release candidate; deployed to existing Vercel site.

A visible limb no longer causes unavailable torso landmarks to lower cutout quality.

### Fixed

- Mask scoring weights torso support only when torso landmarks were actually measured.

### Improved

- Measured unsupported joints still reduce quality; low-confidence and off-image joints remain neutral.

### Still open / qualification

- Numerical regression coverage; actual segmentation models and target-phone acceptance remain unqualified.

## [v0.7.1-rc.12] — 2026-10-04 — Uncertain joints leave useful silhouettes usable

**Availability:** Web release candidate; deployment evidence recorded separately.

Missing, invalid or off-image landmark confidence no longer changes mask quality scoring or protects stray mask islands.

### Fixed

- Mask scoring does not treat missing confidence as a confident joint.
- Invalid confidence or off-image landmarks cannot contribute anatomical support or protect noise.

### Improved

- A usable silhouette retains its mask-only quality score when skeleton evidence is unreliable.

### Still open / qualification

- Synthetic numerical regressions only; actual segmentation models, difficult-image quality and physical-phone acceptance remain unqualified.

## [v0.7.1-rc.11] — 2026-10-04 — Delayed detector misses cannot erase a newer shape lock

**Availability:** Web release candidate; deployment evidence recorded separately.

Tracking processes hits and misses in observation order so delayed results cannot undo newer alignment evidence.

### Fixed

- Late or duplicate misses cannot erase a newer SHAPE lock.
- After a fresh miss, older positive frames cannot restart lock acquisition.

### Improved

- Fresh evidence still requires three supporting observations before reacquiring alignment.

### Still open / qualification

- Numerical synthetic-mask evidence only; difficult real-image model inference and target-phone validation remain pending.

## [v0.7.1-rc.10] — 2026-10-04 — Save failures appear beside your active guide

**Availability:** Web release candidate; deployment evidence recorded separately.

A failed corrected-guide save now shows a warning immediately in the active camera, while keeping your existing guide.

### Fixed

- Corrected-guide save warnings appear even when the camera already displays a mask.

### Improved

- A successful edit retry clears the persistence warning without reloading or replacing the active guide.

### Still open / qualification

- L2 tests use mocked camera state and storage; actual browser/device failure recovery remains unqualified.

## [v0.7.1-rc.9] — 2026-10-04 — Corrected guides warn when saving fails

**Availability:** Web release candidate; deployment evidence recorded separately.

Your hand-corrected guide stays usable when storage fails, with a warning to save or retry before reloading.

### Fixed

- A failed or timed-out corrected-guide cache write now warns that the edit is available only for this session.

### Improved

- Corrected mask remains usable and its lifecycle ends ready-with-warning when saving fails.

### Still open / qualification

- Storage-failure regression uses mocked browser persistence; real device storage and target-phone acceptance remain unqualified.

## [v0.7.1-rc.8] — 2026-10-04 — Template exports cancel cleanly and can retry

**Availability:** Web release candidate; deployment evidence recorded separately.

Cancelling a template pack cannot publish stale clips or disrupt an immediate retry.

### Fixed

- Cancelled final clip cannot publish a completed-looking template pack.
- A prior export cannot change the progress, busy state or result of a newer attempt.
- Changing selected pose during export cannot mix old clips with a new reference.

### Improved

- Cancellation releases the export controls immediately so the user can retry.

### Still open / qualification

- Browser VM cancellation/retry cases are L2 mocks; actual encoder cancellation and physical-device behavior remain unqualified.

## [v0.7.1-rc.7] — 2026-10-04 — Corrected cutouts recover; mirrored joints align honestly

**Availability:** Web release candidate; deployment evidence recorded separately.

Manual mask preparation terminates with honest recovery; mirrored BODY fitting uses visible anatomical correspondence.

### Fixed

- Failed cached guide decoding can retry instead of reusing a rejected promise.
- Manual mask preparation has a bounded lifecycle, rejects superseded work and retains usable assets on replacement failure.
- Invalid joint confidence cannot produce a valid BODY transform.
- Mirrored registration qualifies the paired joint rather than the wrong same-index joint.

### Improved

- Recap cancellation interrupts stalled preparation and releases the export for retry.
- Failed, cancelled or timed-out recap image decoding can retry the same photo.

### Still open / qualification

- Numerical and mocked tests do not qualify difficult-image model accuracy or physical-phone acceptance.

## [v0.7.1-rc.6] — 2026-10-04 — Occluded joints stay uncertain

**Availability:** Web release candidate; deployment evidence recorded separately.

Stance can remain useful with hidden knees, while unmeasured knees and invalid joint confidence cannot become defining coaching handles.

### Fixed

- Missing knees are excluded from defining pose features even when visible ankles establish stance.
- Nonfinite or out-of-range joint confidence is rejected by the semantic layer.

### Improved

- Unknown knee geometry is explicit; open elbows remain useful when wrists are occluded.

### Still open / qualification

- Geometry fixtures are L1 evidence; difficult-reference model and physical-device calibration remain pending.

## [v0.7.1-rc.5] — 2026-10-03 — Adaptive guides reject invalid geometry

**Availability:** Web release candidate; deployment pending.

Rejects malformed mesh dimensions, anchors and nonfinite residuals so the guide falls back to rigid alignment.

### Fixed

- Invalid mesh inputs cannot pass safety checks through NaN comparisons.
- Malformed solver output and invalid anchor residuals are rejected.

### Still open / qualification

- Safety thresholds remain engineering defaults; model and physical-phone calibration are pending.

## [v0.7.1-rc.4] — 2026-10-01 — Storage help reflects recovery

**Availability:** Web release candidate; phone acceptance pending.

Clears stale storage warnings after storage becomes available or a later save succeeds.

### Fixed

- Help distinguishes startup storage checks from failure and clears the warning when storage recovers.

### Still open / qualification

- This fixes status presentation, not proof of physical-phone persistence.
- Native build and device acceptance remain separate.

## [v0.7.1-rc.3] — 2026-10-01 — Replay reports the release actually in use

**Availability:** Web release candidate; phone acceptance pending.

Keeps private diagnostic exports aligned with the running web release and records the source-variant reconciliation.

### Fixed

- Private replay files inherit the page release identity instead of reporting an older candidate.

### Verified in source

- All 35 public files from the supplied 0.5.2 archive remain represented: 16 byte-identical and 19 changed. All 34 from 0.6.0 remain represented: 15 identical and 19 changed. File presence is not functional acceptance.

### Still open / qualification

- The old v4.8 hosting-project name is a legacy label, not the deployed app version.
- Native milestone, actual model quality and physical-device acceptance remain open.

## [v0.7.1-rc.2] — 2026-10-01 — Preparation recovers from stalled browser storage

**Availability:** Web release candidate; phone acceptance pending.

Bounds browser-storage writes so cache failures cannot hold the reference queue indefinitely.

### Fixed

- Stalled IndexedDB writes abort after four seconds, letting later saves proceed.
- Preparation cache writes settle within five seconds; a usable guide survives with a cache warning.
- Removed a stale v4.9 label from the preparation panel.

### Deployment

- Canonical web source, release metadata and regression tests are kept together under apps/pose-roulette/web.

### Still open / qualification

- Model inference and physical-phone behavior have not been newly qualified. No APK or IPA is delivered.

## [v0.7.1-rc.1] — 2026-09-30 — Reliability candidate: processing and evidence safeguards

**Availability:** Source candidate; not deployed or device-qualified.

Reconciles the recovered v0.6.0 editor flow with selected v0.5.2 diagnostics and adds guarded processing, conservative tracking, and deformation rejection.

### Changed

- Processing jobs expose identity, generation, timestamps, hard deadlines and terminal states. Numerical ETA is withheld until calibrated.
- Tracking requires fresh, distinct observations and elapsed-time persistence. Stale results cannot authorize coaching.
- TPS meshes are checked before rendering and rejected to rigid alignment when unsafe.
- Reference-only rotation rescue maps image landmarks and masks back to original coordinates.
- Private replay includes a matched snapshot/mask pair and separately timestamped pose evidence.

### Still open / qualification

- Source candidate only; no actual-model or phone acceptance. Native builds remain blocked.

## [v0.7.0] — 2026-09-30 — Template-ready clips for Instagram / Edits

**Availability:** Web package.

After a shot, Pose Roulette can build separate silent clips for the actual spin, selected pose and final-photo hold so you can populate Instagram / Edits templates without cutting apart a flattened recap.

### Added

- An Instagram / Edits template pack with three ordered vertical clips: spin, selected pose and final-photo hold.
- The pack also includes the selected reference, untouched clean original, a small manifest, and the subject cutout when one exists.
- A multi-file Share to editor action uses the phone share sheet when supported; individual Save links remain the fallback.

### Kept separate on purpose

- Template clips are silent. Choose licensed music and the actual template inside Instagram / Edits.
- The clean original remains separate and byte-preserving.
- The normal one-file recap remains available.

### Still open / qualification

- Editor handoff is not proof of a published Instagram post.
- No promise of automatic arbitrary template-slot injection.
- Clip rendering requires MediaRecorder/canvas support and target-phone timing is still unaccepted.
- APK/IPA and direct professional-account publishing remain open.

## [v0.6.0] — 2026-09-29 — Strong sideways silhouettes can keep aligning

**Availability:** Web package.

Mask-only matching was relaxed for strong sideways/reclining silhouettes so orientation ambiguity can remain an explicit approximate shape lock instead of collapsing to WAIT.

### Improved

- Strong mask-only matches can remain a SHAPE? lock when head/feet direction is ambiguous.
- Uncertainty remains explicit and does not become an anatomical score.

### Still open / qualification

- Production neural segmentation on the supplied cases remained open.
- Physical iPhone/Pixel validation and APK/IPA delivery remained open.

## [v0.5.2] — 2026-09-29 — Export the exact camera failure instead of describing it

**Availability:** Web package.

Added an explicit private local replay export for reproducible camera/perception failures while native preprocessing source began pose and cutout lanes together.

### Added

- Private replay export after explicit confirmation; downloaded locally and never uploaded automatically.

### Improved

- Native reference preprocessing source starts pose and cutout lanes together.

### Still open / qualification

- No segmentation or pose-accuracy improvement was claimed.
- Native compilation, APK/IPA and target-phone validation remained open.

## [v0.5.1] — 2026-09-29 — Better diagnostics when something gets stuck

**Availability:** Web package.

This patch makes troubleshooting bad camera/preparation sessions easier and removes the guide warp’s camera-time CDN dependency without changing pose-scoring logic.

### Improved

- Camera diagnostics now download as a JSON file as well as copying when clipboard access is available.
- Diagnostics include preprocessing readiness/stages, tracking state, TPS availability, visibility/online state and safe camera settings without images or camera/device IDs.
- The optional articulated guide warp is bundled with the app instead of being fetched from a CDN when the camera needs it, so an offline/blocked CDN no longer disables that refinement path.

### Release hygiene

- All visible app-version stamps move together under SemVer; the deck and AI preparation-cache identifiers remain unchanged.

### Still open / qualification

- This patch does not claim a segmentation, grading, camera-quality or speed improvement.
- APK/IPA and target-phone acceptance remain open.
- The bundled TPS path is still experimental and still requires real iPhone/Pixel performance and deformation-quality acceptance.

## [v0.5.0] — 2026-09-29 — A clearer release history; more flexible pose guides

**Availability:** Web package.

The current v5.0 app now has its first SemVer-labelled package. This pass makes the version and its changes easy to find; it does not claim a new camera or matching improvement.

### Added now

- A product-facing What’s new page with the history back to the original wheel app.
- One consistent v0.5.0 label in the app, help, diagnostic export and update cache.
- A separate engineering record, old-to-new version lookup, and a clear distinction between available features and unfinished work.

### Carried forward from v5.0

- When the app can locate enough body joints, the pose guide can bend a little around a near match instead of behaving only like a rigid stencil.
- When only a silhouette is available, the simpler outline-alignment mode stays available.
- Guide adjustment remains separate from how closely the pose matches the original reference; taking a clean photo does not require the adjustment feature.

### Upgrade note

- Use the same Vercel address and browser to retain your existing local deck. This rename does not change the deck format or request reprocessing of prepared references.
- Keep earlier ZIPs under their original names. v0.5.0 is a new, documented migration package, not a silent replacement of an old file.

### Still open / qualification

- Still an early-access web app. APK and IPA files have not been delivered.
- Real iPhone/Pixel accuracy, camera quality and speed remain unverified. The newest articulated guide also still needs real-device loading and rendering checks.
- This release-history update does not resolve the remaining segmentation, stalled-processing, or difficult-pose acceptance work by itself.

## [v4.9] — 2026-09-29 — The guide can meet a near-matching silhouette partway

**Availability:** Web package.

After finding a similar outline, the guide gained a small amount of shape adjustment rather than only moving and rotating.

### Improved

- A broadly similar silhouette can widen or narrow slightly to make it easier to line up.
- How much the guide adapts and how closely the original pose matches are kept separate. Automatic alignment can be switched off.

### Still open / qualification

- This was a small whole-shape adjustment, not independent bending of every limb.
- Real-phone matching quality was not established by the automated checks.

## [v4.8] — 2026-09-29 — A good cutout no longer has to wait for a perfect skeleton

**Availability:** Web package.

A prepared reference outline gained a way to align to the camera even when the app could not locate all reference joints.

### Added

- Approximate silhouette alignment that can move, turn and resize the guide before detailed pose coaching.
- Clearer separation between searching for a person, finding an approximate shape, and having enough information to grade a pose.

### Improved

- Missing joint information no longer deliberately stops every live-alignment attempt.
- Loading, cancellation and retry behavior received a more substantial behavioral test pass.

### Still open / qualification

- Silhouette alignment is approximate; it is not an anatomical-accuracy score.
- Real model behavior on the two target phones was still open. The older integrated coaching test had not completed successfully.

## [v4.7] — 2026-09-29 — A faster start and more selective cleanup for difficult photos

**Availability:** Web package.

Cutout preparation was separated from body-point detection, and difficult references gained a more selective recovery pass.

### Improved

- Cutout and body-point preparation start independently so a slow body detector need not delay the first cutout.
- Difficult references can receive a person-focused crop and a restrained enhancement retry without changing the stored reference.
- Small background fragments receive additional checks before being kept as part of the guide.

### Added

- Early pose descriptions to distinguish important pose features from adjustable details.

### Still open / qualification

- The accepted cutout could still be blocked from live matching by missing reference joints; the next release targeted that gap.
- Gallery-level cutout quality and real-phone timing were not demonstrated.
- Early pose descriptions made incorrect assumptions about empty inputs, camera rotation and hidden hands; they were revised later.

## [v4.6 checkpoint] — 2026-09-29 — Adaptive-guide work between the public drops

**Availability:** Source checkpoint.

An intermediate source stage explored adapting the displayed outline within limits while keeping the original pose as the target.

### In development

- Bounded shape adjustment and follow-on processing work were explored before the next bundled release.

### Still open / qualification

- A separate delivered v4.6 installation package is not confirmed in the recovered record.
- The copied README retained older version headings. This checkpoint is not presented as a verified release or a working native warp.

## [v4.5] — 2026-09-29 — Visible preparation instead of a half-finished guide

**Availability:** Web package.

Camera entry gained a preparation screen, and reference processing gained stages, progress estimates and escape routes.

### Added

- A loading treatment while the selected cutout is not ready, rather than showing the whole photo as a translucent stand-in.
- Stage, percentage and estimated-time messaging, plus Retry, Continue without guide and System Camera options.

### Improved

- Preparation gained time limits and a person-focused crop intended to help small subjects in large scenes.

### Still open / qualification

- You subsequently reported that progress could stick at 34% and 72%. This release did not conclusively fix the hanging-processing problem.
- Later work replaced nominal progress with more explicit task states. Early green source checks were insufficient evidence of completion.

## [v4.4] — 2026-09-29 — Less scoreboard, more room for the photo

**Availability:** Web package.

The camera’s large grading panel was reduced so the guide and subject could take priority.

### Improved

- Primary feedback moved toward outline color and a smaller bottom indicator.
- Minimal mode reduced the extra display; detailed skeleton feedback stayed in Coach mode.

### Still open / qualification

- This changed the presentation, not the underlying reliability of matching or cutout preparation.
- Physical-device acceptance of the revised layout was still pending.

## [v4.3] — 2026-09-29 — More attention to wide poses and missing people

**Availability:** Web package.

The grader gained stronger checks before showing a number and more attention to arm and leg spread.

### Improved

- The app distinguishes looking for a person, needing more body in frame, and having enough information to compare a pose.
- Wider or narrower arms and stance became explicit differences, with corresponding coaching hints.

### Still open / qualification

- You liked this version overall, but the grading popup was intrusive.
- Later recordings showed unfinished processing, and the hard reference/recreation case still failed to give useful matching feedback.
- Automated synthetic tests did not establish reliable scenery rejection or difficult-pose accuracy on the phones.

## [v4.2] — 2026-09-29 — Keep using the app while references prepare

**Availability:** Web package.

A fast first guide and a slower detail pass replaced the expectation that everything must finish before use.

### Improved

- Reference preparation starts as images are accepted, with higher-quality detail intended to arrive later.
- The wheel and camera can remain usable during preparation; the selected reference can get priority.

### Still open / qualification

- This was an architectural change, not a measured five-second guarantee.
- Later reports of apparent stalls meant processing reliability remained open.

## [v4.1] — 2026-09-29 — Prepared references, live coaching and livelier recaps

**Availability:** Web package.

This bundled release combined automatic reference preparation with a live pose coach and more stylized recap choices.

### Added

- Upload-time preparation and saved guide assets for later pose selection.
- A live fit display, skeleton feedback and simple movement hints.
- Snap, Editorial and Chaos recap styles for a more playful spin-to-photo edit.

### Still open / qualification

- You reported that this version finished processing, but the cutouts could be much worse than gallery subject selection.
- Preparation and grading still needed real-world reliability work.

## [v4.0 groundwork] — 2026-09-29 — Preparation and coaching take shape

**Availability:** Source checkpoint.

The new preparation, grading and short-form recap work was assembled before the v4.1 package.

### In development

- Reference preparation, live body comparison and recap styling were brought together.

### Still open / qualification

- The recovered record does not establish a separate v4.0 release package; v4.1 is the confirmed bundled drop for this work.

## [v3.0.1] — 2026-09-29 — Focus on the subject; optionally keep the story of the shot

**Availability:** Web package · camera-era branch.

An alternate camera-era bundle added the subject-focus treatment and an optional spin-to-finished-photo recap.

### Added

- Dim and mildly blur outside the pose guide while keeping the target area clear.
- Attach the finished photo from your normal Camera app and optionally make a separate recap.
- Local cutout refinement and manual mask corrections.

### Still open / qualification

- This and the v1.3 camera bundle overlap. Their legacy numbers were not a dependable linear upgrade sequence.
- No native binaries or proof of stock-camera quality came with this bundle.

*History note: Camera-era relative order is not asserted from numeric labels.*

## [camera v1.3] — 2026-09-29 — A more editable guide and a separate recap

**Availability:** Web package · camera-era branch.

The camera release added a softer cutout workflow, stronger manual corrections and a separate spin-to-photo video.

### Improved

- Cutout coverage, softness, crop, brush and trace controls made difficult guides more editable.
- Outside dimming and blur could be adjusted independently.

### Added

- An optional recap that keeps the chosen reference associated with the finished photo and leaves the original unchanged.

### Still open / qualification

- The mask model and camera behavior were not validated on the two physical phones.
- Keep the original camera-v1.3 filenames when looking up this release; it is not evidence of native version 1.3.

*History note: Camera-era ordering uncertainty retained.*

## [camera v1.2] — 2026-09-29 — Take the photo with a guide in view

**Availability:** Source checkpoint · camera prototype.

The original reference-only flow expanded into an embedded camera with pose overlays.

### Added

- Take photo with this pose, adjustable reference/outline/cutout views, mirroring, rotation, size, grid and timer controls.
- A clean-photo review and a system-camera route when the browser camera is not enough.

### Still open / qualification

- A v1.2 source/README survives, but a separate v1.2-named delivery ZIP is not confirmed in this reconstruction.
- Matching the stock camera’s processing or resolution was not demonstrated.

## [v1.0.2 / Vercel drop] — 2026-09-28 — A phone-friendly link instead of a file preview

**Availability:** Web package.

The wheel app gained a static-hosting package and a visible startup state to make opening it on the phone less confusing.

### Improved

- A Vercel-ready package provided a browser-hosted route rather than relying on an HTML attachment viewer.
- Version/startup messaging made it easier to tell when the app had not actually started.

### Still open / qualification

- This was still the wheel/reference app, not an embedded camera release.
- Packaging the website was not proof of a successful deployment or phone storage behavior.

## [Initial startup fixes] — 2026-09-28 — Make Add photos available instead of waiting indefinitely

**Availability:** Web artifact.

Early updates targeted the disabled Add photos control and startup behavior.

### Changed

- Image picking and startup were adjusted so storage initialization was not supposed to keep the app unusable.

### Still open / qualification

- You initially reported no visible improvement. These are recorded as attempted startup repairs, not blanket proof that the phone issue was fixed.

## [Initial release / v1.0 era] — 2026-09-28 — Upload a pose deck, spin, take the shot your way

**Availability:** Web package.

The first app did the original job: choose from your own reference photos and take the finished photo in your normal Camera app.

### Added

- Multiple reference photos, a wheel that selects one, and no-repeat rounds.
- A full reference view with mirroring, plus local deck storage and export/import.
- A small static website with no account or photo-upload backend.

### Still open / qualification

- There was no embedded camera, automatic cutout, live grader or recap in this original scope.
- Local decks were not a cloud backup. Early phone startup problems were addressed in later updates.

## Historical gaps and naming

The initial wheel, startup fix and Vercel drop are included. A v1.2 camera prototype survives, followed by overlapping camera-v1.3 and v3.0.1 bundles. The record does not justify inventing separate v1.1, v2.x, v4.0 or v4.6 public releases. Source-only checkpoints are retained where evidence exists.

Legacy labels are not retroactive SemVer promises. The version number is not a completion percentage. APK/IPA, social integrations and real-device validation stay open until separately evidenced.

The [engineering record](CHANGELOG.engineering.md) retains source references, the [versioning policy](VERSIONING.md) defines future numbering, and [release-chat template](releases/CHAT-RELEASE-TEMPLATE.md) defines the product-facing update format.
