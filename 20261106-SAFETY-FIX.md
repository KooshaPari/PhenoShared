# Safety fix merged (2026-11-06)

PR #655 merged to PhenoShared `main` at `2026-11-06T02:43:32Z`, squash `85f82d5e`.
Follow-up to #654, which shipped a broker whose lease authority bound the *record*
but not the *browser*.

## Defects in #654, and their fixes

| Defect | Fix |
|---|---|
| `BrowserHandle` handed callers a mapped guard over the CDP provider, so a clone kept working after release, expiry or a superseding grant | Guard is private; callers get named actions, each re-validating the lease before and after taking the browser |
| Waiting for the browser was unbounded, so a stuck DevTools call wedged release, reaping and the next acquire | 30s cap, `BrokerError::Busy` |
| `shutdown()` could block forever | Bounded; `CdpProvider` kills its child on drop |
| `principal`/`profile` joined into paths without re-validation | Validated at every I/O boundary; a test asserts nothing is created outside the store |
| `manifest.json` read-modify-write unlocked across processes | Store-wide advisory lock; 4 threads x 5 rotations produce exactly 21 unique generations |
| `validate()` read the lease and the fence unlocked | Both under one lock, so a revoke between reads cannot pass a stale token |
| `remove()` deleted the data directory before the manifest | Manifest first, then delete |
| `ensure()` adopted an orphaned `gen-1` directory | Refused |
| Lease ids were process-local | Now include the pid |

## Verification on merged main

43 tests pass across the three crates against real headless Chrome 152.
`cargo clippy -D warnings` and `cargo fmt --check` clean.

## Residual risk, unchanged and stated

1. An action already **in flight** when the lease expires can complete. Enforcement
   is per action, not per CDP message.
2. The cross-process lease path relies on the on-disk record plus an advisory lock.
   It has not been soak-tested.
3. Viewer authorisation is one bearer token for all sessions.
4. `deploy/browser-broker/` has still not run on a cloud host.
