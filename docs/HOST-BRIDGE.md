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
No non-loopback bind is accepted without the future TLS implementation.

```
cargo run --manifest-path bridge/Cargo.toml -- check /path/config.json
cargo run --manifest-path bridge/Cargo.toml -- pair /path/config.json DEVICE /private/token WORKSPACE
cargo run --manifest-path bridge/Cargo.toml -- serve /path/config.json
cargo run --manifest-path bridge/Cargo.toml -- revoke /path/config.json DEVICE
```

The client displays its device ID for pairing. Tokens are written to a new
mode-0600 file; existing output paths are refused. Host registration currently
stores token hashes in a private JSON file. OS credential-store integration is
pending. Client token entry is ephemeral; persistent Keychain pairing is pending.

## Gates still open

- Durable restart replay and native reconnect UI. In-memory host supervision now
  retains bounded output across physical socket loss; adapter-lifecycle behavior
  still needs qualification against actual KCode and Forge builds.
- Herdr PTY attachment/input/resize and terminal rendering.
- Private-interface TLS and certificate trust/pairing.
- Explicit controller takeover; prompt/cancel and exact pending questions.
- Workspace file methods currently reject traversal/symlinks, but descriptor
  based containment against concurrent filesystem replacement needs hardening.
- Local voice draft, diff/preview/attachments and routed notifications.
- Full app build/install/runtime gates and live harness qualification.

The native session detail uses official ACP `loadSession` capability negotiation,
`session/load` and `session/update`. It is view-only while ownership is pending.
Source reference: https://agentclientprotocol.com/protocol/v1/session-setup
