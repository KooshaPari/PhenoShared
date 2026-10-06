# Moshi and Harness Support Evaluation

**Research date:** 2026-09-27  
**Decision scope:** iPhone-first control with polished macOS support; Windows/Linux can follow through a portable host protocol; Android is out of initial scope. Prefer no recurring vendor fee. Full support means native transcript/chat, send prompts, accurate status, structured questions and same-operation approvals, plus terminal access and alerts.

## Executive recommendation

1. **Best existing client candidate: Happier + Jcode ACP.** Its Custom ACP can launch `jcode acp`, which supports history/events, prompts, cancellation and known-ID attach/resume. Happier's Custom ACP is experimental; arbitrary existing-session discovery and typed permissions are unproven, and the installed Jcode binary's correspondence to the inspected source checkout is unresolved. This path does not solve Forge.
2. **For full Jcode + Forge control, plan an Apple-native client and host bridge.** Given the polished native macOS target, favor separate SwiftUI iPhone/macOS targets with SwiftTerm and a portable host bridge. Reuse Herdr for durable terminal/pane/session location, Jcode ACP/shared daemon for structured events, and the exact Forge fork's internal Rust stream plus a network-backed `UserInfra` question/permission broker. **Moshroom is the lower-effort terminal foundation only if Mac Catalyst/UIKit and GPL-3.0-or-later fit**; it provides terminal/composer/files/voice, not agent chat/approvals, and is not AppKit.
3. **Keep Moshi as the comparison/control product, not the assumed final answer.** Free covers SSH, two hosts, unlimited terminals, local dictation and five inbox actions; Pro gates Mosh/ET, auto-reattach, diff/preview, image paste and unlimited inbox actions. Jcode and Forge are generic-terminal Tier C agents in Moshi's documented managed integrations.
4. **Treat virtual-Codex projection as a bounded last-resort experiment.** No arbitrary transcript-registration, parser-compatibility, display-alias or approval-routing contract is documented. Require a visible `Jcode (virtual Codex)` or `Forge (virtual Codex)` identity and a separate session namespace.

## Capability matrix

| Option | iPhone + Mac | Transcript/chat + approvals/questions | Jcode route | Forge route | Cost/license view |
|---|---|---|---|---|---|
| **Moshi** | Native iPhone; Mac companion is a local browser UI. | Full for named supported harnesses; unsupported harnesses still get terminal only. | Tier C generic terminal; custom webhook can notify, but no managed transcript/action adapter. | Same terminal-only gap. | Free tier is useful; Pro gates several daily-driver features. Client source is not public in the checked repo; `moshi-hook` is binary. |
| **Happier** | iPhone app and downloadable macOS app. | Native-style chat/transcript and event/action display through provider protocol; custom ACP experimental. | `jcode acp` is a credible adapter; needs known session ID for loading existing Jcode session. New Happier-created sessions can be tracked by the provider workflow. | No verified ACP provider. | MIT and no subscription for client; user's agent/provider spend remains. Local speech models can avoid speech-provider recurring fees. |
| **Happy (original)** | iPhone, Android, web and macOS release. | Full built-in for Claude/Codex; generic ACP launcher exists. | `happy acp -- jcode acp` plausible, with known-session-ID limitation. | No verified provider. | MIT; default hosted encrypted relay, self-host available. Managed live voice has quotas and sends voice/context to ElevenLabs outside Happy E2EE. |
| **Moshroom** | UIKit app on iPhone/iPad plus Mac Catalyst (not AppKit). | Readable generic terminal, separate prompt composer; no agent-aware transcript/actions/notifications. Has native SSH/Mosh/SFTP, files and voice/composer UI. | Run `jcode` in terminal/tmux. | Run `forge` in terminal/tmux. | Source at commit `1c896549`; GPL-3.0-or-later with an additional App Store distribution permission for Moshroom's own code. Bundled transport dependencies have separate licenses. |
| **HAPI** | Native mobile source and PWA; no documented native Mac app. | Broad built-in agents, chat, questions/approvals and push. | No built-in Jcode/Custom ACP route documented. | No support verified. | AGPL-3.0; self-host source available. Native mobile build/signing required. |
| **Herdr + client** | Local installed Herdr CLI/socket; Moshi already has Herdr terminal/deep-link integration. | Pane state and terminal control; no structured transcript or same-operation typed approval. | Local integration marker exists; Jcode session metadata path reported. | Current marker exists but copied Jcode hook makes live Forge identity unknown. | Reuse installed CLI/socket contract. Herdr source license is unresolved across current source/blog; do not assume permissive reuse. |
| **Own native client** | SwiftUI iPhone + polished SwiftUI macOS. | Can meet full requirement with per-harness typed adapters and brokered responses. | ACP/shared-daemon adapter. | Rust API event stream plus bridge for questions and policy confirmation. | Personal deployment can have $0 incremental hosted-service cost; Apple Program cost is $99/year if membership is not already active. General product adds optional hosting, support and release operations. |

