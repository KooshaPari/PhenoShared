# Instrument qualification receipt — O17 (2026-10-30)

Obligation: **O17 — Independent task verifiers and instrument qualification**
Closure oracle (positive): verifier observes task truth outside candidate output and passes independent positive/negative controls.
Closure oracle (negative): wrong result/fixture/account/target, forged success and no-op task rejected.

## What is evidenced

### The kit-input manifest verifier (`scripts/verify_kit_manifest.py`)

Instrument: `scripts/verify_kit_manifest.py`. Guards the kit's immutable input manifest
(`kit-input-manifest-20261029.tsv`, 1,120 entries).

Proven controls (real kit, observed 2026-10-28/29):

| Control | Expected | Observed |
|---|---|---|
| Real pair (kit root + manifest) | MATCH | MATCH |
| Corrupted digest | DRIFT | DRIFT |
| Altered symlink target | DRIFT | DRIFT |
| Recorded-but-absent path | DRIFT | DRIFT |
| `__pycache__` present on one side only | invisible on both sides | no false drift |

Re-verified after two host failures (WSL I/O errors, D: at 8.5 MB free) with
zero drift across 1,120 entries. Manifest SHA re-checked post-recovery: no drift.

Regression guard: `tests/test_verify_kit_manifest.py` (14 tests) runs the verifier
on synthetic trees in a tmp dir, no kit/network/host required, so it is CI-runnable.
Each negative case asserts the *specific counter* that fired, not merely a nonzero
exit, so a weakening edit that fires the wrong check still fails.

### The authorized-scope guard (`tests/test_authorized_scope.py`, 10 tests)

Calls the guard directly and proves it fails when weakened. Covers the scope
boundary that defines what a verifier is allowed to observe.

### The relock guard (`tests/test_relock_source_lock.py`, 17 tests)

Pins the live-drift class as never re-pinned, under any invocation. Guards the
re-pin loop that once inverted the recorded drift count.

## What is NOT evidenced

- The verifier certifies **manifest integrity**, not **task truth**. A kit input
  manifest can be byte-perfect while the task it feeds is still wrong. O17's
  positive half requires the verifier to observe task truth *outside* candidate
  output; that has not been built.
- `example_placeholder` (legacy verifier) cannot certify a task. It remains in
  the tree and is not qualified. It must not be treated as evidence of anything.
- No independent positive/negative controls have been run against a *task*
  verifier; only against the manifest verifier. The two are different instruments.

## Verdict

O17 stays **open**. The manifest verifier is qualified as an instrument for its
narrow job (manifest integrity, 6 controls, CI-guarded). The task verifier that
O17 actually asks for does not exist yet, and no amount of manifest evidence
substitutes for it. The honest credit is: one instrument qualified for one
narrow purpose; the obligation's core requirement unmet.
"