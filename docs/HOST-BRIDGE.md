# Host bridge recovery and current boundary

The Rust crate in `bridge/` was recovered on 2026-09-29 from the interrupted
worker's detached worktree at `~/.codex/worktrees/e341/HarnessDesk`. The original
source and partial build remain there. The worker ended during ENOSPC and did
not produce a completion receipt.

## Current wire surface

The standalone bridge uses JSON-RPC 2.0 over authenticated loopback WebSocket
at `/control/v1` and a configured private Unix socket. Initialize with protocol
version `1`, the paired device ID, and (Unix transport only) `authToken`.
`bridge/health` reports actual missing TLS, APNs and terminal implementation.
`acp/open` currently permits `browse`; it returns a relative `/acp/<id>` endpoint.
An ACP endpoint preserves JSON-RPC IDs and launches only the configured adapter
executable. New session creation is disabled until process continuity is wired.

Configuration has `hostId`, `hostName`, `socket`, `listen`, `adapters` and
`workspaces`. Each adapter contains `harnessId`, `displayName`, absolute
`executable`, and `args`. Workspace keys map to explicit absolute directories.
Non-loopback private binds require `tls: {certificate: "/path/cert.pem", privateKey: "/path/key.pem"}`. The private key must be mode0600. Clients use system certificate trust; there is no trust-all override. Public and wildcard binds are rejected.

```
cargo run --manifest-path bridge/Cargo.toml -- check /path/config.json
cargo run --manifest-path bridge/Cargo.toml -- pair /path/config.json DEVICE /private/token WORKSPACE
cargo run --manifest-path bridge/Cargo.toml -- serve /path/config.json
cargo run --manifest-path bridge/Cargo.toml -- revoke /path/config.json DEVICE
```

The client displays its device ID for pairing. Tokens are written to a new
mode-0600 file; existing output paths are refused. Host registration currently
stores token hashes in a private JSON file. OS credential-store integration is
pending. Client pairing tokens are persisted in device-local Keychain after successful initialization.

## Gates still open

- Native logical connection restoration is implemented; actual app kill/suspend
  acceptance remains open. Physical reconnect uses bounded replay; bridge restart
  restores ended private snapshots without creating another adapter process.
- Herdr PTY attachment/input/resize and terminal rendering.
- Actual device TLS pairing/install qualification; trusted/untrusted TLS wire tests pass.
- Real harness/controller/question end-to-end qualification; source is wired to
  negotiated grants, exact request IDs and controller loss.
- Workspace methods use descriptor containment and revision checks; traversal,
  symlink and replacement-race controls pass locally. Device workflow is pending.
- Local voice draft, diff/preview/attachments and notifications have compiled
  sources; permission/interruption, device workflows and APNs delivery are pending.
- Full app build/install/runtime gates and live harness qualification.

The native session detail uses official ACP `loadSession` capability negotiation,
`session/load` and `session/update`. It starts view-only and offers explicit control only for negotiated controller capabilities.
Source reference: https://agentclientprotocol.com/protocol/v1/session-setup

## Optional notifications and explicit attachments

The current source accepts an optional `apns` object in the host configuration:

```json
{
  "teamId": "TEAMID0000",
  "keyId": "KEYID00000",
  "privateKey": "/private/path/AuthKey.p8",
  "topics": ["dev.kooshapari.harnessdesk.ios", "dev.kooshapari.harnessdesk.macos"]
}
```

The P-256 PKCS8 key must be private (mode0600). The bridge uses system curl's
HTTP/2 transport with provider tokens passed over stdin, not command arguments.
No APNs capability is advertised without this configuration. A paired device
explicitly registers its token/topic/environment; host authorization and topic
allowlisting apply. Revocation removes its registration. Enqueued work checks
pairing and notification registration before sending; an APNs request already
in flight cannot be recalled. Payloads carry opaque host/harness/session routing
and static summaries only. They do not include tool arguments or transcripts.

Debug builds use the APNs sandbox transport and Apple's `development` signing
entitlement; Release uses `production` for both. These are separate settings:
`APNS_ENVIRONMENT` and `APNS_ENTITLEMENT_ENVIRONMENT`. See Apple's
[APS environment entitlement](https://developer.apple.com/documentation/bundleresources/entitlements/aps-environment).
Signing profiles and live APNs delivery remain separate acceptance gates.

Native prompt attachments are selected using the platform file picker. Each
uses security-scoped access, a 256KiB limit and negotiated image/embedded-context
capability. Images require valid dimensions bounded to8192 pixels per side.
Selection creates a removable draft attachment; explicit Send submits it.
Host workspace files use the separately authorized descriptor-scoped methods.
