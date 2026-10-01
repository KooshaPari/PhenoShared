# HarnessDesk execution record

## Current status (2026-10-01)

The entries below are chronological evidence, not a current task queue. Later
receipts supersede earlier WIP/pending descriptions only for the same gate.

- PR2 cached wire/native-model stage is complete at product source `40d3d9a`;
  both final Forge and corrected KCode isolated native model witnesses passed.
- The combined-fixture startup failure remains UNKNOWN. All six owned fixtures
  were stopped. No build/install or cache cleanup is planned under the last
  observed 277 MiB free-space constraint.
- Full product acceptance remains open. See the
  [source-to-acceptance matrix](docs/qualification/ACCEPTANCE-MATRIX.md) and
  [October1 receipt index](docs/qualification/2026-10-01-native-bridge.json).
- Next qualification: resolve combined-fixture startup independently, exercise
  native UI/device continuity and remaining capability workflows, then retain
  signing/install/release evidence. APNs profile request remains unanswered.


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

## Historical client WIP checkpoint (2026-09-27)

- Last pushed commit: `ec044c6` (`docs(contract): define HarnessDesk bridge and acceptance gates`). The first native implementation slice is uncommitted WIP; no feature branch/PR yet.
- Files started: `.gitignore`, `project.yml`, `HarnessDesk.xcodeproj/`, `Apps/iOS/HarnessDeskApp.swift`, `Apps/macOS/HarnessDeskApp.swift`, `Packages/HarnessDeskCore/Package.swift`, `Sources/HarnessDeskCore/{JSONValue,JSONRPCClient,SessionBrowserModel,SessionBrowserView}.swift`, and `Tests/HarnessDeskCoreTests/JSONValueTests.swift`.
- Current next action: fix the two compiler findings in `SessionBrowserView.swift` and `SessionBrowserModel.swift`, rerun the single Swift package test command, then build both Xcode targets. Do not claim runtime/client-host integration until a real host bridge is available.
- Current design detail: control WebSocket negotiates `bridge/initialize`; it opens an ACP custom-transport WebSocket with `acp/open` mode `browse`; the app sends ACP `initialize` and calls `session/list` only when advertised. This is a read-only browser, no mock sessions or pretend controls.

## Original product scope (historical; current gates above)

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

### 2026-09-29 13:00 PDT: compiled PTY, voice, attachment and notification checkpoint

- Storage recovered sufficiently for sequential one-job local compilation. No
  unrelated processes or caches were stopped or removed.
- Current bridge full test invocation compiled and passed 12/13 tests, including
  file replacement/revision negative controls, TLS trust, authenticated replay,
  ACP detach isolation and controller policy. The sole failure was the synthetic
  PTY fixture's Rust escape producing a NUL byte; changed that fixture to a raw
  string. Its focused rerun passed 1/1 (12 filtered), exercising real PTY ANSI
  output, input, detached buffering and resize. This is not a Herdr pane witness.
- Current Swift package build succeeded (297.85 seconds), with 6/6 tests passing
  (3.364 seconds): JSON-RPC identity, interaction forms and CPU SwiftTerm rendering.
  New notification, attachment, discovery and transcript sources typechecked.
  Earlier resource-related signal-137 build attempts are superseded by this
  successful package invocation, not by an installed-app claim.
- Native attachments use the platform file picker, security-scoped access,
  byte/image bounds and explicit selection; host files use authorized roots. Notification registration/revocation, APNs delivery source,
  privacy-limited payloads and native route handling are wired. SpeechAnalyzer
  and host PTY source are compiled. Actual microphone/denial/interruption, APNs
  delivery/deep-link routing, real Herdr attach, accessibility/IME, client
  kill/suspend and signed install remain unqualified.
- Evidence logs: `/tmp/harnessdesk-resume-rust2.log`,
  `/tmp/harnessdesk-pty-test.log`, `/tmp/harnessdesk-resume-swift3.log`.
  Actual adapter artifacts and bridge witness are the next gate; upstream
  artifact qualification logs are not counted as HarnessDesk integration.

### 2026-09-29 13:10 PDT: actual adapter discovery through authenticated bridge

- Built the bridge executable and exercised real corrected KCode and Forge
  macOS artifacts through authenticated `/control/v1` and `/acp/<id>` sockets
  in isolated temporary state. Both passed initialize, actual session list,
  reconnect replay of the original initialize, and fail-closed rejection of an
  unowned prompt. KCode listed the one synthetic persisted session; Forge's
  isolated empty home correctly listed zero. No existing operator session ran.
