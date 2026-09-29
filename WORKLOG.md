# HarnessDesk execution record

## 2026-09-27 — authorized creation and first slice

- Scope: new private KooshaPari repository, native SwiftUI iPhone/macOS client and persistent host bridge for local coding harnesses.
- Placement: isolated `HarnessDesk`; existing HeliosLab remains under its current owner and its dirty/unadjudicated tree is untouched.
- Repository remote: `KooshaPari/HarnessDesk`, private. No existing local or remote repository was found before creation.
- Contract: [`docs/CLIENT-CONTRACT.md`](docs/CLIENT-CONTRACT.md), version 0.1 proposal, records protocol boundaries, stable identity/cursor rules, capability semantics, privacy, and end-to-end acceptance gates.
- Source qualifications: ACP v1 optional `session/list` and structured elicitation are capability-negotiated; `session/request_permission` controls are exposed only when the bridge can resolve the exact pending operation. KCode and Forge capability evidence is owned by their adapters and must be pinned to actual builds.
- First slice status: native app/session-browser implementation is in progress. Separate iOS/macOS app entrypoints, XcodeGen project, shared Swift package, JSON-RPC WebSocket client, ACP capability-gated session-list flow, and truthful connect/empty/error UI are present. No terminal, transcript detail, prompt/cancel, approvals, speech, file/diff, or push capability is yet claimed.
- Tooling observed: local Xcode 26.0, iOS/macOS 26.0 SDKs, xcodegen 2.45.4, 19 available simulators including 8 iPhone simulators, and 3 valid signing identities (identity details intentionally not copied). No Happier app/CLI was found in the standard local paths searched.
- Remote compute status: SSH aliases `desk`, `kooshapari-desk`, `kooshapari-desk-1`, and `kooshapari-desk-2` exist; matching Tailscale peers were all offline and BatchMode probes timed out. This is the likely desktop family, currently unreachable; do not repeat peer probes until the operator reports it online.
- Validation: contract `git diff --check` passed; XcodeGen 2.45.4 generated `HarnessDesk.xcodeproj`. Local `swift test --package-path Packages/HarnessDeskCore` completed as session 48006 with exit 1 after compiling SwiftTerm 1.19.0. Compiler findings: iOS-only TextField modifiers were used in shared macOS code; the `HarnessDeskBuild` declaration was removed but remains referenced. Other redundant SwiftPM invocations had ended by the final process check; no unrelated processes were stopped. No app runtime trial or screenshots.
- Resource placement: local Swift/XcodeGen and focused client package validation fit the 16 GB workstation. Reserve large KCode/Forge workspace builds and production deployment for the stronger remote host after it is online; the HarnessDesk bridge will remain a small independently validated crate unless profiling proves otherwise.

## Client WIP checkpoint (2026-09-27)

- Last pushed commit: `ec044c6` (`docs(contract): define HarnessDesk bridge and acceptance gates`). The first native implementation slice is uncommitted WIP; no feature branch/PR yet.
- Files started: `.gitignore`, `project.yml`, `HarnessDesk.xcodeproj/`, `Apps/iOS/HarnessDeskApp.swift`, `Apps/macOS/HarnessDeskApp.swift`, `Packages/HarnessDeskCore/Package.swift`, `Sources/HarnessDeskCore/{JSONValue,JSONRPCClient,SessionBrowserModel,SessionBrowserView}.swift`, and `Tests/HarnessDeskCoreTests/JSONValueTests.swift`.
- Current next action: fix the two compiler findings in `SessionBrowserView.swift` and `SessionBrowserModel.swift`, rerun the single Swift package test command, then build both Xcode targets. Do not claim runtime/client-host integration until a real host bridge is available.
- Current design detail: control WebSocket negotiates `bridge/initialize`; it opens an ACP custom-transport WebSocket with `acp/open` mode `browse`; the app sends ACP `initialize` and calls `session/list` only when advertised. This is a read-only browser, no mock sessions or pretend controls.

