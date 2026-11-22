# End-to-end proof: hx -> hc fleet loop

Captured 2026-11-21 ~20:15-20:30 Pacific on `kooshapari-desk` (Windows).

Environment, from `hx doctor --json`:

- hc binary: `C:\Users\koosh\AppData\Local\Programs\herdr-core\hc.exe`, version `0.1.21`
- transport: named pipe `\\.\pipe\herdr-core-koosh-default.sock` (from `env:HC_TERMINAL_SOCKET`)
- server: `kooshapari-desk` 0.1.21, pid 18920, 32 live terminals
- self: `t3c`, session `session_jaguar_1795320853690_964cea5aba845473`
- `checksSummary: 7/7 checks passed`

Note on invocation: `hx` is not on `PATH` on this host, so every command below was
run as `bun src/cli/index.ts ...` from the repo root. Same code path as the shim.

Session-started hygiene: the only terminal this proof created, killed and removed is
`t3m` (`hp-e2e`). No other terminal was touched, and hc was not restarted or stopped.

## a. Real flags available (`hx fleet spawn --help`)

`fleet spawn` does not have a dedicated help page; it prints the top-level help, which
is where the spawn contract lives. Exit code 0.

```
hx 0.1.0 - hc (herdr-core) plumbing

usage:
  hx doctor [--json]                  harness, hc binary, transport, server, session, cwd
  hx rpc <method> [json]              raw JSON-RPC call, pretty JSON
  hx fleet ls|spawn|get|read|send|keys|wait|kill|rm|label
  hx status [--json]                  compact table of live terminals
  hx watch [--json]                   stream events.subscribe, one line per event

global flags:
  --json                              machine-readable output
  --timeout <seconds>                 per-call timeout (rpc, fleet send/wait/spawn)

fleet spawn:
  hx fleet spawn --name <n> [--label k=v]... [--cwd <dir>] [--line "<shell>"] [--wait] [--no-parent]
  hx fleet spawn --name <n> [--label k=v]... -- <program> [args...]
```

Implemented flags beyond the help text (`src/cli/index.ts`, `case "spawn"`):
`--no-notify`, `--outlive-parent`, `--keep`, `--rm`, and `--timeout`.

## b. Spawn a background terminal with labels

```
> bun src/cli/index.ts fleet spawn --name hp-e2e --label job=e2e --label agent=harness-plumbing --label token=hp-e2e-marker --line "echo harness-plumbing-e2e && ping -n 8 127.0.0.1 >nul" --json
```

Trimmed result:

```json
{
  "address": "t3m",
  "argv": ["C:\\WINDOWS\\system32\\cmd.exe", "/d", "/s", "/c", "echo harness-plumbing-e2e && ping -n 8 127.0.0.1 >nul"],
  "cwd": "C:\\Windows",
  "labels": {
    "agent": "harness-plumbing",
    "job": "e2e",
    "token": "hp-e2e-marker"
  },
  "name": "hp-e2e",
  "parent": "t3c",
  "pid": 45060,
  "state": "live",
  "turn": 0
}
```

PASS: address `t3m` returned, all three labels round-tripped from the request.

## c. Read its output

```
> bun src/cli/index.ts fleet read t3m
harness-plumbing-e2e
```

PASS: the program's stdout is readable through the fleet API. Exit code 0.

## d. Wait for the program to stop

```
> bun src/cli/index.ts fleet wait t3m --timeout 30
t3m ended (exit, turn 0)
```

PASS: `wait` blocked until the program exited and reported the reason.

## e. Kill, remove, prove gone

```
> bun src/cli/index.ts fleet kill t3m --json
  "address": "t3m",
  "exit_code": 0,
  "signal": null,
  "state": "finished",

> bun src/cli/index.ts fleet rm t3m
removed t3m
```

Absence, three ways:

```
> bun src/cli/index.ts fleet ls --json        -> t3m_present=False, hpe2e_present=False
> bun src/cli/index.ts fleet ls --all --json  -> no t3m
> bun src/cli/index.ts fleet get t3m
rpc error not_found: no terminal "t3m" (see `hc ls --all`)
```

PASS. `fleet ls` only lists live terminals, so it never contained the finished terminal;
the `--all` listing did contain it until `rm`, and `get` now returns `not_found`.

## f. Hooks: wired, but NOT proven live

Result: **FAIL for live proof.** The ledger is wired in config and the hook code
passes its own tests, but no hook record was produced by a real session turn.

Evidence, in order:

1. `~/.jcode/config.toml` declares the hooks (lines 188-193):

```toml
[hooks]
turn_start    = ['powershell ... harness-plumbing/hooks/state/agent-state.ps1 turn_start', 'powershell ... .jcode/hooks/herdr-jcode-meta.ps1']
turn_end      = ['powershell ... agent-state.ps1 turn_end', 'powershell ... herdr-jcode-meta.ps1']
session_start = ['powershell ... agent-state.ps1 session_start', 'powershell ... herdr-jcode-meta.ps1']
session_end   = ['powershell ... agent-state.ps1 session_end', 'powershell ... herdr-jcode-meta.ps1']
post_tool     = 'powershell ... agent-state.ps1 post_tool'
```

