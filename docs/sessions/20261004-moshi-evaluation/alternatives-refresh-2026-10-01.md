# Moshi alternatives refresh

**Research date:** 2026-10-01 (UTC)  
**Scope:** Installable OSS/commercial choices for iPhone-first control and polished macOS use, with direct Jcode/KCode and installed Forge/HeliosLite compatibility. This refresh uses current public primary sources plus the already recorded local audit; it does not inspect or modify product repositories or perform live-session tests.

## Recommendation

Keep Happier as the quickest installable comparison client and generic terminal path, but do not treat Custom ACP as a verified replacement for the active native HarnessDesk integration. Happier now documents broad desktop/iOS availability, free open-source use, self-hosting, and generic ACP backend configuration. Its own capability table still marks Custom ACP experimental, with no resume-by-agent-session-ID or resume-candidate browsing; advertised tool/permission bridge support is also experimental. Those limits matter for attaching to already-running sessions and safely returning same-operation approvals.

For the full target (native-feeling Mac and iPhone, exact Jcode/Forge identity, transcript/status, original question and approval callbacks), the native HarnessDesk + per-harness bridges remains the best-fit route, conditional on the project's current native integration and device acceptance gates. The OSS alternatives are useful controls and terminal foundations, not equivalent substitutes. Moshroom is the leading no-subscription Apple terminal companion, but is not an agent control plane.

**Confidence:** high for documented install surfaces, licenses, and stated ACP capability gaps; medium for product fit based on documentation; low/unknown for hands-on UX, installed-version behavior, and whether generic ACP preserves an existing terminal's identity or ownership semantics.

## Comparison

| Option | iOS + macOS availability | Jcode/KCode | Installed Forge (HeliosLite) | License / cost | Assessment |
|---|---|---|---|---|---|
| **Happier** | iOS App Store, downloadable macOS desktop, web, and CLI/daemon installers documented. Desktop framework/native AppKit quality not established by these sources. | Custom ACP accepts a configured command and appears as a backend. Current capability matrix says Custom ACP is experimental and does not claim resume-by-ID or candidate browsing. KCode current ACP source has `session/load`, `session/resume`, `session/prompt`, and `session/cancel`; no `session/list` branch or `RequestPermission` symbol found. | No first-party HeliosLite/Forge provider documented; generic ACP works only if that CLI actually implements ACP. Existing audit found no ACP endpoint for the installed fork. | MIT; project describes itself as free/open source and self-hostable; agents/model usage still consumes the user's existing provider account or API spend. | Best ready-to-install general control client to trial; not proven to meet existing-session attach and exact approval semantics for these harnesses. |
| **Happy (original)** | iOS and macOS desktop downloads documented. | Generic `happy acp -- <command>` is a potential ACP launch route; existing session attach and permission semantics depend on the wrapped ACP implementation. | No verified provider for installed HeliosLite. | MIT; hosted relay or self-host path; voice has separate provider/quota costs per prior evaluation. | Secondary installable control-client comparison; does not remove the adapter work. |
| **Moshroom** | App Store iPhone/iPad app and Mac support are documented; prior source audit identified its Mac target as Catalyst. | Run KCode in SSH/tmux; generic terminal only. | Run Forge in SSH/tmux; generic terminal only. | GPL-3.0-or-later with an additional App Store distribution permission for Moshroom's own code; free app distribution. | Best Apple terminal companion when terminal/prompt composer is sufficient. No transcript-aware agent status or structured approval/question cards. |
| **Moshi** | Native iPhone app; Mac offering documented as browser-based local companion rather than native Mac app. Compatibility of the installed `moshi-hook` build and current Desktop entitlement remain unknown. | Generic terminal; published managed-hook list does not establish KCode support. | Generic terminal; managed hooks do not establish HeliosLite support. | Proprietary client; free tier plus paid Pro entitlements, with current actual in-app price needing confirmation. | Keep as baseline/control product. It does not currently establish managed support for both target harnesses. |
| **HAPI** | Native mobile source/PWA; no documented native macOS app. | Generic ACP is possible only if configured and supported by the actual agent path; no direct KCode integration verified. | No direct HeliosLite integration verified. | AGPL-3.0. | More self-host/control-plane flexibility, but weaker Mac fit and higher setup burden. |
| **HarnessDesk + native adapters** | Project's intended SwiftUI Mac/iPhone targets; device/release acceptance still in progress. | Dedicated Jcode/KCode adapter. | Dedicated Forge/HeliosLite bridge. | Project-owned; no third-party client license constraint. Hosting/relay costs depend on deployment. | Best match to required identity and callback behavior, subject to completion of current acceptance work. |

