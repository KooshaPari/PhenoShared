# RC21 guide-generation runtime audit

This is a diagnostic candidate based on RC20. It does not claim to fix the observed browser stall.

## Source findings

- `public/mask-worker.js` loads ONNX Runtime Web 1.22.0 inside a dedicated browser Worker with `importScripts`, pins its WASM files to the matching CDN version, sets `numThreads=1` and `proxy=false`, and requests the WASM execution provider. Those settings do not introduce an ORT proxy Worker or a `SharedArrayBuffer` requirement. No source evidence justifies changing them.
- `public/masks.js` still performs browser main-thread work before and after Worker inference: crop canvas readback, RGB-to-tensor conversion, full-image mask composition, and `refine`/noise pruning. The observed “Subject crop prepared” marker precedes crop readback and conversion. A page that stalls at that marker might be stalled in main-thread work, Worker startup/download/compile/inference, or the browser rendering process; the current observations do not distinguish these.
- The ORT model is roughly 26 MB. RC20 verifies its SHA-256, reads a prepared shared cache when present, and can write a dedicated cache copy. Memory or storage pressure is possible but unmeasured; changing caching without an observed failing stage would be speculative.
- A solo camera rebuild also stalled browser DOM/layout inspection after the crop marker. Therefore reference pose and MODNet running concurrently is not required to reproduce the observed symptom.

## RC21 changes

- `public/mask-worker.js`: emits bounded stage markers for cache check, model byte read, integrity verification, cache write, and model ready. Existing model URL, digest, ORT configuration, and behavior remain the same.
- `public/masks.js`: marks main-thread crop ready, pixel read, tensor ready, Worker handoff, postprocess, and complete. The progress callback already accepted the optional stage field.
- Tests assert the prepared-cache load sequence and the main-thread handoff sequence.

These markers are short strings and never include photo pixels. The marker is useful only if the UI or QA log can be inspected before the renderer becomes unresponsive. Missing later markers identify a phase boundary, not necessarily the exact operation that failed. A browser process or GPU hang may stop both UI updates and logging.

## Verification

`node --check public/masks.js`, `node --check public/mask-worker.js`, and all `tests-reliability/*.test.cjs` pass locally. Tests use mocks; no real MODNet inference was run. Live guide generation remains unverified.
