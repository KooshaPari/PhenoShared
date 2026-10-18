# HarnessDesk client and host bridge contract

**Contract version:** 0.1 proposal
**Product:** native iPhone and macOS client for coding harnesses running on a user-controlled host
**Status:** shared integration contract for implementation; agent-specific capability claims remain subject to source and runtime qualification.

## 1. Product boundary

The client is a remote view and control surface. A paired host owns harness processes, session persistence, workspace access, event sequencing, and adapter execution. A mobile app disconnect, suspension, or force-quit must not stop a host session. macOS and iOS are separate SwiftUI application targets with a shared Swift domain package and platform-specific navigation, window, terminal, keyboard, and accessibility behavior. SwiftTerm supplies terminal rendering/input; it is not the session manager, transport, or harness protocol.

First release scope: host/session browser, terminal and structured transcript, prompt/cancel, genuine questions and same-operation permission decisions, editable local voice draft, scoped files/attachments/diff/preview, accurate status, and session-routed notifications. Windows/Linux clients and Android are deferred. Apple Watch is excluded.

Use direct private-network connectivity for the personal deployment. Do not require a paid relay. Local SpeechAnalyzer is the default speech path where supported; a local WhisperKit model may be offered when explicitly installed. Speech produces an editable draft; only an explicit send submits it.

## 2. Protocol separation

### 2.1 ACP v1 for harness conversation

HarnessDesk connects to an agent through ACP v1 and negotiates the actual `initialize` result before using optional methods. Preserve the ACP JSON-RPC request ID and connection when the agent sends a user interaction request; a bridge may proxy it, but must return the response to the original pending operation.

Use supported ACP methods for session creation, history/load/resume, prompts, cancellation, transcript updates, tool calls, and session metadata. `session/list` is optional: call it only when `agentCapabilities.sessionCapabilities.list` is present, and follow opaque pagination cursors. Listing discovers sessions; the user selecting one is followed by `session/load` with that session ID. Do not equate a persisted ID with an attached live runtime.

For structured form input, advertise only implemented ACP elicitation modes during initialization. Form requests must identify the agent and session, show the request context, allow review/edit, and provide decline/cancel. Sensitive credentials must not be requested through form mode. URL interactions require explicit consent and secure, out-of-band handling. For `session/request_permission`, display the exact tool call and the exact offered option IDs; return only the selected offered ID or the protocol's cancelled result. Never infer an allow/deny choice from button text or timeout.

An adapter that cannot keep a permission request pending until the user's decision is applied to that same operation must not advertise actionable permission support. Same restriction applies to questions.

### 2.2 Negotiated HarnessDesk host control

Host control is distinct from ACP and owns host-local functions that ACP does not provide: pairing/health, Herdr pane/session lookup, raw PTY attach/input/resize, scoped file transfer, diff/preview access, background session supervision, and push registration/routing. It uses JSON-RPC 2.0 messages over a transport-neutral codec. Initial transports are a local Unix-domain socket for same-host macOS use and an authenticated TLS WebSocket bound to the private/tailnet interface for remote devices. Public binding is disabled by default.

Each client performs `bridge/initialize` before feature calls. The request supplies the client's supported protocol range, build identity, device identity, and supported host features. The result includes the selected protocol version, bridge instance identity, host identity, available harness adapters, and explicit capability names with versions. Unknown capabilities are ignored. A client may call only negotiated capabilities. Breaking wire changes require a new protocol version; additive optional fields/capabilities are permitted within a version.

HarnessDesk host control may open an ACP connection for an installed adapter, but does not replace or extend ACP methods. `acp/open` returns an authenticated custom-transport WebSocket endpoint for one adapter connection; each text frame carries one unchanged UTF-8 ACP JSON-RPC message. The adapter may internally proxy ACP stdio to its process and mediate live-session IPC. The endpoint must preserve ACP request IDs, notifications, session lifecycle, ordering, cancellation, errors, and pending request state. This follows ACP's documented custom-transport rule; Streamable HTTP remains draft in ACP v1. A capability adapter can therefore be tested or replaced independently from raw host-control features.

