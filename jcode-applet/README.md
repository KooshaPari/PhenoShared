# jcode-applet

A Herdr mod that shows the state of a local Jcode agent inside a pane or overlay.

Status: PROPOSED, partially implemented. The view exists and passes `herdr-app check`.
The bridge it talks to is not yet written.

## Rules this mod keeps

- It spawns nothing. Ever.
- It holds no credentials.
- If the bridge is not running, it says so. It does not start the bridge.

These are not style preferences. Herdr mods are trusted JavaScript with command and
network access, so restraint has to be explicit in the code rather than assumed.

## Why a bridge exists at all

Two transports do not match:

- Jcode's daemon is **path-based only**. `jcode serve`, `jcode acp` and `jcode debug`
  accept `--socket <SOCKET>`, `--ssh-server-socket`, `--debug-socket`. There is no
  `--port`, `--listen`, or HTTP/TCP binding. On Windows that transport is a filesystem
  path ending `.sock`.
- Herdr mods can only reach **TCP**: `connect(host, port)`, `WebSocket`, `fetch(url)`,
  all capability-gated in `gpui-kit.d.ts`. No named-pipe or Unix-socket support exists
  in `gpui-kit.d.ts` or `herdr.d.ts`.

A TCP-only mod cannot dial a path-only daemon. The alternative, spawning
`jcode acp` as a child and speaking ACP over stdio, puts the user's provider
credentials into a mod-controlled child environment. That is the thing this
design exists to avoid. So a small loopback proxy sits between them.

## Bridge contract

Port: environment variable `JCODE_APPLET_PORT`, default `47821`. Never hardcoded.

Binding: loopback only, `127.0.0.1`. Never `0.0.0.0`.

Port taken: exit non-zero with a message naming the port and the conflicting process.
Do **not** silently choose another port. A silent fallback recreates the same
"proxy nobody can find" failure in a different shape.

Health endpoint: `GET http://127.0.0.1:$JCODE_APPLET_PORT/health`

- Bridge up, daemon up: `200 {"status":"ok","upstream":"pipe|tcp","jcode":"<version|null>"}`
- Bridge up, daemon down: `503 {"status":"degraded","reason":"upstream down","start":"<start command>"}`

The bridge must answer within one second. Mods are not given a request timeout,
so a slow bridge reads to the user as a hang rather than as an error. It probes at
most two endpoints at 400 ms each, so the worst case is bounded at 800 ms by
construction; the measured degraded path is 91 ms.

Start command (operator-started, not run by the mod):

```
jcode-applet-bridge --listen 127.0.0.1:${JCODE_APPLET_PORT:-47821} --socket "<resolved socket>"
```

Owner: whoever runs the bridge. That is the operator, not the mod, and not the mod's author.

### Socket resolution

Measured on this desk, 2026-11-28T01:22Z, read-only:

- `jcode.sock` -> `C:\Users\koosh\AppData\Local\Temp\jcode-koosh\jcode.sock`
- `debug_socket` -> `C:\Users\koosh\AppData\Local\Temp\jcode-koosh\jcode-debug.sock`

That path lives under `%LOCALAPPDATA%\Temp` and is **not** a durable constant. The
bridge resolves the socket at start by reading the `socket` key from
`%USERPROFILE%\.jcode\servers.json`, falling back to the documented default only
when that file is absent. Hardcoding the Temp path would break the first time Temp moves.

Liveness cannot come from a Jcode subcommand: `jcode server` has only `stop`. Probe
the socket or read `servers.json`.

### Mod-side port

A mod has no environment access: the `process` module exposes `run`, `exit`,
`nextTick`, `platform`, `arch` and no `env`. So the mod takes its port from mount
props, `{"port": 47821}`, defaulting to 47821. The bridge takes the port from the
environment variable. Both default to the same number, and the mod does not have
to agree with the bridge beyond that.

## What the view shows

| State | Meaning |
| --- | --- |
| Bridge connected | health returned 200 and `status: "ok"` |
| Bridge up, daemon down | health returned 503, the bridge is alive but Jcode is not |
| Bridge not running | nothing accepted the connection |
| Not probed (check) | rendering under `herdr-app check`; no network touched |

### Narrow panes

First mount, verified by `shot`, showed the view rendering the correct state
("Bridge connected", jcode path detected) but wrapping **one character per line**
in a ~77px pane, because the full executable path was printed. Fixed by showing
the basename and adding `min_w(0).truncate()` to every text child.

Confirmed visually on 2026-11-28T10:20Z at 2560x1356 in a full-width tab: header
"Jcode" with a timestamp, a green card reading "Bridge connected" over
"jcode jcode.exe", and the footer line intact. No character-per-line wrapping.

## Mounting

`mod.json` deliberately has **no `place` field**, so this never appears unasked.
Mount it explicitly:

```
herdr-app do pane.split --direction right --mod jcode-applet --props '{"port":47821}'
herdr-app do tab.new --mod jcode-applet --props '{"port":47821}'
```

