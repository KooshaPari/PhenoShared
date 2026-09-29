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

- Native logical connection restoration after app-process restart. Physical
  reconnect uses bounded replay; bridge restart restores ended private snapshots
  without creating another adapter process. Actual adapter lifetimes remain gated.
- Herdr PTY attachment/input/resize and terminal rendering.
- Actual device TLS pairing/install qualification; trusted/untrusted TLS wire tests pass.
- Real harness/controller/question end-to-end qualification; source is wired to
  negotiated grants, exact request IDs and controller loss.
- Workspace file methods currently reject traversal/symlinks, but descriptor
  based containment against concurrent filesystem replacement needs hardening.
- Local voice draft, diff/preview/attachments and routed notifications.
- Full app build/install/runtime gates and live harness qualification.

The native session detail uses official ACP `loadSession` capability negotiation,
`session/load` and `session/update`. It starts view-only and offers explicit control only for negotiated controller capabilities.
Source reference: https://agentclientprotocol.com/protocol/v1/session-setup