## Remaining product scope

1. Contract review with root, KCode, and Forge owners; record compatible adapter schemas.
2. Buildable SwiftUI iOS/macOS targets, shared Swift domain and actual host pairing/health/session browser.
3. Happier stable client/CLI qualification with synthetic isolated sessions only.
4. Herdr terminal and stable replay host-control bridge.
5. Structured transcript, prompt/cancel, correlated question/permission decisions.
6. Editable local voice draft, scoped files/attachments/diff/preview, accurate notifications.
7. Simulator/device/live-host gates, then local and hosted release evidence as available.

## 2026-09-29 recovery and transport alignment

- Original interrupted Rust source retained in detached managed worktree `e341`;
  copied source and Cargo lock only into this branch. Worker stderr proves ENOSPC
  interruption, not completion. No unrelated tree or process was modified.
- Aligned host `/control/v1` and text WebSocket frames; ACP origin check prevents
  a returned endpoint from receiving a pairing token on another origin.
- Removed unimplemented client replay/notification/elicitation advertisements;
  added bounded RPC deadlines, paginated session listing and exact-ID view-only
  history/live transcript selection gated by ACP `loadSession`.
- Restored earlier shared macOS input-modifier and build-version fixes.
- Local placement: 25 GiB free initially, 24 GiB during bounded offline Rust
  compilation. One Rust test run (`-j 2`) and incremental Swift package check.
  Validation results will be recorded after completion; no app/runtime claim.
- See `docs/HOST-BRIDGE.md` for concrete unfinished implementation gates.

### Supervised ACP connections

- `acp/open` now requires a client-generated UUID `connectionId`; retrying that
  identity for the same device/adapter/mode returns the same logical connection.
  Different-device or different-adapter reuse is rejected; capacity is 32.
- The host supervisor owns the adapter subprocess independently of a WebSocket.
  A single device attachment may reconnect using `/acp/ID?after=FRAME_COUNT`.
  Original ACP IDs remain unchanged and separate logical connections use separate
  adapter processes. Replay retains at most 2048 frames / 8 MiB in memory.
- Expired replay requires resynchronization. Detached adapters expire after
  30 minutes; explicit close or device revocation ends the adapter connection.
  This still needs exact KCode/Forge evidence that ending their ACP adapter
  leaves the underlying persistent harness runtime alive.
- Six bridge tests passed, including two actual isolated Python subprocesses with
  the same request ID, detach before response, replay/reconnect, exclusive attach,
  replay expiration, token revocation and scoped path negatives. This proves the
  supervisor mechanics, not real-harness acceptance. Swift package compiled and
  2/2 existing codec tests passed. Draft PR: https://github.com/KooshaPari/HarnessDesk/pull/2
- Durable restart replay and native automatic reconnect remain pending. macOS CPU
  build experiment uses per-invocation `EXCLUDED_SOURCE_FILE_NAMES=Shaders.metal`;
  pinned SwiftTerm defaults to CPU rendering, but includes shader processing
  unconditionally in its package. No dependency checkout modifications.

### Durable recovery, pairing and interaction source checkpoint

- Connection manifests and bounded frame snapshots are persisted under the
  configured socket's `.connections` sibling directory (0700, files0600).
  Restart restores ended history/cursors and never silently respawns an adapter.
  The native transport resumes physical disconnects from its received-frame count
  with three bounded retries, stops on explicit resync errors and never resends
  prompts. App-process restart restoration of logical connections is still queued.
- TLS via Rustls accepts only private/loopback binds; non-loopback requires a
  configured certificate and private key. Native remote URLs require trusted WSS;
  pairing tokens are stored in device-local Keychain after successful negotiation.
- Explicit takeover uses negotiated harness-specific interactionController metadata.
  Prompt/cancel require a successful matching grant; controller loss clears pending
  interactions. Bridge requires discovered exact session/workspace identity and
  validates grant/loss. Native permission choices retain exact option IDs; forms
  support typed primitive and indexed single/multiple choices and refuse secrets.
  KCode/Forge owners are qualifying their corresponding ownership implementations.