## Verifying a change

```
herdr-app check "$HERDR_APP_HOME/mods/jcode-applet"
herdr-app status
```

`check` loads and renders the view and reports exact errors, exiting non-zero on
failure. It does not touch the network because `init` returns early when the
`checking()` flag is set. Never call a change done without a passing check.

## What this mod does not do

Scope honesty, so nobody over-reads the result:

- It reports **reachability and state**, not conversation content. Streaming an
  actual session needs real protocol work on the bridge; that is unbuilt.
- It deliberately declares **no `focusable`** flag. An earlier manifest said
  `"focusable": true` while the view had no `nextCommand()` handler, which claims
  to the app that keyboard focus can land there when it cannot. Removed.
- It is not the "Jcode Desktop absorbed into herdr-app" work. It is a small panel
  that reads the local daemon's health through a proxy.

## Packaging gap

This tree lives only at `%APPDATA%\herdr-app\mods\jcode-applet\`, outside any git
repository. It is therefore **not versioned and not backed up**. Before it is
relied on, it belongs in a repo and on GitHub. Recorded as an open gap rather
than left implied.

## Retirement

When either upstream change lands, delete the bridge and point this mod at the
upstream transport. The transport must be selectable by config so retirement is a
config change, not a rewrite.

- Preferred: `herdrdev/herdr-app` adds capability-gated named-pipe / Unix-domain-socket
  connect for mods. Filed: https://github.com/herdrdev/herdr-app/issues/1572
- Also acceptable: `1jehuang/jcode` adds a loopback TCP/WS listener beside `--socket`.
  Filed: https://github.com/1jehuang/jcode/issues/2433

Both are open and readable as of 2026-11-28T12:28Z.

## Measured on this host (2026-11-28T02:50Z)

All read-only or self-contained, self-cleaning probes on `KOOSHAPARI-DESK`:

| Transport | Result |
| --- | --- |
| AF_UNIX path socket, `%TEMP%` | `EACCES` |
| AF_UNIX path socket, home | `EACCES` |
| Named pipe `\\.\pipe\<name>` | OK |
| Named pipe, hash-style name | OK |
| Named pipe, dotted name | OK |
| Loopback TCP bind and connect | OK |

So AF_UNIX is denied on this host and named pipes are the only working local
endpoint type. Python here also lacks `socket.AF_UNIX` entirely, which is why the
bridge is Node rather than Python.

Port `8791` was measured **occupied** by an unrelated local service that answers
`HTTP 401 {"error":{"message":"invalid pool client key"}}`. It is not a free
default. The default is now `47821`, verified free and verified to serve
`/health` on the live host.

## Pipe derivation replaces the earlier guess list

An earlier revision probed four guessed endpoint names and connected to none of
them. That was replaced by the source-derived name above, which connects.

The endpoint is a Windows named pipe. Read from jcode's own source rather than
guessed: `crates/jcode-transport/src/windows.rs`, `path_to_pipe_name`.

```
stem       = file_stem of the socket path, [A-Za-z0-9_-] only, max 32, fallback "jcode"
normalized = socket path with \ replaced by /, ASCII-lowercased
pipe       = \\.\pipe\<stem>-<sha256(normalized)[0..16]>
```

Validated against the crate's own test vector before use:

| Input | Expected | Computed |
| --- | --- | --- |
| `C:\a\b\jcode.sock` | `\\.\pipe\jcode-52dfdb00b2f35a71` | match |

Live result on this host:

| Item | Value |
| --- | --- |
| socket path | `C:\Users\koosh\AppData\Local\Temp\jcode-koosh\jcode.sock` |
| derived pipe | `\\.\pipe\jcode-a930d863d87e3015` |
| connect test | CONNECTED |
| bridge `/health` | `200 {"status":"ok","upstream":"derived pipe name"}` |

Two things this corrects from earlier notes:

- `jcode.sock.hash` holds `a0ae514c4`, which is `servers.json`'s `git_hash`. It is
  **not** a pipe name, and the pipe is not named after it.
- There is no `jcode.sock` file on disk even with `dir /a`. The path in
  `servers.json` is logical; only the pipe carries the traffic.

AF_UNIX is not involved on Windows and is denied here anyway (`EACCES`), which is
why the symbol `AF_UNIX` above appears only as a non-Windows fallback.

### Verified behaviour

| Test | Result |
| --- | --- |
| Daemon running | `HTTP 200 {"status":"ok","upstream":"derived pipe name"}` |
| Port already in use | exit 1, names the port, refuses any fallback |
| Daemon not running | `HTTP 503 {"status":"degraded","reason":"upstream down","tried":[...]}` in ~300 ms |
| Socket resolution | read from `servers.json`, reported as `socket_source` |
| `herdr-app check` on the mod | `check passed` |
| Credentials held | none |
| Processes spawned by the mod | none |
