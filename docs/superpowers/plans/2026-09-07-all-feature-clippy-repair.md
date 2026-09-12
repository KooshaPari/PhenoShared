# All-Feature Clippy Repair Implementation Plan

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

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Clear the 15 strict Clippy diagnostics in optional LLM and memory adapter code without changing behavior.

**Architecture:** Keep the existing hexagonal adapter boundaries intact. Apply mechanical, behavior-preserving source changes in the two adapter modules, adding tests only for observable lazy fallback or conversion behavior.

**Tech Stack:** Rust 2021, Tokio, reqwest, redis, rusqlite, cargo-clippy.

---

## File structure

- Modify: `src/adapters/llm/mod.rs` — optional OpenAI adapter documentation, builders, and lazy fallbacks.
- Modify: `src/adapters/memory/mod.rs` — optional memory adapter ownership, lazy fallbacks, guard lifetime, and SQLite limit conversion.
- Test: inline `#[cfg(test)]` modules in the same files when behavior requires a new oracle.

### Task 1: Add a failing SQLite limit-conversion test

**Files:**
- Modify: `src/adapters/memory/mod.rs`

- [ ] **Step 1: Write the failing test**

Add a `#[cfg(feature = "sqlite-memory")]` test for a helper that converts `usize::MAX` into `i64::MAX` and preserves a small limit.

```rust
#[test]
fn sqlite_limit_saturates_at_i64_max() {
    assert_eq!(sqlite_limit(3), 3);
    assert_eq!(sqlite_limit(usize::MAX), i64::MAX);
}
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cargo +1.95.0 test --offline --locked -j 2 -p agentkit --features sqlite-memory sqlite_limit_saturates_at_i64_max`

Expected: compile failure because `sqlite_limit` does not exist.

- [ ] **Step 3: Implement the minimal helper**

```rust
#[cfg(feature = "sqlite-memory")]
fn sqlite_limit(limit: usize) -> i64 {
    i64::try_from(limit).unwrap_or(i64::MAX)
}
```

Use `sqlite_limit(limit)` in the SQLite `recent` query parameters.

- [ ] **Step 4: Run the focused test to verify it passes**

Run: `cargo +1.95.0 test --offline --locked -j 2 -p agentkit --features sqlite-memory sqlite_limit_saturates_at_i64_max`

Expected: PASS.

### Task 2: Repair strict Clippy diagnostics in LLM adapters

**Files:**
- Modify: `src/adapters/llm/mod.rs`

- [ ] **Step 1: Run the strict LLM-feature lint to retain the failing baseline**

Run: `cargo +1.95.0 clippy --offline --locked -j 2 -p agentkit --all-targets --features openai -- -D warnings`

Expected: documentation, `must_use`, and eager-fallback diagnostics in `src/adapters/llm/mod.rs`.

- [ ] **Step 2: Apply minimal behavior-preserving changes**

Use Rust-code formatting in doc comments, annotate `model` and `base_url` with `#[must_use]`, replace eager fallbacks with closures, and preserve all existing response/error values.

- [ ] **Step 3: Verify focused LLM tests and lint**

Run:

```sh
cargo +1.95.0 test --offline --locked -j 2 -p agentkit --all-targets --features openai
cargo +1.95.0 clippy --offline --locked -j 2 -p agentkit --all-targets --features openai -- -D warnings
```

Expected: both PASS.

### Task 3: Repair strict Clippy diagnostics in memory adapters

**Files:**
- Modify: `src/adapters/memory/mod.rs`

- [ ] **Step 1: Run the strict all-memory lint baseline**

Run: `cargo +1.95.0 clippy --offline --locked -j 2 -p agentkit --all-targets --features redis-memory,sqlite-memory -- -D warnings`

Expected: documentation, ownership, eager-fallback, significant-drop, and conversion diagnostics.

- [ ] **Step 2: Apply minimal behavior-preserving changes**

Borrow where helper inputs do not need ownership, use lazy JSON fallback closures, explicitly end the SQLite connection guard before row collection, and use the tested `sqlite_limit` helper.

- [ ] **Step 3: Verify focused memory tests and lint**

Run:

```sh
cargo +1.95.0 test --offline --locked -j 2 -p agentkit --all-targets --features redis-memory,sqlite-memory
cargo +1.95.0 clippy --offline --locked -j 2 -p agentkit --all-targets --features redis-memory,sqlite-memory -- -D warnings
```

Expected: both PASS.

### Task 4: Verify the combined feature matrix

**Files:**
- Modify: none

- [ ] **Step 1: Run the all-feature test target**

Run: `cargo +1.95.0 test --offline --locked -j 2 -p agentkit --all-targets --all-features`

Expected: all tests PASS.

- [ ] **Step 2: Run strict all-feature Clippy**

Run: `cargo +1.95.0 clippy --offline --locked -j 2 -p agentkit --all-targets --all-features -- -D warnings`

Expected: PASS with no diagnostics.

- [ ] **Step 3: Inspect the final diff**

Run: `git diff --check && git diff -- src/adapters/llm/mod.rs src/adapters/memory/mod.rs`

Expected: whitespace check passes and only the intended adapter/test changes appear.

- [ ] **Step 4: Commit the completed repair**

```sh
git add src/adapters/llm/mod.rs src/adapters/memory/mod.rs
git commit -m "fix(adapters): clear strict optional-feature lints"
```
