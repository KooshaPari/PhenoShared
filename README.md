# harness-plumbing

Typed plumbing for the **hc** (`herdr-core`) JSON-RPC API: socket discovery, a
client, the `hx` CLI, an MCP server, and harness hooks that record agent state.
Part of the harness, not a harness.

## Layout

| path | what |
|---|---|
| `src/rpc/socket.ts` | `resolveTransport()`, verify the responder, `describeTransport()` |
| `src/rpc/transport.ts` | named-pipe, unix-socket and `hc connect` stdio wires |
| `src/rpc/client.ts` | `HcClient.call/hello/subscribe`, timeouts, `data.kind` errors |
| `src/rpc/self.ts` | `resolveSelf()` from `HC_TERMINAL_ID` + session id; stale `HERDR_*` report |
| `src/rpc/schema.ts` | types generated from the vendored OpenRPC document |
| `src/cli/index.ts` | `hx doctor`, `hx rpc`, `hx fleet`, `hx status`, `hx watch` |
| `src/mcp/server.ts` | `hx-mcp`: 11 tools over MCP stdio (`fleet_*`, `self_info`, `hc_rpc`) |
| `hooks/` | Jcode/KCode lifecycle observers, opt-in guard, adapter notes |
| `install/` | optional idempotent shim/skill installer (`-DryRun` first) |

## hc API assumption

hc 0.1.21 speaks JSON-RPC 2.0, one message per line, on a named pipe
(`\\.\pipe\herdr-core-<user>-<profile>.sock`), a unix socket, or the stdio of
`hc connect`. Discovery order:

1. `HC_TERMINAL_SOCKET`
2. `HC_SOCKET`, then `HERDR_CORE_SOCKET` (`HC_SOCKET_PATH` is a legacy alias)
3. every `herdr-core-*-*.sock` Windows named pipe
4. `%APPDATA%\herdr-core`, `%LOCALAPPDATA%\herdr-core`,
   `~/.config/herdr-core`, `~/.herdr-core` socket files
5. the `hc connect` stdio fallback

Every candidate must answer `server.status` in hc's shape. `HERDR_SOCKET_PATH`
is never read: it names the deprecated TUI, not hc. See `docs/hc-contract.md`.

## Run

```sh
bun install
bun test
bun x tsc --noEmit
bun src/cli/index.ts doctor --json
bun src/cli/index.ts fleet ls
bun src/mcp/server.ts          # MCP stdio; register in ~/.jcode/mcp.json
```

`hx doctor` exits 0 when hc is reachable or deliberately offline
(`HX_OFFLINE=1`), and exits non-zero when `HC_TERMINAL_ID` says this process is
inside a terminal but no transport answers. Stale `HERDR_*` variables are named
as warnings, never used.

`hx fleet spawn --name n --label k=v -- <program> [args...]` starts a terminal
through `terminal.run`; `hx fleet rm t7` deletes a finished one. Every verb
that takes a terminal (`get read send keys wait kill rm label`) also accepts
`--self` to target `HC_TERMINAL_ID`, so an agent can address its own terminal
without hard-coding an address.
