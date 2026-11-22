# Live hook proof

Evidence that `hooks/state/agent-state.ps1` is wired into a real, non-interactive
Jcode session, what the harness actually hands a hook, and the defect that made
every observer a silent no-op.

Run date: 2026-11-21 (UTC), build `v0.93.460-k0.1.0-dev (5f96190ea)`.

## The invocation

There is no `-p` / `--print` / `--non-interactive` flag in this build. The
non-interactive entry point is the `run` subcommand, which hosts the agent
in-process and prints the final answer:

```
"C:\Users\koosh\AppData\Local\jcode\bin\jcode.exe" run --quiet --json \
  -C E:\koosh\CodeProjects\harness-plumbing "reply with the single word ok"
```

`--json` (or `--ndjson`) only selects the output shape; `--quiet` suppresses
status chrome. The same argv was spawned through the fleet CLI so the spawned
terminal owns the session:

```
bun src/cli/index.ts fleet spawn --name hookproof2 --label purpose=hookproof -- \
  "C:\Users\koosh\AppData\Local\jcode\bin\jcode.exe" run --quiet --json \
  -C E:\koosh\CodeProjects\harness-plumbing "reply with the single word ok"
```

The spawn reported `t3s live hookproof2`, and the run reported:

```json
{ "session_id": "session_mosquito_1795322329652_06a4c1b062f990d7",
  "provider": "OpenAI", "model": "gpt-6.1-sol", "text": "ok",
  "usage": { "input_tokens": 41094, "output_tokens": 5,
             "cache_read_input_tokens": 4352, "cache_creation_input_tokens": 0 } }
```

## What a hook actually receives

Captured by temporarily adding an environment probe to the `[hooks]` block
(probe lives in scratch, not in this repo), then running the command above:

```
event=session_start
JCODE_HOOK_CWD=C:\Windows
JCODE_HOOK_EVENT=session_start
JCODE_HOOK_MODEL=gpt-6.1-sol
JCODE_HOOK_PAYLOAD=<147 bytes> {"cwd":"C:\\Windows","event":"session_start",
  "model":"gpt-6.1-sol","session_id":"session_gorilla_1795322182952_bc80ba8a5a5f2d0f",
  "source":"create"}
JCODE_HOOK_SESSION_ID=session_gorilla_1795322182952_bc80ba8a5a5f2d0f
JCODE_HOOK_SOURCE=create
JCODE_HOOKS_DISABLED=1
HC_TERMINAL_ID=t3c
KCODE_SESSION_ID=session_elephant_1795321041753_3c4d31babd558143
```

Three facts matter:

1. `JCODE_HOOKS_DISABLED=1` is set **in the hook's own environment**. It exists
   so commands the hook spawns cannot re-enter the hook; it is not a signal that
   this invocation is nested.
2. Session identity, cwd and model are all present, and `JCODE_HOOK_PAYLOAD`
   repeats them as JSON.
3. `KCODE_SESSION_ID` is the **parent** agent's session, inherited. It must be a
   last-resort fallback, never the first choice.

Operational note: observer hooks must not read stdin. It is redirected but stays
open, so `[Console]::In.ReadToEnd()` blocks until the timeout kills the hook.

Neither a config reload nor a fresh session is needed for a **script** change:
Jcode executes the configured command for each event, so the next event runs the
new script. A **config** edit is different: the command list is cached, so the
running process must reload config (a new session always does).

## Root cause of `session_id: "unknown"`

The script began with:

```powershell
if ($env:JCODE_HOOKS_DISABLED -eq '1') { exit 0 }
```

Because the harness sets that variable to `1` for every hook process, the script
exited before writing anything. Hooks were firing; every write was suppressed.
The only two ledger records that existed (`hx-wiring-check`, and one `unknown`
whose `cwd`/`model` were also empty) came from invocations that bypassed this
path: a manual wiring test and a launcher that did not set the variable.

## Ledger before and after

Before the fix, `~/.jcode/state/agent-ledger.jsonl` had 2 records (the manual
wiring check at 11:13Z and a single `unknown` at 14:28Z). After the fix, the
spawned sessions wrote:

```
session_mosquito_1795322329652_06a4c1b062f990d7  session_start  t3s
  cwd=E:\koosh\CodeProjects\harness-plumbing model=gpt-6.1-sol source=create
session_mosquito_1795322329652_06a4c1b062f990d7  session_end    t3s  source=close
session_eagle_1795322362038_007606f15fc7f91e    turn_end       t3t
  cwd=E:\koosh\CodeProjects\harness-plumbing model=gpt-6.1-sol status=ok
  duration_ms=2618 tokens={input:41094,output:5,cache_read:40832,cache_write:0,prompt:41094}
```

`hc_terminal_id` matches the terminal the fleet CLI created, so the record is
attributed to the spawned session, not to the caller.

`~/.jcode/state/current/session_mosquito_1795322329652_06a4c1b062f990d7.json`
exists and is sane: `state: closed`, `turn: 2`, `session_id_source: env`,
`resume: jcode --resume …`, and the same cwd/model/terminal id. (`turn_end`
counted one turn plus `session_end` as the second event.)

## Fix summary

* Removed the `JCODE_HOOKS_DISABLED` self-guard in both `agent-state.ps1` and
  `agent-state.sh`, with a comment explaining what the variable means.
* Added layered identity: `JCODE_HOOK_SESSION_ID` → `JCODE_HOOK_PAYLOAD.session_id`
  → `JCODE_SESSION_ID` → `KCODE_SESSION_ID` / `CLAUDE_SESSION_ID` /
  `OPENCODE_SESSION_ID`. Each record now carries `session_id_source`.
* cwd and model fall back to the payload.
* An unattributable event writes a ledger line with `session_id: null` and
  `session_id_source: "unresolved"` (plus `resume: null`), and writes no
  per-session snapshot. The literal `unknown` is no longer produced.
* Harness detection now requires a `KCODE_HOOK_*` variable; a bare `KCODE_*`
  scan labelled every jcode session `kcode` because nested runs inherit the
  parent's block.

`hooks/state/selftest.ps1` covers the new contract: 23 checks, including
"JCODE_HOOKS_DISABLED=1 still records", payload fallback, and the unresolved
case.

## Environment overrides

Setting `JCODE_HOOK_SESSION_START` / `JCODE_HOOK_TURN_END` in the parent shell
did not change which command `jcode run` executed in this build: a directly
executable `.cmd` probe in the config fired, the same probe supplied only through
the env override did not. Wire hooks through `~/.jcode/config.toml`; treat the
env overrides as unverified here.
