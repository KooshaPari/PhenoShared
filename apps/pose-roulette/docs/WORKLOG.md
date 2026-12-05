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
