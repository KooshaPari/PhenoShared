# wm-brain

Shared window-layout brain: an anisotropic solver with thin per-OS actuators.

## Purpose

The brain owns layout decisions. Platform actuators only observe windows and
apply exact rectangles. Window managers are event sources, not layout
authorities. This separation keeps the same solver usable on Windows, macOS,
and KDE Plasma 6 without inheriting a WM's policy or licence.

This is **Phase 1 of 6**. Phase 1 defines the shared serde types and the
`WmActuator` trait. The solver, telemetry, GUI, ML tiers, and native actuator
implementations come in later phases.

## Phase 2 status

Tier 0 is implemented in `src/rules.rs` and `src/solver.rs`:

* JSON application rules with case-insensitive process matching, optional title regex, per-axis floors and weights, outer-tab and default-float hints, plus `RuleSet::defaults()` for terminals, IDEs and browsers.
* A Cassowary linear program through `kasuari` 0.4.13, the maintained fork of the unmaintained `cassowary` crate. The crate was verified with `cargo search` and `cargo info` before being added. Required constraints enforce per-axis floors and workspace sums; axis weights scale fallible size preferences.
* Clamped water-filling with a hard bound of eight lock-and-resolve passes, and weighted-surplus split selection that never picks the focused pane.
* Tests for floor preservation, rigid terminal height, surplus split selection, a nine-window stress case and loop termination, plus a criterion-free 1000-solve latency smoke test with a 5 ms p99 budget.

Deferred:

* Full `SteerOverride` geometry application, TTL expiry and focus state are deferred to a later tier. This phase consumes only the first override's `window` as the focused-pane exclusion for split selection.
* Native Windows/macOS/KWin actuators and the telemetry/GUI/ML tiers remain Phase 3-6 scope.

## Phase 3 status

Phase 3 (overflow cascade + workspace mitosis) is implemented in
`src/affinity.rs`, `src/mitosis.rs`, and `src/overflow.rs`:

* Weighted affinity graph combining focus co-transitions (weight 1.0),
  shared `parent_pid` spawn lineage (0.75), and precomputed cosine similarity
  (0.5). No ONNX dependency is added in this phase; embeddings are Phase 5.
* Overflow cascade dispatch order: weighted split, selective axis clamp,
  outer-tab collapse, then mitosis. Actions are actuator-agnostic data only;
  no UI or window movement is performed.
* **Balancing algorithm: size-constrained Kernighan-Lin (balanced KL).**
  The graph is seeded with its strongest-affinity pair, grown to exactly
  `ceil(N/2)` nodes, then refined by pairwise swaps that strictly reduce cut
  weight while preserving the exact `ceil/floor` sizes (5/4 at N=9).
* **Stoer-Wagner is explicitly rejected.** Its global minimum cut isolates a
  single low-affinity window, recreating the exact `8+1` failure mode this
  phase exists to prevent. Balanced KL cannot produce a singleton side, and a
  regression test asserts that a deliberately isolated-but-largest node is
  never cut off alone.
* Hysteresis merge at ratio 0.68: workspaces coalesce only below 68% of a
  single workspace's capacity (refused at 0.70, allowed at 0.60).
* `Unsatisfiable` marker returned when no readable split exists because every
  pane is at its floor.

Deferred:

* Native actuators, telemetry/GUI, semantic embeddings (Phase 5), and actual
  window movement remain later-phase scope. Outer-tab collapse emits a plan
  only; in-app tab preservation is validated by rules, not by UI.

## Platform direction

* Windows will use a native Win32 actuator (`SetWindowPos`), with the WM
  configured to exclude brain-managed windows from its own layout passes.
* macOS will use a native AX driver (Accessibility API `AXPosition`/`AXSize`).
  SIP stays enabled.
* macOS mitosis degrades to **virtual workspaces**: macOS cannot create native
  Spaces without disabling SIP, so `create_workspace` reports that it fell
  back and the brain keeps SIP on.
* Policy WMs such as GlazeWM and Rift must not receive brain geometry through
  their IPC. See the D1 note below.

## Corrected defects

The earlier design kit had three defects, corrected before this scaffold:

1. [Win32 geometry instead of WM IPC](docs/CORRECTED-DEFECTS.md#d1-win32-geometry-not-wm-ipc)
2. [Ratio-cut instead of Stoer-Wagner](docs/CORRECTED-DEFECTS.md#d2-ratio-cut-not-stoer-wagner)
3. [In-process fast path instead of a D-Bus round-trip](docs/CORRECTED-DEFECTS.md#d3-in-process-fast-path-not-a-d-bus-round-trip)

## Licensing

Window-manager licensing constraints are recorded in
[LICENSE-MATRIX.md](LICENSE-MATRIX.md). Entries that could not be verified from
local evidence are explicitly `UNVERIFIED`. No third-party WM source is
vendored here.

## Validation

```sh
cargo test
cargo clippy -- -D warnings
```
