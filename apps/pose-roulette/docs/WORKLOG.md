# Pose Roulette work log

## 2026-09-28 — initial wheel
Built local photo-deck, wheel, no-repeat flow, and preserved the external Camera-app baseline.

## 2026-09-29 — integrated camera / guide
Added clean embedded still capture, focus-window dim/blur, local cutout editing, and optional spin → pose → final-photo recap.

## v4.2 — fast-first preprocessing
Split fast guide from background quality refinement; allowed wheel/camera use while processing continued; selected unfinished reference gets priority.

## v4.3 — grading
Added SEARCH/FRAME/MATCH gating, scenery rejection logic, and spread-sensitive pose comparisons.

## v4.4 — compact coach
Moved primary grading signal into the silhouette/outline and reduced the default HUD.

## Native / CI
Native Flutter source, Android/iOS platform bridges, pose analysis, matting hooks, and recap renderers exist under apps/pose-roulette. PR #172 carries the isolated default-branch build workflow. Current GitHub-hosted job failure occurs before runner allocation; no APK/IPA has been produced yet.

## 2026-09-29 demo-video audit → v4.5
Reviewed four real screen recordings. Confirmed indefinite-looking v4.3 preparation, misleading raw translucent guide on camera entry, and insufficient progress information. v4.5 added stage/%/ETA, inference deadlines, person-centric web matting ROI, and a proper camera preparation loading surface.

## v4.7 — human-aware preprocessing / semantics
Parallelized quick matte and pose-model startup so body-model warmup no longer gates a usable cutout. Added adaptive preprocessing retry, human-shaped mask validation/noise pruning, deterministic pose semantics/DOF profile, and device-intelligence architecture. Native source now persists semantic pose profiles.

## v4.8 — timeout leak fix + low-resolution contrast rescue
Found a concrete liveness bug: the outer quick-matte/enhanced-matte timeout could win while the mask worker remained alive and marked pending, causing later quality passes to collide with an invisible in-flight job. v4.8 explicitly cancels the worker when those outer deadlines fire.

Added an instant low-resolution/background-contrast rescue candidate. It estimates the background from the subject ROI border, builds a conservative foreground candidate, refines it against the original image, then runs the same human-shape validator/noise pruning. It can replace the neural candidate only when validation materially improves. This targets references like the supplied tiny black-clothes-on-gray image without globally forcing threshold segmentation.

Regression evidence:
- 8/8 new v4.8 liveness/rescue source regressions
- 27/27 pose/adaptive-guide tests
- semantic pose/DOF fixture passes
- 13/13 preprocessing/progress/loading regressions
- 6/6 startup/storage regressions

These are source/static/synthetic checks. Real Safari/Vercel segmentation quality remains open.

## Open
- Real Vercel/iPhone v4.8 validation on supplied hard references
- Gallery-quality segmentation benchmark against native subject-lift behavior
- Full skeleton-cage adaptive deformation (current native/web width adaptation is bounded but not full articulated mesh warping)
- Hosted build admission / APK / IPA
- Physical-device camera/perception acceptance
- Apple Foundation Models / Android Gemini Nano optional semantic adapters
- IG/Snap optional integrations


## 2026-09-30 · v0.5.2 rough-shape recovery and reproducible diagnostics

- Web package adds a tentative ROUGH SHAPE registration tier for difficult near matches. It remains non-anatomical and is gated by shape plausibility.
- A manual silhouette oracle derived from the supplied reference/recreation pair reaches tentative lock at 45% rigid / 46% adapted overlap; source image bytes are intentionally excluded from the fixture.
- Added explicit consent-gated private replay export with downscaled frame, reference/live masks, landmarks and alignment state. Normal diagnostics remain image-free.
- Added optional model-file warm/cache path with real transfer-byte progress when available.
- Native source version metadata aligned to 0.5.2; no APK/IPA claim.
- GitHub self-hosted probes for [self-hosted, heavy, home] and [self-hosted, podman, wsl2, fedora44] are accepted but remain queued. This indicates workflow parsing/admission succeeded but no matching online runner has executed either job.

Next: physical Safari/Chrome validation, then actual native compile once a runner path executes.

## 2026-10-04 · v0.5.7 tracking recovery and candidate-warp guard

- Negative live pose evidence now requires three fresh, ordered pose frames before BODY coaching resumes. SHAPE likewise requires three new mask frames after a negative mask; a separately qualified mask remains useful while pose recovers.
- Candidate anatomical guide anchors reject limb-direction changes over 30 degrees, even when displacement and bone-length limits would otherwise pass. The active native renderer remains rigid, so this gate does not claim native TPS mesh validation.
- Added six focused Flutter regressions. Hosted execution and Android build evidence are recorded separately; phone/model acceptance remains open.

## 2026-10-04 · v0.5.8 deck mask persistence

- Persist the selected manual or refined mask filename in deck metadata so a restart restores the actual guide asset instead of assuming the legacy fixed filename.
- Resolve only pose-owned PNG filenames within deck storage; missing paths and symlinks outside that directory are rejected. Legacy `masked: true` records without a path retain fixed-name compatibility.
- Added five real filesystem save/reload regressions, including queued writes and symlink containment. Hosted Dart execution and Android compilation are pending; device acceptance remains open.


## 2026-10-04 · v0.5.8+9 manual-mask terminal durability

A manual mask is a candidate until its first deck snapshot completes. Timeout, cancellation, or failed persistence now restores the previous path synchronously before writing bounded terminal metadata. Serialized deck writes place that compensating terminal snapshot after an already-queued candidate save. Late attempts cannot roll back a newer job or a confirmed guide. Added four filesystem/state regressions. Candidate anatomical adaptation also rejects >30° local limb-direction changes and falls back to rigid alignment. Hosted Flutter execution is required; local Flutter/Dart is unavailable. No model or device acceptance is claimed.
