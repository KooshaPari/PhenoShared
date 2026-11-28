# Corrected defects

These three defects were found in the earlier design kit and corrected before
this crate was scaffolded. The source is the local build plan at
`C:\Users\koosh\Agents\scratch\tick\wm-brain-plan.md` (defect table).

## D1: Win32 geometry, not WM IPC

`apply_geometries` must not route through GlazeWM WebSocket IPC or Rift Mach
IPC. Both are policy engines that own layout and will overwrite or refuse
brain-set rectangles. The Windows actuator calls native Win32 `SetWindowPos`
and configures the WM to exclude brain-managed windows; the macOS actuator
sets `AXPosition`/`AXSize` through the Accessibility API and never lets Rift
manage those windows. See plan tasks P6.1 to P6.4.

## D2: ratio-cut, not Stoer-Wagner

Tier 3 mitosis must not use Stoer-Wagner. That computes the global minimum cut
and isolates a single node, the observed `8+1` failure. The plan uses a
balanced/normalised cut (ratio-cut or spectral bisection) with size-constrained
Kernighan-Lin refinement enforcing `ceil(N/2)/floor(N/2)`. See plan tasks
P3.4 and P3.5.

## D3: in-process fast path, not a D-Bus round-trip

The KWin 6 bridge must not call D-Bus on every `windowAdded`. That breaks the
`<5 ms` frame-1 target and makes `org.wmbrain.Daemon` a hard dependency. KWin 6
computes geometry locally from cached rules in the same event handler. D-Bus is
demoted to asynchronous telemetry, mitosis, naming, and Steer, with a timeout
and queue/replay. See plan tasks P6.5, P6.6, and P6.9.