- The witness exposed a real control-channel bug: WebSocket Ping caused the
  Text-only receive loop to close. Fixed Ping/Pong handling, rebuilt, then both
  artifact witnesses passed including an explicit Ping before initialization.
- Qualified artifact sources: KCode `5ad1daf749c87f51682834c211fa2b62a3810664`,
  artifact11057792506; Forge `0d4146b55da305e7ac0d275b109f17dea9c8ee14`,
  artifact11058227107. Runtime evidence: `/tmp/harnessdesk-adapter-witness.log`.
- This qualifies the discovery/replay/negative-control wire slice. Owned live
  actor attachment, questions/approval callbacks, native UI interaction and
  real-device continuity are still open. Upstream callback tests remain distinct.
- Corrected Apple APNs signing entitlements to `development` for Debug while
  preserving `sandbox` as the host transport environment. Added queued-send
  registration revalidation after revocation and cold-launch notification route
  consumption. Live APNs and signed-install acceptance remain open.

### 2026-09-29 13:18 PDT: native targets rebuilt and Mac launch observed

- Both current native targets built after corrected XcodeGen regeneration:
  `HarnessDeskMac` and generic iOS Simulator `HarnessDeskIOS`, Debug, unsigned,
  one Xcode job, CPU SwiftTerm (`EXCLUDED_SOURCE_FILE_NAMES=Shaders.metal`).
  Logs: `/tmp/harnessdesk-resume-mac.log` and
  `/tmp/harnessdesk-resume-ios2.log`. The successful pipeline did not sign or
  install on a physical device.
- Launched the resulting macOS executable with process-only observation and an
  empty host override (no stored host reconnect). It remained alive after four
  seconds and was terminated by its exact child PID. No screenshots, microphone
  capture, user-session interaction or accessibility/IME acceptance occurred.
- Local keychain inventory contains three valid signing identities. Device CLI
  inventory currently reports only shutdown simulated devices. Signing,
  simulator install/launch and original live-actor callback witnesses continue as
  separate gates; the current wire witness stays bound to the recorded artifacts.

### 2026-09-29 13:33 PDT: original actor callbacks and signing diagnosis

- Original-tool integration passed through the real authenticated bridge for
  Forge0d4146b and KCode5ad1daf. Each reused the isolated persistent session,
  acquired explicit control, answered the original held question after a physical
  WebSocket detach, exercised allow/reject/cancel against original operations,
  and rejected a duplicate response. Forge's runtime ID matched the live TUI
  actor. KCode does not expose a runtime generation; it remains UNKNOWN.
- Forge allow executed its marker once; reject/cancel did not create their
  markers. KCode reject/cancel left its marker absent before allow wrote it.
  Original tool-result answer evidence was observed. These witnesses exclude
  the authors' newly identified pending-reload/cleanup and journal-eviction
  sequences; revised artifacts will be qualified separately.
- Signed a copy of the macOS app using the existing Developer ID identity,
  secure timestamp and hardened runtime. Strict deep signature verification
  passed. The isolated installed copy was killed at launch: process-scoped AMFI
  logs explicitly report no matching profile for the restricted APNs entitlement.
  This is a failed signed-runtime gate despite the valid static signature.
- Xcode automatic development provisioning also reported no account/profile for
  the selected installed development identity. Credential retrieval routes are
  being reconciled separately; no secrets are published in this repository.
- Dedicated simulator installation timed out after120 seconds, but its filesystem
  confirms the correct app bundle was installed. The simulator was shut down
  cleanly before a bounded reboot/launch attempt. No screenshots or recordings.
- Structured evidence lives in `docs/qualification/2026-09-29-native-bridge.json`.
  Raw local receipts are preserved under ignored `.qualification/receipts/`, with
  SHA256 recorded in the structured report. Published records omit transcripts
  and credentials. Native model-to-actor verification is the next local gate;
  native UI, physical device, voice, APNs delivery and full continuity remain open.

### 2026-09-29 13:51 PDT: native Swift actor integration and signing control

- Opt-in `AdapterInteractionTests` passed1/1 against the isolated real Forge
  actor: Foundation WebSocket transport, native transcript model passive attach,
  explicit control, native form validation, original callback response and turn
  completion. Build210.65s; test8.749s. This is native model integration, not UI
  navigation/IME/accessibility or physical-device acceptance.
