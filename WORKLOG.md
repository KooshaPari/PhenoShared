# HarnessDesk execution record

## 2026-09-27 — authorized creation and first slice

- Scope: new private KooshaPari repository, native SwiftUI iPhone/macOS client and persistent host bridge for local coding harnesses.
- Placement: isolated `HarnessDesk`; existing HeliosLab remains under its current owner and its dirty/unadjudicated tree is untouched.
- Repository remote: `KooshaPari/HarnessDesk`, private. No existing local or remote repository was found before creation.
- Contract: [`docs/CLIENT-CONTRACT.md`](docs/CLIENT-CONTRACT.md), version 0.1 proposal, records protocol boundaries, stable identity/cursor rules, capability semantics, privacy, and end-to-end acceptance gates.
- Source qualifications: ACP v1 optional `session/list` and structured elicitation are capability-negotiated; `session/request_permission` controls are exposed only when the bridge can resolve the exact pending operation. KCode and Forge capability evidence is owned by their adapters and must be pinned to actual builds.
- First slice status: native app/session-browser implementation not started. No app capability is claimed.
- Tooling observed: local Xcode 26.0, iOS/macOS 26.0 SDKs, xcodegen 2.45.4, 19 available simulators including 8 iPhone simulators, and 3 valid signing identities (identity details intentionally not copied). No Happier app/CLI was found in the standard local paths searched.
- Remote compute status: `desktop-kooshapari-desk` failed DNS resolution and was absent from the local Tailscale status view at this observation. This is not proof that all remote compute is unavailable; inspect SSH aliases and documented compute inventory before assigning heavy Rust/deploy work.
- Validation: documentation and metadata checks only. No screenshots, builds, runtime trials, tests, or installs have been performed.

## Remaining product scope

1. Contract review with root, KCode, and Forge owners; record compatible adapter schemas.
2. Buildable SwiftUI iOS/macOS targets, shared Swift domain and actual host pairing/health/session browser.
3. Happier stable client/CLI qualification with synthetic isolated sessions only.
4. Herdr terminal and stable replay host-control bridge.
5. Structured transcript, prompt/cancel, correlated question/permission decisions.
6. Editable local voice draft, scoped files/attachments/diff/preview, accurate notifications.
7. Simulator/device/live-host gates, then local and hosted release evidence as available.


## 2026-10-01: Moshi PR1 isolated source checkpoint

- Work remains solely in the existing `HarnessDesk-moshi-compat` worktree;
  native PR2 files were not modified.
- Added a pure synthetic read-only routing contract and exact projection binding.
  Unknown/mismatched pane/session identity and all mutations fail closed.
- Extended gateway sandbox source to protect custom canonical CODEX_HOME reads;
  invalid fixture harness now fails before any directory creation.
- Twelve lightweight Python tests passed. No build/install/download or daemon
  rerun; native visible header, registration and actual control remain UNKNOWN.
- See `docs/moshi-compat/README.md` for the explicit experiment boundary and next
  gates. This is not full Moshi harness adaptation.

## 2026-10-01: independent PR1 review fixes

- Protected root comparisons now normalize Unicode/case conservatively and
  reject overlap in both directions, before fixture creation. This blocks case
  aliases on the observed case-insensitive volume and protected descendants.
- Routing UUID input encodes host/pane as an unambiguous JSON array, preventing
  colon-containing component collisions.
-18/18 lightweight synthetic tests passed, including an actual-volume samefile
  case-alias witness (not skipped). No genuine Codex state or actions touched;
  no builds, downloads, installation or daemon run. Independent rereview pending.