Session interaction ownership is opt-in when an adapter supports it. Passive browsing/history must not take ownership of a running TUI or cause duplicate runtime creation. A newly created client-owned session may be interactive by default when that adapter contract says so. An existing session becomes interactive only after an explicit takeover action, the adapter advertises and grants its ownership mechanism, and the UI displays the result. For KCode, the current adapter proposal uses `_meta: {"jcode.interactionController": true}` on `session/load`/`session/resume`; the agent advertises this under `agentCapabilities._meta`. An explicit `JCODE_ACP_CONTROL=1` process mode is another adapter-owned route. Generic clients that do not send this extension remain passive. Lease loss or contention disables prompt, cancel, and decisions until ownership is reacquired. No app may claim control merely because it can send a terminal key.

Initial host-control request shapes:

```json
{"jsonrpc":"2.0","id":"init-1","method":"bridge/initialize","params":{"protocolVersions":["1"],"client":{"name":"HarnessDesk","version":"0.1"},"deviceId":"<paired-device-id>","capabilities":{"eventReplay":true,"notifications":true}}}
```

The successful result includes `protocolVersion`, `bridgeInstanceId`, `hostId`, `hostName`, and `adapters`. Each adapter has `harnessId`, `displayName`, `adapterVersion`, an `acp` object (`available`, `transport`), and host-control capability names/versions. The ACP endpoint is opaque to the client until `acp/open`; no shell command or arbitrary executable path is accepted from the client.

```json
{"jsonrpc":"2.0","id":"open-1","method":"acp/open","params":{"harnessId":"<negotiated-harness-id>","mode":"browse"}}
```

`acp/open` returns `connectionId`, `endpoint`, `transportVersion`, and optional known `sessionId`, `runtimeId`, and `paneId`. `mode` is `browse`, `new`, or `resume`; resume requires a persistent `sessionId`. `browse` opens a control connection without creating or loading a session. The client then sends ACP `initialize` over that endpoint, checks the agent's capabilities, and uses standard `session/list`/`session/load` methods if advertised. `acp/close` closes the client connection; it does not stop the host-owned session unless an explicit, separate session-close operation is requested.

Initial method families (exact wire schemas belong to the first implementation PR):

| Family | Responsibility |
|---|---|
| `bridge/initialize`, `bridge/health` | Version negotiation, host identity, adapter readiness, capability discovery |
| `acp/open`, `acp/close` | Open a negotiated adapter's raw ACP JSON-RPC custom-transport channel; do not synthesize ACP methods |
| `sessions/locate`, `sessions/subscribe` | Associate an ACP persistent session with host runtime/Herdr pane metadata; never replace agent-owned ACP session listing |
| `terminal/attach`, `terminal/input`, `terminal/resize`, `terminal/detach`, `terminal/focus` | PTY byte stream/input and explicit host pane focus, bound to a Herdr pane/session |
| `events/subscribe`, `events/ack` | Sequenced replay/live bridge events with explicit gap signaling |
| `files/list`, `files/read`, `files/write`, `files/diff`, `files/preview` | Workspace-root-scoped file features, negotiated individually |
| `notifications/register`, `notifications/revoke` | Device registration and revocation; event payloads contain only minimum routing/status data |

Do not route harness prompts through terminal text injection when ACP prompt control is available. Terminal input is a separately labeled raw-TTY action.

## 3. Identity, sequencing, and recovery

Identifiers are scoped and distinct; never overload one ID for another:

| Field | Meaning |
|---|---|
| `hostId` | Stable paired host identity |
| `harnessId` | Stable adapter identity, including fork/distribution identity when known |
| `sessionId` | Persistent agent conversation ID |
| `runtimeId` / `runtimeGeneration` | Current process/actor generation, if exposed by the adapter |
| `paneId` | Herdr terminal pane ID; it is not an agent session ID |
| `projectId`, `workspaceId` | Host-defined project and approved workspace-root identities |
| `requestId` | Original pending ACP/bridge interaction request identifier |
| `commandId` | Client-generated idempotency key for retryable mutations such as prompt submission |
| `eventCursor` | Opaque host event-log position for replay |

