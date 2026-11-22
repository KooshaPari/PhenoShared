# hc contract

Source of truth: `hc schema --json` from **hc 0.1.21** (`herdr-core`), vendored
at `src/rpc/openrpc.json`. `src/rpc/schema.ts` is generated from it
(`bun run gen:types`). Protocol: JSON-RPC 2.0, one message per line, OpenRPC
1.3.2, protocol generation 1.

## Socket discovery order

`resolveTransport()` (alias `resolveSocket()`) tries these in order and accepts
the first candidate that answers `server.status` with hc's shape
(`result.core.id`, `result.core.name`, `result.version`). A connection that is
refused, silent, non-JSON, or structured differently is recorded in `attempts`
and skipped.

1. `HC_TERMINAL_SOCKET`, the variable hc sets inside a terminal and the only
   env var that names the live core on this host.
2. `HC_SOCKET`, then `HERDR_CORE_SOCKET`. `HC_SOCKET_PATH` is a legacy alias.
3. Every `\\.\pipe\herdr-core-<user>-<profile>.sock` in the Windows named-pipe
   namespace. Holder pipes (`*.holder.<hex>.sock`) are attach streams, not
   JSON-RPC, and are skipped.
4. `%APPDATA%\herdr-core\*`, `%LOCALAPPDATA%\herdr-core\*`,
   `%USERPROFILE%\.config\herdr-core\*` and the legacy
   `%USERPROFILE%\.herdr-core\*` for `*.sock`, `*.sock.af_unix` and
   socket-looking files.
5. `hc connect` spawned as a stdio JSON-RPC transport.

`HERDR_SOCKET_PATH` is never read. It points at the deprecated TUI
(`%APPDATA%\herdr\herdr.sock`), whose server is not running; treating it as a
candidate only produced dead attempts and misleading diagnoses. `hx doctor`
names every stale `HERDR_*` variable instead.

`describeTransport()` prints the winner as `kind target (via source)`.

## Methods

`*` marks a required parameter. Params are by-name; omitted optional params
take the schema defaults.

| method | params | result |
|---|---|---|
| `hello` | `calls_you`, `core`, `features`, `framed`, `generation` | `HelloResult` |
| `server.status` | - | `StatusResult` |
| `server.stop` | - | `StopResult` |
| `server.restart` | `environment` | `StopResult` |
| `terminal.run` | `argv`, `caller`, `cwd`, `die_with_parent`, `display`, `env`, `keep`, `labels`, `line`, `name`, `no_notify`, `no_parent`, `on`, `outlive_parent`, `parent`, `rm`, `size`, `timeout`, `wait` | `RunResult` |
| `templates.list` | - | `TemplatesResult` |
| `terminal.list` | `all`, `labels` | `ListResult` |
| `terminal.get` | `terminal*`, `caller` | `Terminal` |
| `terminal.kill` | `terminal*`, `caller` | `Terminal` |
| `terminal.rm` | `terminal*`, `caller` | `RemoveResult` |
| `terminal.keep` | `terminal*`, `keep*` | `Terminal` |
| `terminal.label` | `terminal*`, `labels*` | `Terminal` |
| `terminal.read` | `terminal*`, `caller`, `lines` | `ReadResult` |
| `terminal.attach` | `terminal*`, `cols*`, `rows*`, `caller`, `display`, `history`, `observe`, `resize_notifications`, `resumed` | `AttachResult` |
| `terminal.send` | `terminal*`, `text*`, `caller`, `force`, `if`, `timeout`, `wait` | `SendResult` |
| `terminal.wait` | `terminal`, `caller`, `children`, `output`, `timeout` | `WaitResult` |
| `terminal.keys` | `terminal*`, `keys*`, `caller` | `KeysResult` |
| `terminal.interrupt` | `terminal*`, `timeout` | `InterruptResult` |
| `terminal.put` | `terminal*`, `name*`, `data*` | `PutResult` |
| `machine.exec` | `argv*`, `cwd`, `env`, `input`, `line`, `on`, `timeout` | `ExecResult` |
| `file.read` | `path*`, `cwd`, `limit`, `offset`, `on` | `FileReadResult` |
| `file.write` | `path*`, `data*`, `cwd`, `on` | `FileResult` |
| `file.edit` | `path*`, `edits*`, `cwd`, `on` | `FileResult` |
| `doc.get` | `name*`, `on` | `DocGetResult` |
| `doc.set` | `name*`, `value*`, `version*`, `on` | `DocSetResult` |
| `events.subscribe` | `terminal`, `children_of`, `labels` | `SubscribeResult` |
| `machine.add` | `name`, `session`, `target`, `temporary`, `via` | `Machine` |
| `machine.list` | - | `MachineListResult` |
| `machine.connect` | `machine*` | `MachineView` |
| `machine.rename` | `machine*`, `new_name*` | `Machine` |
| `machine.rm` | `machine*` | `RemoveResult` |
| `rpc.discover` | - | OpenRPC document |

## `caller` and `parent` on `terminal.run`

Two different fields, measured against core 0.1.21:

| sent | resulting `parent` |
|---|---|
| `parent: "tX"` | `"tX"` |
| `caller: "tX"` and no `parent` | `"tX"` (this core derives it from the caller) |
| `no_parent: true` | `null`, and `die_with_parent` is `false` |
| neither | `null` through the API; the CLI ("started from a terminal") fills it in |

`parent` is what owns the child's news, receives `no_notify`-suppressed notes
and is the terminal that dies with it. `caller` is attribution for the request.
Send both explicitly: relying on derivation means a spawn is only as correct as
whatever `HC_TERMINAL_ID` the calling process inherited. `src/rpc/spawn.ts`
resolves them (`parentForSpawn`, `spawnParentParams`) so `hx fleet spawn` sends
the caller's address as the parent unless `--parent`/`--no-parent` says
otherwise. Without that, a command run from a shell nested under another agent
adopts the wrong parent.

## Wire details that matter

- **Errors** are `{code, message, data:{kind, hint?}}`. `kind` is stable and is
  what `HcRpcError.kind` exposes: `not_found`, `name_taken`, `invalid_params`,
  `spawn_failed`, `unavailable`, `invalid_template`, `machine_unknown`,
  `config`, `unsupported_generation`.
- **Ids** must match exactly. A reply whose id matches no pending call is
  counted in `mismatchedResponses` and never resolves anything.
- **Notifications** arrive as `{"jsonrpc":"2.0","method":"event","params":{seq,
  terminal, type, data}}` after `events.subscribe`. They carry no `id` and must
  not resolve a call. The sequence number lets a client ignore events it has
  already seen; `type` is the fact that changed (e.g. `title`).
- **Framed mode** (`hello {framed:true}`) is not used here. Every transport
  stays on newline-delimited JSON, which is the default and what `hc connect`
  speaks.
- **Payload limits**: `machine.exec` stdout keeps 8 MB, stderr 1 MB;
  `terminal.put`/`file.write` take at most 8 MB raw, base64 encoded; `doc.set`
  accepts at most 1 MiB serialized. `terminal.wait` defaults to
  `wait_timeout` or 180 s.
