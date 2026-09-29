# Pose Roulette backlog addendum

## R53 — Bounded adaptive pose guide
Maintain an immutable canonical reference. When the live pose belongs to the same pose family, deform only the displayed matte/skeleton toward the live body within anatomical budgets. Grade against the canonical pose, track adaptation magnitude separately, and stop adapting once meaningful deviation exceeds the envelope.

## R54 — Processing observability
Any action expected to exceed roughly 500 ms must expose an understandable stage, progress/sub-progress where possible, elapsed/ETA, queue state, and actionable retry/fallback.

## R55 — Honest blocking-state design
When camera guidance genuinely waits on preprocessing, show a polished loading/skeleton/progress/ETA surface or the finished cutout. Never present a raw translucent reference as a completed guide.

## R56 — Gallery-quality subject segmentation target
Benchmark difficult references against current native gallery subject-selection expectations. Prefer native iOS/Android subject segmentation; web uses person-centric crops, progressive quality, correction tools, and optional heavier refinement.

## R57 — Processing liveness and deadlines
No reference may remain indefinitely queued/working. Every inference has a deadline, cancellation/restart path, terminal/fallback state, and stale-result protection. Failed quality upgrades never invalidate an already usable fast guide.

## R58 — Real demo recordings are acceptance fixtures
User-supplied recordings are regression evidence for loading, blocking-state, liveness, segmentation quality, camera transitions, and grading UI. Mocked tests alone cannot close these requirements.

## Current critical path
1. Validate v4.5 on deployed Safari / target iPhone.
2. Real segmentation benchmark and person-centric refinement.
3. Bounded adaptive canonical guide.
4. Resolve hosted-runner admission and produce real APK/IPA.
5. Physical camera/device acceptance.
6. IG template/post handoff and optional Snap qualification.
