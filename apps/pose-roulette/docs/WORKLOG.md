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
Reviewed four real screen recordings. Confirmed indefinite-looking v4.3 preparation, misleading raw translucent guide on camera entry, and insufficient progress information. v4.5 adds stage/%/ETA, inference deadlines, person-centric web matting ROI, and a proper camera preparation loading surface.

## Open
- Real Vercel/iPhone v4.5 validation
- Gallery-quality segmentation benchmark
- Bounded adaptive canonical guide
- Hosted build admission / APK / IPA
- Physical-device camera/perception acceptance
- IG/Snap optional integrations