**Important:** running any CLI in a terminal is not harness support at the transcript/approval layer. Preserve true Jcode/Forge identity in session rows and notification text. A virtual Codex is only a parser-compatibility hypothesis, not native integration.

## What was audited

### Moshi product and pricing

Moshi is a local-first mobile SSH/Mosh/ET terminal plus a host hook daemon. It keeps the shell, repository, tool execution and agent subscription on the user's machine. Its support tiers distinguish a real generic terminal (Tier C) from normalized inbox events (Tier B) and transcript-backed Chat View/actions (Tier A). Its free tier is more than a demo, but Pro gates important persistent-session, network-resilience, preview and inbox capabilities. See [Moshi capabilities, OSS alternatives and pricing comparison](alternatives.md).

### Jcode

Jcode has an ACP stdio adapter, shared daemon protocol and internal hooks. ACP load/resume attaches by session ID and streams history/live events; ACP supports prompts and cancellation. The protocol includes permission requests in the standard, but the inspected Jcode mapper does not emit structured ACP permission/elicitation requests. Do not display Approve/Deny for a tool unless a held operation can actually receive that decision. The installed binary is marked `dev591df7ad5` dirty while the inspected checkout is `42cfcfde4`; source/feature correspondence is **UNKNOWN**. See [Jcode integration and virtual-Codex evidence gates](moshi-jcode-integration.md).

### ForgeCode / HeliosLite

Installed `/Users/kooshapari/.local/bin/forge` is `2.13.21-h.0.2.7`; binary SHA-256 matches the published HeliosLite release asset and source tag `db571577dd9ea93974fccafc94620ebe279b2ea2`. Its NDJSON stream is lossy (`type`, `empty` only) but can support coarse completion/activity alerts if a wrapper maps each process to a session. Saved transcript dump and resume exist; resume opens a new TUI process, not an active session attach API. `forge share` is disconnected from the running UI. The useful full integration seam is the internal Rust `API::chat`/`ForgeApp::chat` stream of typed `ChatResponse`; permission confirmations and follow-up questions are routed through TUI `ForgeInquire`, so a real network bridge must replace/extend `UserInfra`. No ACP endpoint found. See [exact-version source audit](forgecode-integration.md).

### Herdr

Use pane identity and Herdr session metadata to locate/reopen the terminal, then layer harness semantics on top. Herdr's terminal text/send-keys surface is not a transcript/action protocol. Current local integration markers alone do not prove runtime behavior. The installed 0.9.1 binary's source provenance is unknown, and its license record conflicts between repo and official blog. See [Herdr foundation and evidence limits](herdr-foundation.md).

### Apple-native recreation

For iPhone + polished Mac, the proposed long-term client is separate SwiftUI targets with shared domain/event code and SwiftTerm wrappers (not runtime-tested). Moshroom's source confirms a lower-effort terminal UX base, but its Mac target is Catalyst, its terminal is Objective-C/Swift UIKit + WKWebView rather than SwiftTerm, and its GPL-3.0-or-later license needs explicit acceptance. Rust/Go host bridge keeps a portable protocol for future Windows/Linux, while Herdr owns durable panes/sessions. Apple SpeechAnalyzer provides local speech where available, with optional local WhisperKit. APNs and remote Live Activity updates need a provider server; APNs docs show no per-message tariff, but a general product still bears provider/relay/hosting costs. The Apple Developer Program is published at $99 USD/year; the operator reports signing credentials already provisioned, so do not treat this as a blocker. See [native architecture, component licenses, and cost model](apple-native-recreation.md) and the [Moshroom source audit](moshroom-baseline.md).

## Recommended sequence and gates

```text
Moshi free baseline + Herdr terminal
                  |
                  v
Happier + Jcode ACP trial ---- Moshroom generic terminal trial
                  |                         |
                  +------------+------------+
                               v
                 decide which gaps are real
                               |
                  +------------+------------+
                  |                         |
        keep existing stack         build native SwiftUI client
                                   with Herdr + typed adapters
```

### Gate 1: pin baseline

- Record the Moshi app/host versions, actual entitlement, transports, hook coverage and current Jcode/Forge capabilities.
- Keep Moshi as the comparison control while evaluating alternatives against the full-support criteria.
- Use actual app/host versions; docs describe newer Moshi capabilities than installed `moshi-hook 0.3.25`.

