# RC20 local guide cold-start candidate

This is a local candidate based on RC19. It has not been built, deployed or run against a real browser model. The observed “can’t generate guide” report is still open.

## Evidence and scope

The short-timeout path predates RC19: web-audit, RC16 and RC18 all run quick matting under a 9-second outer deadline, detail matting under 24 seconds, and a 20-second fast worker timer. Those callers terminate the mask worker on timeout. In contrast, the MODNet worker permits up to 180 seconds for its 25.9 MB model fetch, then must hash and create an ONNX session. A cold start longer than 9 seconds can therefore be killed and retried cold. The “Prepare AI” cache uses `pose-roulette-ai-assets-4.8`, while the MODNet worker previously read only `pose-roulette-ai-modnet-1`; a completed asset preparation did not guarantee a worker cache hit. The two recovered photos did complete earlier actual-model preparation, so these are verified vulnerabilities, not proof of the current browser failure.

The solo camera MODNet rebuild also stalled after “Subject crop prepared,” with no simultaneous reference-pose preparation. Concurrent pose loading is therefore not a sufficient explanation for this observed stall. The source currently lacks enough live stage data to distinguish download, hash, compile, inference and mask read in that run.

## Candidate changes

- `PoseMasks.warm()` loads and verifies the MODNet model in a separate, bounded phase before a fast or detail inference deadline begins. A successful warm keeps the same worker and session for inference. Camera direct inference also warms automatically.
- The worker can read the prepared-asset cache, verifies the SHA-256 before use, and evicts only the pinned MODNet URL from both caches if invalid. It emits stage values for runtime, download/cache read, integrity, compile, inference and mask read.
- Reference preparation warms outside its 18-second fast and 52-second quality inference deadlines. Its active job remains owned during warm, so removing or cancelling that reference can terminate its work. Manual/imported masks skip model loading.
- Pending mask operations carry an owner. Reference cancellation cannot terminate a camera operation and camera cancellation cannot terminate reference preparation. Cross-owner busy use rejects explicitly; idle cancellation preserves a warm session. The camera source must pass `{owner:'camera'}` and `cancel('camera')` when integrated.
- Timers distinguish model-loading timeout from inference timeout. Per-photo preparation keeps a bounded `modelFailure` stage and message. Model options, mask scoring and selection remain unchanged.

## Verification and limits

`node tests-reliability/coldstart.test.cjs` passes warm coalescing, owner isolation, valid prepared-cache reuse and corrupt-cache eviction with mocked workers. `node tests-reliability/scheduler.test.cjs` passes 24 mocked scheduler cases, including a cold load that exceeds the old 9-second and 24-second limits and a corrected mask that skips warm. Syntax checks pass for all three changed source files. These are L2 tests. Actual model processing, phone responsiveness and live guide generation remain unverified.