- The initial test compile exposed a nested Swift Testing macro expansion error;
  split the required schema/fields checks and the focused rerun passed. The
  witness is disabled without a private manifest and rejects non-loopback URLs.
- The signed no-APNs control copy stayed alive5 seconds. Only its restricted
  entitlement differs; production source entitlements remain present. This
  supports the AMFI provisioning diagnosis and does not qualify the APNs build.
- KCode's refreshed fixture reached a30-second startup limit while re-signing its
  executable under host contention; the author is adjusting the fixture route.
  Its prior original callback wire evidence is retained, and native-model
  qualification remains pending for KCode.

### 2026-10-01: resumed attachment checkpoint (tests observed September29)

- Preserved and committed the verified attachment guard change: reject more than
  two selections before reading any file. The prior implementation loaded every
  selection before checking the count.
- Five focused attachment tests passed on September29 (0.477 seconds), covering
  text/binary embedding, byte bounds, unsupported/invalid content, the8192-pixel
  image boundary and rejection before file I/O. The first attempt exited137 with
  no diagnostic; the one-job retry passed. These are local controls, not a native
  file-picker/device workflow claim. Logs and hashes are preserved in receipts.
- After the host pause, October1 checks found the expected worktree diff and
  owned fixture processes; no stale PID was used for cleanup. Free storage is
  now4.0GiB. New builds/install attempts are paused while bounded cached-artifact
  witnesses and evidence preservation continue.

### 2026-10-01: final Forge cached wire witnesses

- Final Forge61efe6e0 artifact verified against ZIP and embedded binary/source
  receipts. Original question/permission callbacks passed through authenticated
  HarnessDesk WebSocket transport, including detach, allow/reject/cancel and
  duplicate-response controls.
- A real2100-event actor flood evicted a completed command's terminal receipt.
  A fresh authenticated ACP attachment retried that exact command UUID/text and
  received -32602 `command_result_expired`; actor sequence remained2143 to2143.
  No reexecution occurred. This closes the specifically tested eviction sequence.
- The first cached native model run against both final fixtures failed on Forge:
  passive load attached the expected runtime, then explicit-control load returned
  `runtime startup failed: exit status:1`. The owner remained reachable with the
  same runtime. KCode was not reached. Isolated-environment cached reruns subsequently passed as recorded below;
  wire results alone do not establish native success.
- Current outcomes and preserved raw-receipt hashes are indexed in the October1
  qualification JSON. Storage has fallen to2.7GiB; no new builds or installs in
  this stage. APNs-enabled signed runtime still requires its matching profile.

### 2026-10-01: isolated final Forge native model gate

- A cached native model rerun with only the Forge fixture environment passed1/1
  in56.326 seconds against final61efe6e0. It exercised the actual Foundation
  transport, passive load, explicit control, native form handling, original
  callback response and completion. No source build or installation was run.
- The earlier combined-fixture `runtime startup failed` response is retained;
  isolation and elapsed time both changed, so its root cause remains UNKNOWN.
  The pass does not establish concurrent multi-harness or native UI acceptance.
- Corrected KCode's fresh fixture initially observed a socket path before its
  listener became connectable. The private qualification helper now retries that
  connectability race within a bounded deadline. No product code was changed.

### 2026-10-01: corrected KCode cached native model gate

- Corrected KCode6afaaff2a (binary checkout507fea85, identical source tree per
  artifact receipt) passed the cached native model original-question witness1/1
  in19.198 seconds. Final Forge's isolated native witness also passed. No new
  build or installation was performed for these runs.
- This completes the requested cached wire/native-model stage, not full client
  qualification. The combined-fixture startup error remains unresolved, and
  native UI/IME/accessibility, voice, APNs delivery, device continuity and release
  quality gates remain open. KCode runtime generation is still not exposed.
- KCode re-signs its executable at launch. The verified ZIP/pristine hash and
  before/after run-copy hashes are recorded separately. Final Forge's binary
  hash was also checked after execution.
- Under continued host storage pressure, removed only this repo's unused Swift
  ModuleCache and Rust incremental caches after checking open handles. Also
  removed the unused extracted KCode pristine duplicate only after re-hashing
  its exact bytes inside the preserved verified ZIP. Executed binaries and
  receipts remain. No unrelated cache, simulator directory or user data was
  manually removed.

