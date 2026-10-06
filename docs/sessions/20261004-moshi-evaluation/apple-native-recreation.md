# Apple-Native Moshi Alternative: Feasibility and Cost Review

**Research date:** 2026-09-27  
**Scope:** iPhone and polished macOS first; Windows/Linux later; Android deferred.  
**Method:** Current official Apple/Tauri documentation and upstream project repositories. No application was installed or exercised; no screenshots were taken.

## Recommendation

Build the first client as separate native SwiftUI iOS and macOS targets, with shared Swift models, event types, and transport-independent domain logic. Use SwiftTerm for rendering and input, hosted in UIKit/AppKit wrappers. Keep a host control adapter separate from the apps and expose a versioned, platform-neutral protocol. The coordinator's separate audit reports the installed Herdr 0.9.1 already recognizes Jcode and Forge and exposes pane/session identity, state, and send-text/keys; reuse it for durable session and pane control instead of building a second multiplexer. Add a Rust or Go host bridge for harness-native events and notifications; its platform-neutral protocol can support Linux/Windows later.

For an individual, connect directly over the existing Tailscale network and avoid a vendor relay. The host service runs Jcode/Forge and keeps PTY/tmux sessions alive. Use Apple on-device SpeechAnalyzer where available, with an optional downloadable WhisperKit model. Native APNs and remote Live Activity updates require a provider server; the self-hosted host service can provide that role for one person.

This is a meaningful application project. Terminal rendering is reusable, but the central work is robust session recovery, transcript/event normalization, genuine approval/question actions, mobile input polish, and two maintained harness adapters. Forge integration remains an API/source question to answer against the exact installed version.

## Apple-Native Components and License Boundaries