- Validation: bridge nine-test suite passed (including scoped grant/loss, durable
  replay, authenticated WebSocket retry -> one child and actual two-child ID
  isolation). Separate TLS wire test passed trusted-certificate success and
  untrusted-certificate rejection. Swift six-test suite passed including form
  negatives and process-owned AppKit CPU terminal display, without captures.
- Both macOS and iOS Simulator app targets built successfully with per-invocation
  `EXCLUDED_SOURCE_FILE_NAMES=Shaders.metal`, signing disabled, and only the audited
  SwiftTerm plugin exemption. Initial iOS retry required a fresh source-file plan
  after new Swift files were added. This is build evidence, not installed device
  UI or actual host/harness acceptance. Optional GPU shader path remains unqualified.
- Remaining: logical connection recovery after app kill, persistent harness/device
  end-to-end interactions, Herdr PTY, local voice, file TOCTOU hardening and
  diff/preview/attachments, notifications, signing/install and acceptance coverage.

### App restart and descriptor file scope checkpoint

- Native reconnect persists logical connection IDs and reuses the host's cached
  ACP initialization result, avoiding duplicate initialize/new runtime creation.
  Client request IDs are UUIDs across launches; pending request cache preserves
  exact incoming IDs until a response or lease loss. Authenticated wire retry
  test passed; native six-test suite passed after these changes.
- File paths now walk directory descriptors with NOFOLLOW, bounded regular-file
  reads, atomic descriptor-relative writes and optimistic revision checks.
  Native workspace browse/edit/text-preview/diff controls negotiate capabilities.
  Diff runs Git with external drivers/text conversion/fsmonitor disabled, scoped
  by fchdir to the authorized root descriptor.
- Prior file traversal/symlink test passed after descriptor conversion. The new
  concurrent replacement/revision test awaits execution: first compile found
  rustix fchdir belongs to `process`, fixed in source and formatter passed.
- Resource gate: at 08:17 PDT free disk dropped to3.9GiB from9.3GiB while unrelated
  workloads ran. All this worker's builds had finished. No further builds or
  archive extraction until headroom stabilizes; source work can continue.
- Qualified KCode artifact ID11041499191 is downloading to ignored `.qualification`
  (compressed66,718,871bytes, expected SHA256 recorded by KCode owner). Installed
  launcher is untouched; artifact has not yet been executed or qualified here.

### Source-only PTY and voice checkpoint under storage pressure

- Installed Herdr0.9.1 has `agent attach TARGET [--takeover]`, a direct pane
  terminal route. Added host-owned portable-PTY source wrapping that CLI, exact
  native-session/pane/workspace validation before attach, explicit input mode,
  bounded output replay, resize/input, and detached lifetime limits. SwiftTerm
  native surfaces and terminal controls are wired. This is not compiled or
  runtime-qualified yet; the installed Herdr source is not copied or forked.
- Added on-device SpeechAnalyzer source for macOS/iOS26, explicit microphone
  access only on Record, explicit speech-asset download, editable draft and a
  separate Insert action. No audio capture or model download was performed.
  New voice/terminal Swift source parses; type/build/runtime checks are pending.
- Both native targets' usage descriptions were regenerated with XcodeGen.
- KCode artifact11041499191 archive verified SHA256
  `93ef176cc82d33a37c38ef86c6a0d7dd8ca3e8c45e964ec613cf13284f525783`;
  extracted binary would be276,614,976bytes. Extraction remains deferred.
- Storage fell to706MiB free at08:31PDT despite this worker having no active
  builds. Reclaimed only this task's433MiB Rust incremental cache after checking
  no Cargo process used bridge/Cargo.toml. Built binaries/apps, logs, source,
  recovered managed worktree and all unrelated state are retained. No new builds.