## Current primary-source evidence

- Happier README identifies the project as open source, self-hostable, and end-to-end encrypted; documents iOS, macOS desktop, web, and CLI installation. [Repository README](https://github.com/happier-dev/happier/blob/dev/README.md) · [MIT license](https://github.com/happier-dev/happier/blob/dev/LICENCE)
- Happier Custom ACP docs say the feature is experimental, configurable with command/args/env/backend metadata, and generic rather than bespoke. [Custom ACP](https://docs.happier.dev/agents/custom-acp)
- Happier's current capability matrix lists Custom ACP resume-by-ID and candidate browsing as unavailable, and labels Custom ACP `native_mcp` tools experimental. It cautions that ACP listing alone does not prove terminal attachment, live takeover, transcript following/import, or writer safety. [Agent capabilities](https://docs.happier.dev/agents/capabilities)
- Current public KCode `master` ACP dispatcher routes `session/load`, `session/resume`, `session/prompt`, `session/cancel`, and `session/close`; source text contains no `session/list` or `RequestPermission` match. This is source inspection, not a claim about any installed binary. [KCode ACP source](https://github.com/KooshaPari/KCode/blob/master/src/cli/acp.rs)
- Moshroom's official product page describes iPhone, iPad, and Mac SSH/Mosh terminal support. The prior source audit remains the basis for Catalyst and GPL details; this refresh did not independently re-audit every bundled dependency. [Moshroom](https://www.moshroom.app/) · [App Store](https://apps.apple.com/us/app/moshroom/id6785947810)
- Moshi public docs describe the hook integration and product tiers; public developer account repositories found in the prior audit were integrations/packaging, not the mobile client. [Hook support](https://getmoshi.app/docs/hooks) · [Subscription tiers](https://getmoshi.app/docs/subscription)
- Happy's project README documents macOS and iOS downloads and identifies MIT licensing. [Happy Desktop](https://github.com/slopus/happy-desktop)

## Decision and next verification

1. Use Happier as an installable comparison/control client if needed, and configure separate visible backend identities for Jcode/KCode and Forge. Do not represent Custom ACP as safe approval support until the live ACP implementation demonstrates held-operation response and disconnect behavior.
2. Preserve HarnessDesk as the integration target for the complete requirement. The current session's adapter callbacks and corrected lifecycle work are stronger task-specific evidence than generic support claims, but remain separate from a full native/device/release acceptance result.
3. Use Moshroom only for terminal-focused evaluation. Its value is a polished Apple SSH/Mosh surface, not agent-aware collaboration.
4. Recheck the installed KCode and Forge binary/source SHAs before relying on public `master` findings. For Happier, verify the exact stable app/CLI pair and run a controlled bridge test before claiming production readiness.

## Evidence limits

- No public source search establishes the current binary SHA or full feature parity for the installed KCode or HeliosLite Forge binary.
- No live UX test was performed in this refresh. Screenshots and screen recordings were not used.
- Public docs establish product claims and declared capabilities, not runtime correctness. In particular, an ACP capability declaration is not proof of same-session attachment or approval response delivery.
- Pricing and store availability can vary by storefront, account, and date; use the actual purchase screen for a spend decision.

## Happier Custom ACP practical acceptance addendum (2026-10-01)

### Can we smoke-test it now without installation or an account?

**No product-level smoke is available under those constraints.** Happier's documented Custom ACP flow is configured in the installed app under Settings → AI & Agents → AI backends, then launches a configured local ACP CLI. Happier explicitly recommends pointing it at a local ACP stub/test harness during development, but that still requires a runnable Happier build, a configured machine, and a spawned child process. The public docs do not describe a browser sandbox, hosted mock runner, or no-account/no-disk test endpoint. The source docs also state that `dev` requires matching dev releases and a self-hosted dev server for the web UI; the hosted cloud is stable. No matching local build/account was used here.

A source-inspection/documentation smoke is possible (and done): confirm the Custom ACP settings schema and generated capability declarations. It cannot establish that the app launches the backend, renders the transcript, returns question/permission choices to the same operation, or recovers after disconnect. Do not count it as integration acceptance.

### Documented capability limits for this use case

| Need | Current public evidence | Current disposition |
|---|---|---|
| Configured named Jcode/Forge backend | Custom ACP accepts command, args, env, transport profile, auth metadata, and capability hints; backend can appear in the new-session picker. | Launch of a fresh synthetic ACP process is plausible; exact per-harness identity and runtime compatibility still require a smoke. |
| Existing-session discovery | Capability table marks Custom ACP resume-by-ID and resume-candidate browsing as unavailable. Docs state listing does not prove terminal/ACP identity, takeover, writer safety, transcript following/import, or terminal attachment. | Gap against attaching to a Jcode/Forge session already created outside Happier. |
| Transcript and activity | Docs say the generic runtime surfaces what the CLI exposes; no Custom ACP specific end-to-end transcript acceptance result was found in the public docs searched. | UNKNOWN for a controlled custom fixture; test. |
| Questions and same-operation approvals | Custom ACP's `native_mcp` tools are labeled experimental; permissions default is configurable. Docs caution that actual behavior depends on the provider/runtime. | Do not infer typed question or permission reply correctness from UI cards/defaults. Require request/response correlation proof. |
| Authentication | Custom ACP auth/readiness is per backend and manual-only in the capabilities table. | A no-credential fixture can test unauthenticated transport mechanics, but not real provider auth. |
| Local isolated test path | Docs explicitly mention a local ACP stub/test harness. | Supported as a developer strategy, but the docs do not publish a ready-made fixture command or a zero-install runner. Exact fixture API/version is UNKNOWN. |

Sources: [Custom ACP](https://docs.happier.dev/agents/custom-acp), [generated agent capability matrix](https://docs.happier.dev/agents/capabilities), [permissions](https://docs.happier.dev/sessions/permissions), [repo-local development and matching build notes](https://github.com/happier-dev/happier/blob/dev/apps/docs/content/docs/deployment/repo-local.mdx), [Happier README / stable-vs-dev deployment notes](https://github.com/happier-dev/happier/blob/dev/README.md).

### Release/test criteria for a future disposable synthetic-session run

Run only after a disposable Happier build/account or self-host test stack and isolated fixture are available. Use a fresh temporary machine/home namespace and synthetic project, with an ACP fixture that makes no model-provider calls and writes no files outside its temp directory. Do not use existing session IDs or any paired production account/session.

1. **Launch and identity:** configure two distinct Custom ACP definitions labelled `Jcode test fixture` and `Forge test fixture`; verify command/args/env separation, truthful labels in picker, session row, transcript, and notification; reject missing/invalid command with actionable state and no silent fallback.
2. **Transcript/status:** fixture emits initialize/capability metadata, assistant deltas, tool start/update/end, idle/completed, and an agent question. Confirm ordering, terminal states, duplicates, and malformed/unknown events. Assert no fabricated native status.
3. **Held operation approval:** fixture sends one permission request with unique request ID and two choices, then blocks on that response. Approve one choice in the app; fixture must observe exactly that choice on the same request ID and release the blocked operation exactly once. Repeat for reject/cancel, timeout, and late response; prove no stale/duplicate approval is applied to a later operation.
4. **Agent question:** fixture sends a structured question with typed choices, blocks on the matching response, and verifies the exact answer and request correlation. Test free-text only if the advertised ACP method/schema supports it; otherwise record unsupported.
5. **Disconnect/reconnect:** disconnect while transcript is streaming and while permission/question requests are pending; reconnect, verify durable history and one visible pending request, then reply once. Verify stale client response rejection and fail-closed behavior if response ownership is lost.
6. **Fresh-process resume:** since Custom ACP is documented without resume support, do not claim resume acceptance unless that capability changes. If candidate browsing/ID resume is added, create a brand-new synthetic fixture session, restart the runner, list only fixture-owned candidates, resume by exact ID, verify continuity and single-writer ownership; negative-test an unknown/foreign ID.
7. **Security and cleanup:** assert fixture env isolation, no secrets in logs/transcript, only the configured temp root is writable, no process remains after cancel/exit, and temporary fixture data is removed. Capture CLI/test logs only; no screenshots or recordings.
8. **Reproducibility:** record Happier app/CLI/server SHAs, Custom ACP fixture SHA, fixture protocol version, exact scenario outcomes, and test logs. Pass only when all deterministic positive and negative cases pass on the release candidate build; separate local fixture evidence from real Jcode/Forge support claims.

Until that run is possible, acceptance state remains **UNKNOWN** for Happier Custom ACP's question rendering, permission round-trip, transcript fidelity, and disconnect recovery; documented session-resume/listing gap is **unsupported** for the current Custom ACP capability row.

## Moshi extension and custom-agent API refresh (2026-10-02)

### Finding

Moshi has **no documented general custom-agent/session-provider registration API** comparable to an ACP provider plugin. Its current Chat View architecture is explicitly transcript-reader + multiplexer input: Moshi detects a supported agent's native session ID, reads that agent's local transcript through the host gateway, then sends prompts and supported action replies into the same tmux/Herdr pane. The official docs say there is no protocol bridge and agents must be added by teaching Moshi to read their transcript. Current release docs list `jcode` as a Tier A Chat View integration and list a `[hooks]` config install target for Jcode. This is a first-party integration for a Jcode-shaped runtime, not evidence of an arbitrary extension API.

For **Forge/HeliosLite**, the docs list it neither in Tier A (Chat View) nor Tier B (managed agent-aware hooks); it remains Tier C terminal-compatible. A host-resident integration can post structured event updates to `POST /api/v1/hosts/:hostId/events`, which supports inbox/push and Live Activity lifecycle. Public documentation does not establish that this endpoint registers an agent/provider, chooses a custom display identity/icon, indexes transcript messages, registers a new Chat View parser, or defines a complete correlated approval-answer callback contract. Treat those as **UNKNOWN/unsupported by documented API**. The public custom `/api/webhook` API only sends a notification.

Moshi's public deep links can focus an already-active terminal card and, on current versions, a specific tmux or Herdr pane. They do not discover a remote pane, create a saved-host connection, or register a new provider/card. Do not use the documented-as-internal `moshi://terminal/...` route as an integration seam.

### Exact fit by harness

| Need | Jcode/KCode | Forge/HeliosLite |
|---|---|---|
| Launch and terminal persistence | Run the CLI in Moshi's regular terminal inside tmux/Herdr. | Same generic Tier C terminal path. |
| Native transcript/chat | Official Moshi docs now list `jcode` in Chat View; `moshi-hook install` documents writing Jcode's `[hooks]` config. | Not listed in Tier A/B; no public custom parser/session-provider registration documented. |
| Current fork compatibility | **UNKNOWN.** The public documentation does not state the supported Jcode version, transcript schema, installed-binary identity, or KCode-fork compatibility. Do not infer from the `jcode` executable name alone. | Not documented as a built-in supported agent. |
| Prompt and approvals | For supported Chat View requests, prompts/actions go to the same live terminal and unsupported prompts fall back to TUI. Actual KCode fork behavior still needs a controlled witness. | Host-event endpoint permits structured events; exact custom-source identity and request/response callback semantics are undocumented. |
| Pane/session identity | Chat View header identifies the agent and mux session; public links can focus an already-active card's pane. | Same terminal/pane links can focus an existing active card; events alone do not create/register a card. |

Sources: [Moshi Chat View architecture, requirements, agents, and actions](https://getmoshi.app/docs/chat-view), [hook tiers and managed Jcode hook target](https://getmoshi.app/docs/hooks), [host events, notification webhook, and public mux deep links](https://getmoshi.app/docs/notifications), [install Moshi Desktop](https://getmoshi.app/docs/install-desktop).

### Current product and local install evidence

- The App Store currently lists **Moshi 3.15.4** (as of the page fetched 2026-10-02), describes iOS/iPadOS/Apple Watch support, and offers a Mac-compatible listing requiring macOS 12+ on Apple Silicon. The separate desktop docs describe a local browser client at `127.0.0.1:24544` and a thin native menu-bar client over the local hook daemon. [App Store version history and compatibility](https://apps.apple.com/us/app/moshi-herdr-tmux-on-ssh-mosh/id6757859949) · [Desktop install/architecture](https://getmoshi.app/docs/install-desktop)
- Local CLI-only/process-scoped inspection found `/opt/homebrew/bin/moshi-hook`, `/opt/homebrew/bin/moshi`, installed `moshi-hook 0.3.25`, with a `moshi-hook serve` process running. No Moshi `.app` was found in `/Applications` or `~/Applications`; that does not determine whether the iOS app is installed on a separate device. No UI or account data was inspected.
- Current official Homebrew formula is **0.4.13** and distributes an architecture-specific macOS `MoshiHook.app` bundle plus `moshi-hook`/`moshi` symlinks; the local daemon is therefore behind the currently published formula. The installable host binary is available for Apple Silicon and Intel macOS. [Official Homebrew formula](https://raw.githubusercontent.com/rjyo/homebrew-moshi/main/Formula/moshi-hook.rb) · [Tap install guide](https://github.com/rjyo/homebrew-moshi)
- Moshi's mobile/Mac app source and `moshi-hook` implementation source license were not found in the official distribution sources inspected. The tap publishes downloadable binaries; do not label the client MIT/open source or infer a redistribution license. **License: UNKNOWN from these sources.** App Store price SKUs are region/channel dependent; the US listing includes Pro monthly, annual, and lifetime SKUs. The user's actual purchase/entitlement remains UNKNOWN without app/account access. [US listing](https://apps.apple.com/us/app/moshi-herdr-tmux-on-ssh-mosh/id6757859949) · [tier details](https://getmoshi.app/docs/subscription)

### Practical recommendation

1. For Jcode/KCode, use Moshi's **documented built-in Jcode hook/Chat View path** as the shortest real-world comparison. First update the host `moshi-hook` from the locally observed 0.3.25 to a current release through the operator's normal package process; no update was performed here. Then qualify the exact KCode binary with a fresh synthetic session. Confirm transcript detection, identity, prompt input, a held question and approval response, cancel, disconnect/reconnect, and same-operation correlation. The source-format/version match is a release gate.
2. For Forge, use terminal plus Herdr/tmux persistence. A separate host bridge could emit structured event/inbox/Live Activity updates via the documented host event endpoint, but this is not a substitute for Chat View or an agent-provider API. Before relying on approval actions, obtain or test a documented event-response contract with the vendor; keep action routing **UNKNOWN** until verified.
3. If the requirements include true Moshi-native Forge Chat View, custom agent identity, and registration of transcript/actions/panes, the evidence supports requesting a first-party parser/provider extension contract from Moshi or maintaining the separate native client/adapter path. No documented public API presently closes that gap.

### Evidence limits

- These are docs/App Store/Homebrew artifact claims plus local binary/path/process inspection; no UI or live agent session was opened.
- Public source/docs do not identify which Jcode implementation/version the built-in parser supports; exact KooshaPari KCode compatibility is **UNKNOWN**.
- Event API docs provide an example request and event categories but do not specify custom `source` validation/label behavior, pending approval lookup, callback transport, or request ID correlation for arbitrary third-party agents.
- App Store availability establishes installability, not polished native AppKit architecture or local entitlement. App-specific code license and the Moshi mobile service license were not established.

## Isolated Jcode smoke feasibility on the installed Moshi hook (2026-10-02)

### Result: current local install cannot run the documented Jcode hook path

Read-only CLI output from the local install:

```text
moshi-hook 0.3.25
moshi-hook install --help
  --target strings subset of agents to install
  (claude,codex,opencode,gemini,antigravity,cursor,kimi,qwen,grok,omp,pi,hermes)
```

A bounded probe ran `moshi-hook install --target jcode` with `HOME` redirected to a fresh `/tmp` directory. Result:

```text
jcode -> skipped (unknown install target: "jcode")
```

No file was emitted under the temporary home, and the normal home/config, running service, paired host, UI, and session were not accessed. This is direct evidence the locally installed 0.3.25 CLI cannot install the current documented Jcode hook through its supported target selector. It does not disprove Jcode integration in current Moshi releases: current docs and Homebrew release metadata are newer (docs list Jcode; formula is 0.4.13).

### Exact blocker and what remains unknown

- **Confirmed blocker:** installed 0.3.25 does not expose `jcode` in `install --target`; attempting the documented target is rejected before it writes config.
- **No generic provider interface found:** CLI help offers a fixed install-target list, not a command to register a custom transcript parser, session provider, display identity, or action adapter.
- **Synthetic parser fixture remains unavailable:** the public Chat View docs say Moshi reads agent-specific local transcript data and uses the mux for prompt/action responses, but do not publish the Jcode transcript schema/parser contract or a ready-made synthetic transcript fixture. Fabricating files or guessing internal gateway routes would not qualify as a safe compatibility test.
- **Consequently, current local acceptance is `NOT RUN` for KCode/Jcode Chat View.** Terminal/Tmux/Herdr use and generic webhook notifications do not establish Chat View compatibility.

### Minimal future POC entrypoint

1. On a disposable test host/home, install the published current `moshi-hook` (the official formula observed at 0.4.13) and pair only a disposable Moshi test device/account. Keep production host config and running service untouched. Confirm `moshi-hook install --help` lists `jcode`; then install only that target against the isolated Jcode config.
2. Create a fresh disposable Jcode/KCode session inside a fresh tmux or Herdr pane using a temp `JCODE_HOME` and a local deterministic/mock provider, with no existing session IDs, repo data, or production credentials. This avoids model calls and ensures transcript/session state is synthetic.
3. Connect the disposable Moshi client to the test host and confirm detection, separately rendered Jcode identity, transcript catch-up/live ordering, prompt delivery to the same pane, one held structured question, one held permission request with exact response correlation, reject/cancel, and reconnect recovery. Stop if the available mock cannot generate the transcript schema recognized by the current Jcode parser; request a vendor fixture/schema instead of imitating private internals.
4. Record exact Moshi app/hook versions and hashes, KCode SHA, temporary-home paths, and CLI/test logs. Do not make an acceptance claim for the KCode fork unless all required interactions pass on that exact binary. App version observed from the current App Store is 3.15.4; the Mac App Store listing supports Apple Silicon macOS.

No hook update, install, pairing, app launch, or live session was performed in this feasibility check.

## Moshi Jcode hook contract vs KCode public source (2026-10-02)

### Source provenance and limit

The official Homebrew formula publishes **moshi-hook 0.4.13** as architecture-specific binary archives (`MoshiHook.app`/`moshi-hook`) from `cdn.getmoshi.app`; the tap itself is a packaging formula and does not expose the Moshi hook implementation or a `license` field. The official Moshi docs identify Jcode as Tier A and state that `moshi-hook install` writes to the `[hooks]` table in Jcode's config. They do **not** document the generated command strings, exact hook keys/values, Jcode transcript parser, stdin/stdout schema for the Moshi script, or callback correlation implementation. Therefore the exact Moshi-generated config cannot be independently audited from its current public source materials. [0.4.13 formula](https://raw.githubusercontent.com/rjyo/homebrew-moshi/main/Formula/moshi-hook.rb) · [Moshi hook docs](https://getmoshi.app/docs/hooks)

KCode comparison below uses the public `KooshaPari/KCode` `master` source snapshot at commit [`046ea2af5e01e84449f65d086510b51152360215`](https://github.com/KooshaPari/KCode/commit/046ea2af5e01e84449f65d086510b51152360215) (commit date 2026-09-20). Public default-branch source can differ from the installed KCode binary; this is source-contract evidence, not installed-binary qualification.

### Exact KCode hook configuration accepted by that source

`[hooks]` accepts `turn_start`, `turn_end`, `session_start`, `session_end`, `pre_tool`, and `post_tool`, plus `pre_tool_timeout_ms`. Each command value accepts one command string or an array of command strings. Env overrides are `JCODE_HOOK_TURN_START`, `TURN_END`, `SESSION_START`, `SESSION_END`, `PRE_TOOL`, `POST_TOOL`, and `PRE_TOOL_TIMEOUT_MS` (with `JCODE_HOOK_` prefix). See the [hook config types](https://github.com/KooshaPari/KCode/blob/046ea2af5e01e84449f65d086510b51152360215/crates/jcode-config-types/src/lib.rs) and [lifecycle hook docs](https://github.com/KooshaPari/KCode/blob/046ea2af5e01e84449f65d086510b51152360215/docs/HOOKS.md).

| Hook | KCode execution semantics | Fields / payload |
|---|---|---|
| `turn_start` | Observer, detached, fire-and-forget | `MODEL`, `SOURCE` (`chat`/`resume`/`ambient`) |
| `turn_end` | Observer, detached, fire-and-forget | `STATUS`, `DURATION_MS`, `MODEL`, `LAST_ASSISTANT_TEXT` (up to 4,000 chars) |
| `session_start` | Observer, detached, fire-and-forget | `SOURCE` (`create`/`resume` in current source; docs also describe attach in one path) |
| `session_end` | Observer, detached, fire-and-forget | close event |
| `post_tool` | Observer, detached, fire-and-forget | `TOOL_NAME`, `STATUS`, `DURATION_MS`, `OUTPUT_BYTES` |
| `pre_tool` | Synchronous gate before each tool; default wait is 5,000 ms | `TOOL_NAME`; full tool-input JSON on stdin and truncated `TOOL_INPUT` field. Exit 0 allows; exit 2 blocks and returns stderr to the model; timeout, spawn failure, or any other exit fails open. |

All hooks receive `JCODE_HOOK_EVENT`, `JCODE_HOOK_SESSION_ID`, `JCODE_HOOK_CWD`, `JCODE_HOOK_PAYLOAD` (JSON mirror, max 16 KB), and `JCODE_HOOKS_DISABLED=1`. Observer processes have stdin/stdout/stderr detached to null, so they cannot hold an interactive question or return a response. The source also has a `turn_start` field that is missing from the public `docs/HOOKS.md` config example; use the pinned config types as the source-level accepted schema.

### ACP interaction comparison

KCode's public ACP dispatcher handles `initialize`, `session/new`, `session/load`, `session/resume`, `session/prompt`, `session/cancel`, `session/close`, and session model/config-option methods. Unknown standard requests return `METHOD_NOT_FOUND`; the code contains no `session/request_permission` handler. [ACP dispatcher](https://github.com/KooshaPari/KCode/blob/046ea2af5e01e84449f65d086510b51152360215/src/cli/acp.rs)

The KCode core wire protocol separately defines a correlated `StdinRequest` (`request_id`, prompt, password flag, tool-call ID) and a `stdin_response` request. The ACP `EventMapper` handles text, tool lifecycle, generated image, selected status/usage events, but has no `StdinRequest` branch; its wildcard returns no ACP update. Thus this core interactive prompt path is not exposed through this ACP adapter. This is a concrete mismatch for clients expecting typed remote question/approval operations over ACP. [Core wire protocol](https://github.com/KooshaPari/KCode/blob/046ea2af5e01e84449f65d086510b51152360215/crates/jcode-protocol/src/wire.rs) · [ACP event mapper](https://github.com/KooshaPari/KCode/blob/046ea2af5e01e84449f65d086510b51152360215/src/cli/acp.rs)

Moshi's Jcode integration is **not documented as ACP**: Moshi says Chat View reads the local agent transcript and sends prompts/actions through the existing multiplexer. Therefore ACP's missing permission method does not, by itself, prove Moshi's first-party Jcode Chat View fails. The separate lifecycle hook contract can provide turn/session/tool boundary events, but the private Moshi implementation details and KCode live callback compatibility remain unknown.

### Compatibility assessment

| Surface | Evidence-based assessment |
|---|---|
| Config container/key shape | Compatible at a high level: both document Jcode's `[hooks]` table, and KCode accepts lifecycle command strings/arrays. Exact generated Moshi table and commands are **UNKNOWN** because 0.4.13 source is not public in the inspected distribution. |
| Session/turn/tool status | Potentially compatible: KCode provides lifecycle observers and session IDs/CWD/payload; Moshi documents normalized session/tool/turn event categories. Exact event-to-category mapping and required fields are **UNKNOWN**. |
| Transcript-backed Chat View | Public Moshi claims Jcode Tier A and reads the local transcript. The accepted KCode transcript format, parser version range, fork-specific path handling, and display identity binding are **UNKNOWN** from public source/docs. |
| Approval/question from Moshi | Not implementable through KCode observer hooks alone. The only external gate is generic `pre_tool`, which receives every tool call and blocks via exit 2; it is not a distinct permission-request event, does not expose an approval request ID/choice schema, and can fail open on its timeout. Whether Moshi's built-in Jcode implementation routes responses through the TUI/multiplexer or another private channel is **UNKNOWN**. |
| ACP remote interaction | Incompatible for structured permission/question callbacks in current public KCode ACP source: no request-permission route; the core `stdin_request` event is not mapped into ACP. Existing session/prompt/cancel methods do not establish approval support. |

### Updated POC acceptance gate

Treat the current evidence as: **config shape plausible; lifecycle events plausible; first-party Moshi/KCode integration unverified; structured ACP approval unsupported by current public KCode source.** A future synthetic POC must pin both Moshi app/hook versions and exact KCode SHA, inspect the generated `[hooks]` block only in a disposable `JCODE_HOME`, then run a fresh synthetic session in a temp multiplexer. Acceptance must separately prove transcript read/catch-up, same-pane prompt delivery, one structured question and one held permission callback, exact request correlation, cancel/reject, and reconnect. If the current KCode public interface cannot deliver a structured approval response to that held request, stop and mark the gap; do not synthesize approval semantics through `turn_end`/`post_tool`, or repurpose generic `pre_tool` without a vendor-supported request/response contract.

## Moshi 0.4.13 Jcode install probe (2026-10-02)

A disposable install probe was run after checking disk headroom (54 GiB available). It downloaded the official Apple Silicon archive to `/tmp`, verified its SHA-256 against the current Homebrew formula, extracted it under the same temporary root, and ran the archive's own `moshi-hook install --target jcode` with `HOME`, `XDG_CONFIG_HOME`, `TMPDIR`, and `PATH` isolated. A stub `jcode` executable was on the temporary `PATH`; it recorded invocations and was not called. No pairing command or daemon command was run.

Observed:

```text
verified moshi-hook 0.4.13 archive sha256=ff7dd2af10e49f478d9bfce719a8c551581438d0053088ed5195dfe70feabf3a
moshi-hook 0.4.13
jcode -> installed
Hooks are installed but the moshi-hook daemon isn't running.
```

The daemon message was informational. The command did not attempt to start a daemon. A post-run search under the temporary `HOME` found exactly one file: `.jcode/config.toml`; the temporary root, archive, extraction, stub, and config were removed on exit. No global config, Homebrew state, real service, pairing, session, or UI was touched.

Generated config:

```toml
# moshi-hook: managed jcode hooks - begin
[hooks]
session_start = "'<temp>/MoshiHook.app/Contents/MacOS/moshi-hook' jcode-hook"
turn_start = "'<temp>/MoshiHook.app/Contents/MacOS/moshi-hook' jcode-hook"
turn_end = "'<temp>/MoshiHook.app/Contents/MacOS/moshi-hook' jcode-hook"
session_end = "'<temp>/MoshiHook.app/Contents/MacOS/moshi-hook' jcode-hook"
# moshi-hook: managed jcode hooks - end
```

This confirms the current installer emits only `session_start`, `turn_start`, `turn_end`, and `session_end`, all pointing to the same executable and `jcode-hook` argument. It emits neither `pre_tool` nor `post_tool`, and does not change `pre_tool_timeout_ms`.

### Comparison to the PR #10 source

Historical comparison snapshot (2026-10-01): PR #10 was at `5ad1daf749c87f51682834c211fa2b62a3810664`; this is not its current head. The 2026-10-04 traceability inventory records the later PR #10 head `09680ac232218b222ab6334f6128ffd88a4ccbdc`, which remains open and draft. This source comparison does not assert merge. Its accepted source config retains the same `[hooks]` keys/command representation, and adds a `GateDecision::Ask` path: a configured `pre_tool` hook can exit 3 to ask the connected ACP interaction controller to hold the exact operation. That hold path is explicit opt-in; unavailable broker, cancellation, denial, or broker timeout prevents execution. [PR #10 head and receipt](https://github.com/KooshaPari/KCode/pull/10) · [PR-head hook implementation](https://github.com/KooshaPari/KCode/blob/5ad1daf749c87f51682834c211fa2b62a3810664/crates/jcode-base/src/hooks.rs) · [PR-head ACP broker path](https://github.com/KooshaPari/KCode/blob/5ad1daf749c87f51682834c211fa2b62a3810664/src/cli/acp/interactions.rs)

**Config-level result:** Moshi 0.4.13's generated four keys are accepted by the PR #10 KCode hook schema, including `turn_start`; the command representation is a shell-parsed string, matching KCode's hook command parser. The generated block is a lifecycle/telemetry integration, not a tool-gate integration: no generated `pre_tool` means this installer does not opt into PR #10's exit-3 exact-operation hold or ACP broker. This probe did not execute any generated callback.

**Remaining unknowns:** whether the private `jcode-hook` handler accepts KCode PR #10's added lifecycle fields without assumptions, whether the first-party Chat View parser supports the exact KCode fork transcript path/version, and whether Moshi's Chat View prompt/actions reach the PR #10 ACP broker or only the terminal/TUI remain unverified. The install probe proves generated config syntax and target recognition only; it does not prove event delivery, transcript rendering, held-operation approvals, or the ACP interaction transport.
