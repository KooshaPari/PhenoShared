# All-Feature Clippy Repair Design

## Controlling correction - 2026-09-08

The original conversion/lifetime instructions below are superseded:

- Do not assume usize::MAX equals or exceeds i64::MAX on 32-bit targets.
  Any conversion tests must use architecture-aware expectations.
- SQLite row iterators borrow the prepared statement, which borrows the locked
  connection. Consume rows before dropping statement/guard. Preserve existing
  decoding and error behavior; do not drop the guard while rows still borrow it.
- Saturating an oversized limit changes the original signed cast and SQLite
  negative-LIMIT behavior. No saturation change is authorized by this
  behavior-preserving repair. Keep the existing cast with a narrow documented
  lint allowance if needed, and characterize zero/small/max behavior.
- Proceed independently with verified mechanical documentation, must-use,
  ownership and lazy-fallback repairs. Retain baseline diagnostics and rerun
  offline locked feature tests and strict lint.

Direct coordinator execution was authorized in the 2026-09-08 continuation.
No live provider/Redis calls, lock updates, ref rewrites or publication implied.

## Goal

Make `cargo +1.95.0 clippy --offline --locked -j 2 -p agentkit --all-targets --all-features -- -D warnings` pass without changing adapter behavior or public API semantics.

## Scope

The repair is limited to `src/adapters/llm/mod.rs` and `src/adapters/memory/mod.rs`. It corrects documentation markup, `must_use` annotations on consuming builders, lazy fallback expressions, ownership signatures, mutex-guard lifetime, and checked conversion from a SQLite query limit.

## Design

LLM adapter edits preserve request construction, response parsing, and error strings. Builder methods receive `#[must_use]`; the HTTP error-body fallback becomes lazy; JSON fallback expressions become lazy where Clippy requires it.

Memory adapter edits preserve stored records and query results. Helper parameters borrow owned strings where feasible, JSON fallback expressions remain the same value, the SQLite mutex guard is dropped before row decoding, and `usize` is converted to `i64` with a saturating bound for SQLite's signed limit. The limit's existing practical behavior remains bounded by SQLite's maximum positive integer.

## Tests and Verification

First add or adjust narrowly targeted tests only where ownership/lazy-evaluation changes can alter observable behavior. Run the focused tests under each affected feature, then run the full all-feature test target and strict all-feature Clippy command. No live-provider, Redis, or persistent external service is required.

## Non-Goals

This does not define provider deadlines, change session semantics, alter memory persistence policy, or resolve the broader architecture and release gates.
