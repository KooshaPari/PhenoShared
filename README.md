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