2. The ledger exists but is stale. `~/.jcode/state/agent-ledger.jsonl`: 2 lines,
   mtime `11/21/2026 6:28:11 AM`, newest record `2026-11-21T14:28:10.596Z`. Nothing
   newer than the start of this run (2026-11-22T04:14Z).

3. The hook code itself works. `hooks/state/selftest.ps1` with `JCODE_STATE_DIR`
   pointed at a temp dir:

```
PASS  ledger exists
PASS  ledger has four records
PASS  every ledger line is JSON
PASS  ledger carries hc_terminal_id
PASS  ledger carries harness
PASS  token counters recorded
PASS  session snapshot exists
PASS  snapshot has four turns
PASS  snapshot tokens are cumulative
PASS  snapshot resume command
PASS  snapshot terminal id
PASS  JCODE_HOOKS_DISABLED=1 writes nothing

all checks passed
```

4. A real session turn was run to force the hooks:

```
> jcode run --quiet --no-update --tools none "Reply with the single word ok"
ok
[Tokens] upload: 31977 download: 5
```

   Ledger afterwards: still 2 lines, same mtime, same last record. No `turn_end`,
   no `session_start`, no `post_tool` row.

5. During the same window two further records did appear, and they are **not** hook
   evidence. Both carry `"session_id":"manual-adapter-check"`, `"model":"manual"` and
   null tokens/duration:

```
{"ts":"2026-11-22T04:21:14.812Z","event":"turn_end","harness":"kcode","session_id":"manual-adapter-check",...,"model":"manual","status":"ok",...}
{"ts":"2026-11-22T04:24:06.424Z","event":"turn_end","harness":"kcode","session_id":"manual-adapter-check",...,"model":"manual","status":"ok",...}
```

   Those are the hook script invoked by hand with `JCODE_HOOK_*` set, exactly like the
   older `hx-wiring-check` record (`model:"wiring-check"`). Every record in the ledger
   today is a manual probe, not a harness-fired event.

### Why they cannot fire (root cause)

The bundled hook contract (`docs/HOOKS.md`) defines hooks as **single command
strings**, and does not define `turn_start` at all:

- recognised keys: `turn_end`, `session_start`, `session_end`, `pre_tool`,
  `post_tool`, `post_tool_feedback`, `pre_tool_transform` (the only array-typed key),
  plus the `*_timeout_ms` scalars.
- the config above passes **arrays of strings** to `turn_start`/`turn_end`/
  `session_start`/`session_end`, and uses a key (`turn_start`) that is not part of
  the schema.

So `[hooks]` cannot deserialize, and no hook in that table is registered.

### Fix (operator or config owner, not applied by this task)

One command per event. To keep both observers, chain them in a single script, e.g.
`hooks/state/observers.ps1` that runs `agent-state.ps1` and then
`herdr-jcode-meta.ps1`, and point each event at it:

```toml
[hooks]
turn_end      = 'powershell -NoProfile -ExecutionPolicy Bypass -File C:/Users/koosh/.jcode/hooks/observers.ps1 turn_end'
session_start = 'powershell -NoProfile -ExecutionPolicy Bypass -File C:/Users/koosh/.jcode/hooks/observers.ps1 session_start'
session_end   = 'powershell -NoProfile -ExecutionPolicy Bypass -File C:/Users/koosh/.jcode/hooks/observers.ps1 session_end'
post_tool     = 'powershell -NoProfile -ExecutionPolicy Bypass -File E:/koosh/CodeProjects/harness-plumbing/hooks/state/agent-state.ps1 post_tool'
```

This was deliberately **not** applied: collapsing two observers into one line requires
choosing the chaining order, which is a config-owner decision.

### Exact command to prove hooks live after the fix

Run one real turn, then read the ledger tail:

```powershell
jcode run --quiet --no-update --tools none "hook probe"
Get-Content "$env:USERPROFILE\.jcode\state\agent-ledger.jsonl" -Tail 3
```

A `turn_end` record with a fresh `ts` is the pass condition. (For a smoke test that
does not touch the real ledger, set `JCODE_STATE_DIR` to a temp dir first.)

## Summary

| Step | Result |
| --- | --- |
| a. spawn flags | PASS (real flags captured) |
| b. spawn + labels | PASS (address `t3m`, 3 labels) |
| c. read output | PASS (`harness-plumbing-e2e`) |
| d. wait for exit | PASS (`ended (exit, turn 0)`) |
| e. kill + rm + absence | PASS (`not_found`, absent from `ls` and `ls --all`) |
| f. hooks live | FAIL: wired and unit-tested, not firing (invalid `[hooks]` schema) |
