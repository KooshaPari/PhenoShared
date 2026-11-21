# harness-plumbing

Typed plumbing for the **hc** (`herdr-core`) JSON-RPC API: socket discovery, a
client, and the `hx` CLI. Part of the harness, not a harness.

## Layout

| path | what |
|---|---|
| `src/rpc/socket.ts` | `resolveTransport()`, verify the responder, `describeTransport()` |
| `src/rpc/transport.ts` | named-pipe, unix-socket and `hc connect` stdio wires |
| `src/rpc/client.ts` | `HcClient.call/hello/subscribe`, timeouts, `data.kind` errors |
| `src/rpc/schema.ts` | types generated from the vendored OpenRPC document |
| `src/cli/index.ts` | `hx doctor`, `hx rpc`, `hx fleet`, `hx status`, `hx watch` |

## hc API assumption

hc 0.1.21 speaks JSON-RPC 2.0, one message per line, on a named pipe
(`\\.\pipe\herdr-core-<user>-<session>.sock`), a unix socket, or the stdio of
`hc connect`. Discovery order:

1. `HERDR_CORE_SOCKET`, `HC_SOCKET`, `HC_SOCKET_PATH`, `HC_TERMINAL_SOCKET`
2. `%APPDATA%\herdr-core`, `%LOCALAPPDATA%\herdr-core`,
   `~/.config/herdr-core`, `~/.herdr-core` socket files
3. the deterministic core pipe, then every hc-shaped named pipe
4. the `hc connect` stdio fallback
5. `HERDR_SOCKET_PATH`, last and only if a core answers on it

Every candidate must answer `server.status` in hc's shape, so the old TUI's
`%APPDATA%\herdr\herdr.sock` is rejected unless an hc core really answers
there. See `docs/hc-contract.md`.

## Run

```sh
bun install                 # zero dependencies, works offline
bun test
bun run build
bun src/cli/index.ts doctor         # or: bun src/cli/index.ts doctor --json
```

`hx doctor` exits 0 even when hc is unreachable, reporting `ok:false` and a
reason so a broken setup can be diagnosed from a script.

`hooks/`, `skills/` and `install/` are owned by other agents; this tree only
owns `src/rpc/`, `src/cli/`, `tests/`, `README.md` and `docs/hc-contract.md`.