Every event identifies host, harness, persistent session, optional runtime and pane IDs, event type, event ID, per-stream monotonic sequence, timestamp, and source/capability provenance (`native` or `inferred`). Inferred fields must be visibly identified as such.

Reconnect resumes after the last acknowledged cursor. The bridge replays retained events in order and signals an unrecoverable gap rather than silently skipping it. Replayed event IDs/sequences are deduplicated by the client. Retryable commands keep their original `commandId`; the bridge returns the original result rather than submitting a duplicate prompt. Event retention limits, reset epochs, and terminal-byte loss are reported explicitly. ACP transcript replay and raw terminal replay are separate streams.

A session load/resume must reuse the existing active actor if one exists. An adapter must serialize ownership so a stale runtime cannot receive writes while a second runtime for the same persistent session is active. If runtime identity or lease state is unknown, the client labels it and blocks ambiguous mutations until reconciled.

## 4. Event and capability semantics

Normalize only observed events: session created/resumed/exited, prompt accepted, assistant message content/deltas, tool-call lifecycle, plan/status/mode/usage where supplied, turn completion/error/cancel, session metadata updates, and user interaction requests. Preserve source IDs and ordering. Keep terminal byte output separate from transcript blocks.

Capability discovery is granular, including session list, attach/resume, prompt, cancel, transcript replay, tool updates, elicitation forms/URL, permission decisions, terminal attach/input/resize, files, diff/preview, dictation, and notifications. Each value records protocol/source version and evidence state. Unsupported actions do not appear as tappable controls. A terminal-only fallback is called terminal-only; it must not be labeled transcript, agent status, question, or approval support.

Terminal attach and pane focus are independent capabilities. Native terminal
auto-attach requires negotiated `terminalAttach`; native pane-focus controls
require negotiated `terminalFocus` plus that terminal's `focusAvailable` state.
A terminal that can attach may remain usable when pane focus is unavailable.

For terminal focus, `bridge/initialize` advertises `terminalFocus: "1"` only
when a read-only identity probe matches an authorized terminal for this device.
Each returned terminal has its own `focusAvailable` boolean; native focus controls
require both values. Initialization and health probes share a three-second
budget per request. Readiness is a snapshot, so focus revalidates its binding.

`terminal/focus` takes `terminalId` and returns `focused: true`, `terminalId`,
`sessionId`, `paneId`, and `verifiedPaneId` only after the focus command and layout
confirmation agree on the exact pane. Native success requires all expected IDs;
a denied, timed-out, mismatched, or uncertain response is not shown as confirmed
focus and is not automatically retried. The verify/focus/layout subprocesses
share a three-second deadline with 64KiB output limits. Focus raises a Herdr
pane; it does not promise OS application foregrounding or wake from sleep, nor
does it grant terminal input or ACP control.

## 5. Security and privacy

- Pair devices explicitly. Store client keys/tokens in Keychain and host credentials in the host's OS credential store; never put secrets in repo config, event logs, or crash output.
- Bind the personal bridge to loopback/private interfaces only. Authenticate and authorize each device and scope its workspace access. Support revocation.
- Restrict file operations to explicit workspace roots. Reject path traversal and symlink escape. Stream file contents only after user selection/action; never expose arbitrary host paths in notifications.
- Keep full transcripts, tool arguments/results, diffs, and speech text off push payloads. Notifications carry only minimal host/session routing and a short safe summary.
- Do not request microphone permission until voice is invoked. Voice draft remains local/editable before sending.
- App close/backgrounding changes client attachment only; the host continues the session according to host policy.

## 6. Acceptance contract

