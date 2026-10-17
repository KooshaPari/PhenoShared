# Intent, architecture and acceptance

Snapshot: 2026-10-17 UTC. Integrated source: `cd7d7023506e26cc5b2cd4eda90faa5503b8d03d`. This is a project-state audit, not product acceptance.

## The intended product

A private remote view and control surface for coding harnesses on an owned host. The host owns persistence, adapter execution, workspace access and task lifetime; closing a client must change attachment, not inadvertently terminate host work. Separate SwiftUI applications target macOS and iPhone, sharing a Swift domain package. Direct private-network connectivity should not require a paid relay. Editable local voice text is sent only by an explicit user action.

First-release native scope includes real host/session browsing; readable structured transcript and status; prompt/cancel; questions and same-operation permission decisions; terminal; scoped files, attachments, diff and text preview; local speech draft; and accurate session-routed notifications. Browser delivery is read-only and independently protected on Cloudflare Pages and Vercel. A persistent bridge daemon/Tunnel is a required delivery surface.

## Reuse the existing structure

```text
Native SwiftUI Mac/iPhone
  -> HarnessDeskCore: discovery, RPC/checkpoints, transcript/interaction
       terminal/SwiftTerm, files/attachments, voice, notifications, Keychain
  -> authenticated host-control WebSocket JSON-RPC
       Rust bridge: pairing, workspace scope, ACP policy/proxy
       child supervisor/replay/lifecycle, files, Herdr PTY, optional APNs
  -> configured installed harness ACP adapter

Web React/Vite + WorkOS shell
  -> functional paired browser transport still required
  -> Access + AuthKit + per-device authorization, independently enforced
```

ACP owns harness conversation semantics. Host-control owns pairing, host metadata, PTY, files, notifications and supervision. SwiftTerm renders/input terminal bytes; it is not an agent protocol or session manager. Distinct host, harness, persistent session, runtime/generation, pane, request, command and replay identities must stay distinct. A persistent session ID does not prove a live actor. Passive browsing cannot silently take control.

The read-only authorization class now exists through RPC/open/persistence/policy/supervisor, but there is no browser transport invoking it. Native bearer endpoints remain Native. A future browser route must validate Access, exact Origin, app JWT and paired-device scope before selecting WebReadOnly; clients cannot choose their own class.

## Six required delivery surfaces

| Surface | Required accepted proof |
|---|---|
| Native macOS | Exact integrated app launch/install and actual real-session browse/read/control/cancel/decision/reopen; usable navigation, keyboard/IME/accessibility and operator feedback |
| Native iPhone | Authorized signed physical-device install, actual same core workflow, network/background/suspend/kill recovery and native keyboard/accessibility; simulator labeled separately |
| Protected Cloudflare Pages | Correct protected hostname, exact functional client build, paired real session list/history/reconnect and denied unauthorized mutation/data |
| Protected Vercel | Correct owner/project/target/source/alias/protection plus functional read-only workflow; a deployment URL or SSO challenge is insufficient |
| WorkOS/Access | Intended app login and independent network/app/device authorization, expiry/revocation; signed-in but unpaired browser receives no host data |
| Bridge daemon/Tunnel | Isolated service install, private bind, correct ingress, pairing/revoke, reboot/wake/shutdown/update and actual host task continuity |

Cross-cutting finish requirements are applicable85% coverage evidence with a stated denominator, independent negative controls, exact source and runtime receipts, signed install/update/rollback, and user documentation. No missing, skipped, build-only, fixture-only or SSO-only surface counts as accepted.

## First feedback acceptance script

1. Pin app/bridge/adapter source and process/session/runtime IDs. Use an owned isolated workspace and session before operator-selected feedback; do not take over a focused session without exact scope.
2. Build/launch the exact Mac candidate through the authorized route. Record process/bundle/build identity; old simulator survival is not this proof.
3. Pair with a dedicated device token; reconnect with Keychain storage. Invalid/revoked token, unreachable bridge and bad remote TLS must give truthful denial.
4. Browse/list/load the exact existing Forge session passively. Compare benign history/live markers with host evidence; no new actor or prompt and no ownership takeover.
5. Explicitly acquire control, send one bounded nonce prompt, answer the exact original callback, cancel a second bounded turn; verify same session/actor and mutation count.
6. Close/kill only the owned client, emit a host marker, reopen, and verify ordered replay, passive restored ownership and no duplicate prompt/actor. Unknown outcome blocks blind retry.
7. Obtain operator text feedback on connection friction, identity, readability, drafting and recovery; retain exact passes/failures. CLI/file/log/process evidence only; no captures.

This completes a narrow feedback workflow, not the six-surface delivery objective. Terminal, physical phone, voice, push and browser acceptance remain separately measured.
