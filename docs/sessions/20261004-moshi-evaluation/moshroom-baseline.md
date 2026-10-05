# Moshroom Baseline for an Agent-Aware Apple Client

Research date: 2026-09-27  
Scope: public Moshroom source only; no clone, install, build, or repo mutation.

## Provenance and platform

- Canonical source link on [moshroom.app](https://www.moshroom.app/) resolves to [`alvarofranz/moshroom`](https://github.com/alvarofranz/moshroom), public branch `main`, inspected commit `1c896549496e1083b69fa5cadefff84f05be6ad3`.
- The repo is GPL-3.0-or-later ([COPYING](https://github.com/alvarofranz/moshroom/blob/1c896549496e1083b69fa5cadefff84f05be6ad3/COPYING)). The README grants an additional permission for App Store distribution of Moshroom's own code; bundled components retain separate licenses. Any fork/distribution should review this exception and the component licenses; the source is not a permissively licensed SwiftUI starter.
- Its Mac implementation is **Mac Catalyst**, not a separate AppKit application and not an iPad app running through Apple's “Designed for iPad” compatibility mode. The Xcode Moshroom app target sets `SUPPORTS_MACCATALYST = YES`, `SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD = NO`, and device families iPhone/iPad/Mac Catalyst (`Moshroom.xcodeproj/project.pbxproj:2616-2626,2666-2674`). `FRAMEWORKS.md` says the same Catalyst app runs on Apple Silicon and that its bundled Mac slices are arm64-only. The website advertises iOS 16.1+/macOS 13+, while this commit's app target shows iOS deployment target 17.6; resolve this site/project release skew before adopting a minimum OS target.
- Build instructions require full Xcode, a signing team, `get_frameworks.sh`, and `deploy.sh`. Most transport frameworks are prebuilt, checksummed XCFrameworks fetched from Moshroom's own GitHub releases, not built from the app source as part of normal setup. [`FRAMEWORKS.md`](https://github.com/alvarofranz/moshroom/blob/1c896549496e1083b69fa5cadefff84f05be6ad3/FRAMEWORKS.md), [`xcfs/Package.swift`](https://github.com/alvarofranz/moshroom/blob/1c896549496e1083b69fa5cadefff84f05be6ad3/xcfs/Package.swift).

## Stack and existing product foundation

- This is an Objective-C/Swift UIKit app with a custom terminal surface hosted in `WKWebView`; it is not built on SwiftTerm. `TermView.m` configures `WKWebView` and injects the bundled terminal JS (`Moshroom/Terminal/TermView.m:49-80,208-250`). `TermController.swift` is a `UIViewController` managing a `TermView`, `TermDevice`, and transport session (`Moshroom/Terminal/TermController.swift:134-178`). The reviewed terminal/composer path is UIKit/WebKit rather than SwiftUI/AppKit.
- Transport is a substantial native foundation: `mosh` 1.4.0; libssh for interactive SSH and SFTP; libssh2 for `ssh-copy-id`; OpenSSH key parsing; OpenSSL; Protocol Buffers; and `ios_system` for the local command prompt. `FRAMEWORKS.md` documents versions and licensing; `xcfs/Package.swift:19-38` pins the checksummed binaries and Swift package. The app says its server needs no installed daemon and describes SSH, Mosh, tmux, SFTP file browsing, file attachments, dictation/composer, quick keys, vault, and tabs ([product page](https://www.moshroom.app/), source [README](https://github.com/alvarofranz/moshroom/blob/1c896549496e1083b69fa5cadefff84f05be6ad3/README.md)).
- Moshroom already has a long-form native composer, dictation, file attachment/upload, and a deliberately read-only terminal view. The composer sends text as bracketed paste to the active terminal session (`Moshroom/Moshkitor.swift:35-51,423-460`); terminal input is handed through `TermView`/`TermDevice`. This is useful for remote TUI operation but is not a structured chat transcript.
- Session state is transport/tab-oriented: `SessionMeta` stores UUID, suspension, custom name, and connected host; `SuspendableSession` archives and resumes terminal sessions; `SessionRegistry` tracks those session objects (`Moshroom/SessionRegistry.swift:28-57,94-125`). `TermSessionPayload` defines transport payload start/suspend/resume/encode and exposes a generic `Session` (`Moshroom/Terminal/TermSessionPayload.swift:28-41`). Command-on-connect can launch `cd … && jcode` or `forge` in a shell, but inspected components do not define agent IDs, native transcript events, lifecycle state, or permission requests.

## Agent-adapter seam and fit

- A realistic adapter would sit beside the terminal transport, not pretend `TermController` is already a coding-agent session. Add an explicit agent session/reference model and adapter boundary that can launch or attach to Jcode ACP (and a separate Forge adapter), map host-side agent IDs to the right Moshroom tab, and render structured message/tool/status events in a new chat surface. Reuse the existing composer/file/voice UX for prompts and attachments; preserve the terminal tab as the raw TUI fallback.
- **Fork Moshroom** if the near-term goal is an iPhone/iPad + Catalyst client that already has SSH/Mosh, SFTP, files, voice, and a mobile-first composer, and GPL-3.0-or-later plus UIKit/WebKit/Catalyst are acceptable. It is a better native-terminal starting point than rebuilding transport and device UX from scratch.
- **Start a new SwiftUI client** if native AppKit desktop behavior or a clean chat-first architecture is a hard requirement, or if GPL terms are incompatible with distribution plans. Moshroom does not provide an agent transcript/approval layer, SwiftUI architecture, or true AppKit target; those are not recovered by changing an agent label.
- Moshroom is a product baseline/reference, not evidence of integration quality or maturity. The inspected repo snapshot establishes structure and dependencies only; no build or device behavior was tested.

## Source anchors

- [Current source tree at inspected commit](https://github.com/alvarofranz/moshroom/tree/1c896549496e1083b69fa5cadefff84f05be6ad3)
- [Terminal view (`WKWebView`)](https://github.com/alvarofranz/moshroom/blob/1c896549496e1083b69fa5cadefff84f05be6ad3/Moshroom/Terminal/TermView.m#L49-L80)
- [Terminal controller and session boundary](https://github.com/alvarofranz/moshroom/blob/1c896549496e1083b69fa5cadefff84f05be6ad3/Moshroom/Terminal/TermController.swift#L134-L178)
- [Session registry and transport payload protocol](https://github.com/alvarofranz/moshroom/blob/1c896549496e1083b69fa5cadefff84f05be6ad3/Moshroom/SessionRegistry.swift#L28-L57)
- [Transport dependency map](https://github.com/alvarofranz/moshroom/blob/1c896549496e1083b69fa5cadefff84f05be6ad3/FRAMEWORKS.md)