### Gate 2: trial existing clients

- Happier: add `jcode acp`; separately verify new session launch and attach to a known existing ID. Confirm accurate provider identity and event replay. Do not assume `session/list` exists.
- Moshroom: source audit confirms a real SSH/Mosh/SFTP, file, voice/composer terminal foundation. If GPL/Catalyst are acceptable, test its iPhone and Mac Catalyst runtime with both CLIs over Herdr/tmux; confirm touch keyboard, persistence, reconnect and prompt delivery. Structured agent events remain new work.
- Herdr: inspect live pane/session IDs and state for Jcode and Forge after reconnect. In particular validate Forge's source marker before depending on it.

### Gate 3: define native parity

Before any client claims full support, it must:

- Show the true harness, host, project, pane/session and model where known; mark inferred status as inferred.
- Stream transcript, tool activity, turn completion/error and reconnect replay without loss/duplicates.
- Send a prompt and cancellation to the same running conversation, not a hidden duplicate process.
- Render genuine questions and choices; route the answer to the waiting request.
- Offer Approve/Deny only with an exact same-operation decision callback, with timeout/cancel and audit state.
- Deep-link notifications to the correct Herdr pane/session.
- Keep credentials and process execution on the user host; default to tailnet/private binding. For general product, isolate user/device/session data and run the provider service securely.

## Cost and scope framing

**Personal self-hosted:** reuse the existing host and Tailscale; no vendor relay is needed. Incremental recurring service cost can be zero if using local speech models and self-hosted push provider, while host/network energy and maintenance remain user-operated costs. Apple Developer Program membership is $99/year. If the existing membership is active, incremental cost is $0 for this project through the current term; provisioned signing secrets do not by themselves establish renewal payment.

**General product:** add hosted account/device management, push routing, optional relays, service monitoring, release/update pipeline and support. Users can still run their agents on their machines, but zero recurring vendor cost is not a sound assumption for managed service operations. Price after choosing deployment model; no monthly cloud amount is invented in this evaluation.

**Relative effort, without calendar estimates:** Happier + Jcode ACP is **low-to-moderate** for a Jcode-only trial because Custom ACP exists, but session discovery, typed permissions and Forge remain unresolved. Extending Moshroom is **moderate-to-high** if its source and GPL terms fit: terminal UX/SSH/Mosh/SFTP/voice/files exist, while structured transcript, approvals, notifications, Herdr mapping and adapters remain; Catalyst/UIKit may require substantial Mac polish work. SwiftUI + SwiftTerm is **high** because native iPhone/AppKit Mac polish and host bridges are new, but Herdr avoids rebuilding durable panes/sessions. A general hosted product is **highest** due account/device management, relay/push, operations, updates and support. No durations or numerical polish scores are assigned.

## Open questions and evidence boundary

- No app runtime UX trial, end-to-end live agent pairing, push delivery or reconnect exercise is represented here; this evaluation uses source/docs and local CLI/help evidence.
- Happier's Custom ACP is experimental. Jcode installed binary/source correspondence is unresolved. Forge approval behavior was source-audited at the exact installed release but not exercised at runtime. Herdr markers are not proof of live identity/events.
- Moshroom source audit was at `alvarofranz/moshroom` commit `1c896549`; it did not build or exercise the app. The website advertises iOS 16.1+/macOS 13+, while the audited Xcode target states iOS 17.6; resolve that release/source skew. Other third-party application claims also need hands-on qualification. Prices can vary by region/channel; check actual in-app checkout.
- Virtual Codex projection remains unproven because Moshi does not document a third-party transcript registration or display-alias contract. If explored, use a separate virtual state/session namespace and a clear `Jcode (virtual Codex)` / `Forge (virtual Codex)` label; never mix those IDs or files with real Codex data. Require all Gate 3 controls before presenting it as support.

## Detailed reports

- [Installable alternatives and pricing](alternatives.md)
- [Moshi and Jcode integration, including virtual-Codex feasibility gates](moshi-jcode-integration.md)
- [Exact installed ForgeCode/HeliosLite source audit](forgecode-integration.md)
- [Herdr session/pane foundation, local evidence and license caveat](herdr-foundation.md)
- [Apple-native iPhone/macOS recreation architecture and costs](apple-native-recreation.md)
- [Moshroom source, platform, dependency and license fit](moshroom-baseline.md)

Log redaction: The retained worker JSONL preserves timestamps and event order; captured process output, internal endpoints, local absolute paths, and machine-specific host details are redacted. The paired stderr retains timestamped diagnostic outcomes with endpoints and absolute paths redacted.
