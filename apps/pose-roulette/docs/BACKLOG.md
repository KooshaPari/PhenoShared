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

## R59 — Adaptive segmentation preconditioning
For suspicious references only, derive temporary inference candidates with subject ROI, superscaling, bounded contrast/brightness normalization, mild desaturation, restrained sharpening/denoise, and low-resolution contrast rescue. The original/reference bytes never change.

## R60 — Human-shape noise validation
Candidate masks must be checked against visible body/core landmarks, coverage, connected components and chosen-person consistency. Unsupported scenic islands are removed; plausible limb fragments remain.

## R61 — Canonical pose semantics and DOF
Compile deterministic posture/arm/leg family, critical joints, angles/spans and hard freedom limits from the measured skeleton. This state feeds grading and bounded guide adaptation.

## R62 — Optional on-device semantic interpreter
Evaluate Apple Foundation Models and Android Gemini Nano/AICore as an advisory semantic layer over canonical geometry/reference imagery. They may describe ambiguity and prioritize joints, but do not own pixel segmentation, measured landmarks or match truth.

## R63 — Explicit external-provider authorization boundary
A user's ChatGPT connection inside Apple Intelligence/Siri/Writing Tools is not assumed to expose an API credential to Pose Roulette. Any direct GPT/provider integration is separately authorized and optional.

## Current critical path
1. Real Safari/Vercel validation of v4.8 liveness + supplied hard references.
2. Gallery-quality segmentation benchmark and native subject-selection paths.
3. Complete articulated bounded adaptive guide beyond current width-only adaptation.
4. Resolve hosted-runner admission and produce actual APK/IPA.
5. Physical camera/perception acceptance.
6. Runtime-gated Apple Foundation Models / Android Gemini Nano semantic adapters.
7. IG template/post handoff and optional Snap qualification.