| Component | Reuse and boundary | License / source |
|---|---|---|
| SwiftUI | Native iOS and macOS presentation. Apple supports shared views and controls that adapt to each platform, but API/configuration differences remain. Share models, state and selected views; keep platform-specific navigation, windows, menus, keyboard shortcuts and terminal wrappers. | Apple documentation: [SwiftUI](https://developer.apple.com/documentation/swiftui/?lang=en), [multiplatform targets](https://developer.apple.com/documentation/Xcode/configuring-a-multiplatform-app-target). Apple framework license/terms apply; this is not an OSS library. |
| SwiftTerm | VT/xterm terminal engine with UIKit iOS and AppKit macOS fronts. It is a renderer/input engine, not SSH, Mosh, persistence, agent integration, or a complete product. Wrap the UIKit view with `UIViewRepresentable` and AppKit view with `NSViewRepresentable`. | MIT, including copyright and permission notice in redistributed copies: [upstream](https://github.com/migueldeicaza/SwiftTerm), [license](https://github.com/migueldeicaza/SwiftTerm/blob/main/LICENSE). |
| SwiftNIO SSH | Low-level SSH protocol building blocks. The Swift project explicitly says it does not ship production-ready SSH clients or servers; substantial client/auth/session assembly remains. | Apache-2.0: [Swift.org introduction](https://www.swift.org/blog/swiftnio-ssh/). |
| Citadel | Higher-level SSH client/server API over NIOSSH; reduces protocol plumbing but is active development. Its README explicitly warns that `acceptAnything()` host validation is insecure and notes some functionality is held pending NIOSSH work. Enforce strict host-key validation and review supported algorithms/auth before relying on it. | MIT: [upstream](https://github.com/orlandos-nl/Citadel). Its NIOSSH dependency retains its own Apache-2.0 license; include all notices. |
| swift-mosh | Pure Swift Mosh client/protocol stack for iOS 16+ and macOS 13+. It deliberately leaves SSH negotiation and rendering/UI to the app. Useful candidate for transport resilience, but a young project: validate interoperability, security, reconnection and terminal-state behavior before treating it as production-qualified. Host still needs `mosh-server`. | MIT: [upstream](https://github.com/wiedymi/swift-mosh). |
| Apple SpeechAnalyzer | Native asynchronous speech transcription. SpeechAnalyzer transcriber modules do not send audio to Apple servers, but the app still requests microphone access. Model assets are downloaded and managed by the OS; check supported locale and availability and handle model installation/offline state. | Apple framework; no third-party package license. API introduced for current-generation OSes; use availability checks and retain a fallback. [SpeechAnalyzer](https://developer.apple.com/documentation/speech/speechanalyzer?changes=latest_major%2Clatest_major), [SpeechTranscriber availability](https://developer.apple.com/documentation/speech/speechtranscriber?changes=_1), [asset inventory](https://developer.apple.com/documentation/speech/assetinventory?changes=_3%2C_3&language=objc%2Cobjc), [speech privacy](https://developer.apple.com/documentation/speech/asking-permission-to-use-speech-recognition?changes=_1). |
| WhisperKit | Optional local Core ML transcription engine when Apple SpeechAnalyzer is unavailable or insufficient. Model choice, download size, device performance and license of each distributed model artifact must be checked separately from the SDK license. | MIT SDK: [upstream](https://github.com/argmaxinc/whisperkit). |
| Rust/Go host daemon | Proposed new host component, not an adopted package. Owns PTYs, event adapters, bounded persistence and the client protocol. Rust or Go are portable to future hosts; avoid coupling the protocol to either language. | Choose and audit dependencies separately; licenses are not yet selected. |

### Terminal and transport risks

SwiftTerm is a credible way to avoid writing an emulator, but TUI compatibility still needs qualification against the actual workload: alternate screen, resize, Unicode/grapheme clusters, bracketed paste, mouse reporting, scrollback, clipboard/OSC sequences and touch-keyboard behavior. The project provides test/fuzz infrastructure; that does not certify every coding-agent TUI or accessibility interaction.

Use Herdr for durable terminal/pane/session control; SSH transport, process lifetime and terminal emulation remain separate layers. Add Mosh only if Herdr's existing transport/reconnect behavior fails device acceptance. The upstream Mosh C/C++ implementation is GPLv3 with exceptions; embedding or redistributing its code has different obligations than invoking a separately installed host binary. Review the exact upstream license and linkage model with counsel before distributing binaries. The Swift Mosh project is separately MIT-licensed and should not be conflated with that upstream codebase. [Mosh upstream](https://github.com/mobile-shell/mosh), [iOS build example](https://github.com/blinksh/build-mosh).

Citadel/SwiftNIO SSH and SwiftTerm do not remove security engineering: verify server host keys, store private credentials in Keychain, scope per-device access, support revocation, constrain file/API operations, and keep the daemon private by default. Do not ship an accept-all host-key validator.

## Proposed Architecture

```text
iPhone SwiftUI client -- secure protocol over tailnet --------+
                                                              |
macOS SwiftUI client -- local IPC/WebSocket ------------------+--> Host bridge
                                                                  |-- Herdr pane/session adapter
                                                                  |-- Jcode event adapter
                                                                  |-- Forge event/control bridge
                                                                  |-- bounded event store
                                                                  |-- APNs provider (native alerts)
```

Herdr remains the owner of durable pane/session and terminal control; the host bridge maps its pane/session IDs to app-level session IDs and must preserve the harness identity. The bridge is the source of truth for normalized event sequence numbers, adapter state, and notification routing. Clients reconnect and ask for events/output after their last acknowledged sequence. It must replay gaps without duplicate terminal bytes or event actions. Bind the bridge to loopback or the tailnet/private interface by default; public exposure requires explicit authentication and TLS.

The native client owns presentation, transcript and terminal views, keyboard/IME controls, dictation, secure credential storage, notification deep links, and approval confirmation UI. Herdr keeps panes/session processes available while the iOS app is backgrounded or disconnected. The bridge adapts Herdr locally on the Mac and serves the same protocol remotely to iPhone. Do not make SwiftUI view state the durable agent state.

Normalize each harness into a versioned event model that retains source identity and provenance:

- Session created, resumed, exited, and host connectivity.
- Prompt submitted, assistant text/transcript delta, turn started/completed/failed.
- Tool/action started/completed, with summarized arguments/results and links to full host-local transcript.
- Approval/question requested, request ID, exact choices/context, expiry/state, and correlated response result.
- Usage/model/status only when provided authoritatively by the harness.
- Raw event source and `native` versus `inferred` capability/source markers.

Only expose approval controls when a harness adapter can correlate the request to the harness's real pending request and confirm its response. A notification or terminal-screen guess is not an approval protocol. For terminal-only fallback, label it terminal/status-only and do not fabricate actionable approvals.

Keep event payloads privacy-bounded. Full source files and transcripts can remain host-local and stream directly to the paired client; send APNs only the minimum title/body/session routing data needed. Expose opt-in transcript synchronization only if a later general product needs it.

## Personal Self-Hosted vs General Product

| Dimension | Personal install | General product |
|---|---|---|
| Host and execution | One owned Mac or other machine; local harness installs/auth remain on that machine. | Each customer still needs a user-controlled host or isolated managed host; tenancy boundaries become critical. |
| Reachability | Existing Tailscale tailnet and its access policy; no public daemon port or vendor relay. Tailscale provides network reachability, not the service itself. [Tailscale connection docs](https://tailscale.com/kb/1452/connect-to-devices). | Either require customers to bring a tailnet, or operate a public relay/reverse tunnel and customer identity/device enrollment. The latter adds recurring infrastructure and abuse/security operations. |
| Notifications | Host daemon can hold one user's device token and deliver via APNs. No relay account is required if network path and provider are self-hosted. | Managed provider stores per-user/device tokens, routes pushes, handles revoked/rotated tokens, rate limiting, abuse, privacy requests and service uptime. |
| Live Activities | Native app can render; remotely updating it still needs host/provider to send ActivityKit APNs pushes. [Apple ActivityKit push flow](https://developer.apple.com/documentation/ActivityKit/starting-and-updating-live-activities-with-activitykit-push-notifications). | Same APNs requirement plus hosted service operations and multi-tenant correctness. |
| Distribution | Sideload/dev install is possible, but a free Personal Team has limits: app IDs and profiles expire after seven days, so it is not a good durable daily-use distribution method. Operator has Apple signing secrets/auth already provisioned; this is not a project blocker. [Apple Personal Team](https://developer.apple.com/help/account/basics/about-your-developer-account). | App Store/TestFlight distribution and Developer ID distribution require program membership. App and support operation must include signing, release and update maintenance. |
| Recurring cost | If the existing $99/year Apple Developer Program is already paid, its incremental cost for this project is $0 during the current membership term; count its annual renewal as a shared/sunk cost, not a new blocker. Existing host/network costs are also sunk. Optional cloud relay can be omitted. | $99/year Apple membership is the published fixed program fee, likely already shared by other work. Hosted relay/DB/observability/storage/egress/support add variable costs; amount depends on architecture and usage and should be priced after a deployment model is selected. |
| Push pricing | Apple docs describe APNs provider operation but I found no published per-message tariff; do not budget a per-push line item from these sources. Your provider host still has operating/network cost. | Same: APNs does not appear as a separately metered message fee in the official pages reviewed; your provider infrastructure is not free by implication. |

Apple Developer Program published price is $99 USD per membership year, with region-specific pricing possible. It includes distribution and capabilities such as push notifications. [Apple membership details](https://developer.apple.com/programs/whats-included/). APNs registration requires an app-specific token forwarded to a provider server; remote Live Activity updates require that server to send ActivityKit pushes. Apple Web Push avoids Developer Program membership but requires a Home Screen web app, user gesture, push subscription/key storage, and an internet-reachable web-push service. [APNs registration](https://developer.apple.com/documentation/usernotifications/registering-your-app-with-apns?changes=_1), [Web Push](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers).

If the product is monetized through App Store digital sales, Apple commission applies under the relevant program terms; this is not an operating cost for a free personal build. A paid app membership is not a relay/service budget.

## Framework Trade-Offs

| Approach | iPhone + polished Mac | Portability and practical trade-off |
|---|---|---|
| SwiftUI + SwiftTerm + separate iOS/macOS targets | Best fit for native keychain, microphone permissions, ActivityKit, Mac menu/window/keyboard workflows and platform ergonomics. Share domain code, not an assumption that the two UIs are identical. | UI stays Apple-only. A host protocol and portable daemon preserve later Windows/Linux options. Recommended now. |
| Tauri 2 | Web frontend plus Rust backend; official target set includes Linux, macOS, Windows, iOS and Android, and can integrate Swift/Kotlin where needed. | Stronger route if cross-platform desktop moves forward. A polished native terminal view, APNs/ActivityKit, keychain and mobile input need native plugin work; an xterm WebView is faster but less native. [Tauri overview](https://v2.tauri.app/start/), [prerequisites](https://v2.tauri.app/start/prerequisites/). |
| PWA | Fastest broad browser distribution and iOS Home Screen web push support on iOS/iPadOS 16.4+. | Weaker terminal/keyboard/mobile integration and no native ActivityKit/Watch surface. It does not satisfy the chosen polished native Mac/iPhone launch as well. Apple says Web Push does not require Developer Program membership. [WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/). |
| React Native | Mature native iOS interaction route with JS reuse. | Does not make the macOS product design or terminal embedding free; a macOS implementation is another platform surface. Less direct fit than SwiftUI for an Apple-first app, less broad desktop reuse than Tauri. |

SwiftUI's shared-code story is useful for the event model, data flow, settings and selected views. It does not mean one layout can provide a good phone terminal and a good Mac workspace without platform design. Use a shared Swift package plus platform-specific app targets, not a monolithic shared UI view tree.

## Voice and Dictation

Default flow: tap microphone, capture speech locally, show editable transcript, then send as a normal prompt. This retains a clear send boundary and avoids accidental shell execution. SpeechAnalyzer modules process audio locally according to Apple's docs. Do not request permissions until the user enters voice mode; microphone permission and speech-recognition use description must be configured appropriately.

For supported locales/devices, install Apple SpeechAnalyzer assets when requested and show their download/availability state. Keep WhisperKit as an optional on-device engine for coverage or accuracy gaps; model artifacts have their own download footprint and license conditions. Parakeet CoreML wrappers are technically viable (one Swift package declares iOS 17/macOS 14 and a roughly 450 MB model), but this is a less-established dependency and should be benchmarked on the target iPhone/Mac before adoption. [WhisperKit MIT](https://github.com/argmaxinc/whisperkit), [Parakeet CoreML package](https://github.com/mweinbach/parakeet-coreml-swift).

No cloud speech service is needed for this architecture. Device performance, locale support, system model assets, and user-granted microphone access remain product requirements.

## Acceptance Milestones

1. **Transport and terminal foundation:** SwiftTerm renders representative Jcode/Forge sessions through Herdr on iPhone and Mac; pane/session identity, text/key control, PTY resize, alternate screen, Unicode, bracketed paste, hardware keyboard, touch keyboard, scrolling and reconnect replay are correct. SSH host-key rejection and key storage behavior are explicit.
2. **Session continuity and privacy:** host daemon keeps tasks alive with the phone locked/disconnected, resumes from a sequence cursor without gaps/duplicates, supports per-device pairing/revocation, and never binds publicly by default. macOS can supervise a local session and iPhone can attach over the tailnet.
3. **Native UX:** Mac has multi-window/session switching, menus and shortcuts; iPhone has touch input controls and editable dictation; push deep-links to the correct session. Live Activity is displayed and updated only from real server events.
4. **Jcode adapter:** verify event hook payloads and correlate real approval/question requests with their response API. If only lifecycle notifications are available, report that limited capability instead of implying complete support.
5. **Forge adapter:** resolve the installed source/API and prove transcript streaming, resume/attach, actionable approval correlation and question answers before promising full support. Terminal-only or inferred status must be visibly identified.
6. **Product release gate:** publish the protocol and adapter boundaries, audit included licenses/notices, decide self-hosted-only versus hosted relay, and budget any server/update/support operation before broad distribution. Add Win/Linux host packages only after the stable protocol is accepted; Android remains out of initial scope.

No speculative calendar durations are assigned. Milestones separate proof of transport, correct harness control, native polish, and product operations.