Full-support acceptance is end-to-end per qualified harness/host profile. A source interface or green library test alone is not product qualification.

| Capability | Required evidence |
|---|---|
| Native client | Separate iOS and macOS targets build; native platform navigation, keyboard/IME, accessibility, and SwiftTerm terminal input/rendering are exercised on simulator/device and Mac respectively. Simulator and real-device evidence are labeled separately. |
| Session browser | Shows true harness/host/workspace/session identity; lists only negotiated sources; selecting an existing session attaches/resumes exactly that ID; no hidden duplicate actor. |
| Transcript and status | History plus live events are ordered, replayable, deduplicated after reconnect, and distinguish native from inferred state. Terminal bytes are not presented as structured transcript. |
| Prompt and cancel | Prompt, retry, and cancellation target the same persistent session/runtime. Idempotency prevents duplicate submission after a connection loss. |
| Questions and approvals | Exercises accept, reject/decline, cancel, timeout, reconnect, duplicate response, stale request and wrong-session negative controls. A response resolves the same pending operation exactly once. No control is shown without a matching negotiated implementation. |
| Voice | Local transcription creates editable text; no prompt is sent before explicit user submission. Locale/model unavailable, denial, and interruption paths are truthful. |
| Files and preview | File reads/writes, attachments, diff and preview stay inside authorized roots; path traversal/symlink and permission negative controls fail closed. |
| Notifications | Deep-link to correct host/session; revoke device; verify pushes omit transcript, tool arguments, secrets, and full paths. Offline/expired sessions are labeled accurately. |
| Continuity | Close/kill/suspend the client while a synthetic harness task runs; host keeps session alive and client resumes through replay without duplicate/missing events. |
| Release quality | Applicable suites meet the governing 85% coverage floors, independent negative controls pass, and build/install/sign/update/rollback evidence is retained. Hosted CI, simulator, device, and live-host evidence are not conflated. |

The first client slice is limited to a real buildable app shell, host pairing/health, and session browser wired to the negotiated API. It may report an absent/unreachable bridge. It must not display fabricated sessions, prompt controls, terminal panes, approval/question buttons, file/diff features, speech results, or push states. Those capabilities become visible only with their working adapter path and evidence. Remaining scope stays explicitly queued in the work log until it passes the acceptance row above.

## 7. Primary protocol references

- ACP v1 initialization and capability negotiation: <https://agentclientprotocol.com/protocol/v1/initialization>
- ACP v1 session list (optional capability, pagination and load sequence): <https://agentclientprotocol.com/protocol/v1/session-list>
- ACP v1 session setup/load/resume: <https://agentclientprotocol.com/protocol/v1/session-setup>
- ACP v1 tool calls and permission requests: <https://agentclientprotocol.com/protocol/v1/tool-calls>
- ACP v1 elicitation and privacy requirements: <https://agentclientprotocol.com/protocol/v1/elicitation>
- ACP v1 cancellation: <https://agentclientprotocol.com/protocol/v1/cancellation>
- ACP v1 transport rules: <https://agentclientprotocol.com/protocol/v1/transports>
- SwiftTerm upstream project and MIT license: <https://github.com/migueldeicaza/SwiftTerm>.

## Native restart checkpoint implementation

Native ACP transport commits its applied text/tool transcript projection and
received-frame cursor as one private atomic checkpoint bound to the exact ACP
endpoint/connection. It never advances the resume cursor before that commit.
Logical connection UUID is persisted before `acp/open`. Snapshot restoration and
live subscription registration are one actor operation, preventing a gap between
them. A successfully loaded session can restore its projection without sending
a new load/prompt. Incomplete history loads require a fresh authoritative load.

Restoration never restores interaction ownership or executable pending decisions.
Control requires a new negotiated grant. Prompt requests are never resent by
transport recovery. Invalid identity/checkpoint or retention limits fail closed.
This implementation concerns structured text/tool projection; raw terminal replay,
full device suspend semantics and power-loss durability remain separate gates.