## 2026-10-01: manual hosted bridge gate prepared

- Added a manual-only standard Ubuntu bridge-test workflow,20minute job limit,
  read-only permissions, pinned checkout and no artifact/cache storage.
- No dispatch: private repository included quota and enforced zero paid spend
  were not verifiable with the current credential. No billing/auth changes made.
- Apple Swift package and unsigned app builds remain hosted-pending; macOS jobs
  were omitted per the free-tier execution boundary. Entitlements unchanged.
- See `docs/qualification/HOSTED-GATES.md`. No local build/test or heavy I/O.


## 2026-10-01: standard hosted jobs authorized and triggered

- Operator explicitly authorized billed standard runners, superseding the prior
  quota hold. Prepared/reviewed narrow PR-label triggers; no automatic push runs.
- Source4122b386bd00867a97840d5023115f41ccb7eeb3: Ubuntu bridge run36924018021,
  Apple macos-26 run36924026034. Limits20/40minutes; no larger runners, secrets,
  artifacts or caches. Cross-label counterpart workflows skip without a runner.
- Swift package/model tests and unsigned Mac/iOS simulator builds are included;
  live actor fixture, simulator launch, signing/APNs and device/UI remain excluded.
- Dispatch accepted; results pending. Billing amount unavailable with current
  credential. No local builds or genuine session activity.

## 2026-10-02: native Virtual Codex preview

- Explicit sidebar navigation opens bundled synthetic Jcode/Forge previews with
  conspicuous Virtual Codex/read-only labeling and distinct exact session/pane IDs.
- Fixtures derive from PR1 source2c84eb4. Native model recomputes UUIDs and rejects
  tampered provenance, route mismatches, duplicate bindings and all mutations.
- Four model tests added; hosted Apple validation pending. No local builds due
  observed628MiB disk; no real sessions, state, control or Moshi registration.


## 2026-10-02: virtual native source qualifies; process launch queued

- Apple run37052522843 at1f76645 passed:16 reported tests/6 suites including four
  VirtualCodexTests; real-actor opt-in skipped. Mac/iOS unsigned builds passed.
- Added dedicated simulator lifecycle script/workflow at6a1ea29; run37053788968
  queued with20minute cap. No broad matrix or second eligible job was started.
- Process-only install/launch/survival receipt is pending; rendered UI, actual
  Moshi registration, APNs and physical-device acceptance remain unqualified.


## Corrected simulator process gate passed (2026-10-02)

Run37054891391 at head5b9a9d7 / checkout76b88d5 passed unsigned build, install,
launch and exact-process survival15seconds on iPhone SE3 / iOS26.5. Job179seconds.
Owned app terminate, simulator shutdown and delete each returned0. Receipt:
`docs/qualification/2026-10-02-simulator.json`. Earlier run37053788968 failed
before installation because the selector chose an incompatible iPod; retained
as a harness defect, corrected by exact runtime-supported iPhone selection.
No UI/visual, APNs, live-harness continuity or physical-device acceptance follows
from process survival. No capture or duplicate job was performed.

## 2026-10-02: killed Swift client restart RED and candidate repair

- RED37063265336 ata48d21e: owned Swift test SIGKILL after first event; host task
  completes while absent; restarted client receives duplicate event1 instead of2.
  Host session/prompt counts stay1. Earlier fixture compiler failure is separate.
- Candidate persists logical ID before opening and commits applied transcript plus
  cursor atomically in0600 state; restore and subscribe share one actor turn.
- Added crash-before-commit/commit-before-ack,0600, wrong-connection, logical ID
  durability and passive-ownership checks; no prompt resends or genuine sessions.
- Candidate requires hosted validation before acceptance; no local build on low disk.


## Synthetic native client restart GREEN

Run37063735589 atfc32a87 / mergee3c74b0 passed the resumed native client test and
four checkpoint regressions (job74seconds). First client self-SIGKILLs after its
first applied event; isolated host completes event2; second process resumes
after1 and reconstructs ordered event1,event2 with one prompt/session, two
connections, no unexpected request resend and no restored control ownership.
Atomic0600 snapshot tests cover delivery-before-commit and commit-before-ack.
Exact RED/GREEN and scope are in `docs/qualification/2026-10-02-client-restart.json`.
Independent review is requested. Actual harness/device suspend, UI, terminal
continuity and current-source unsigned app builds remain separate open gates.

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
