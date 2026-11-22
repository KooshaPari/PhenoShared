# hooks

Harness-side plumbing for Jcode/KCode. These scripts record agent state and
identity locally. They do not print escape sequences, do not read `HERDR_*`,
and never start, stop, restart or signal `hc` / `herdr`.

```
hooks/
  state/
    agent-state.ps1   Windows hook: ledger + per-session snapshot
    agent-state.sh    POSIX hook: same contract, JSON via python3
    ledger-core.ps1   shared record/snapshot writer for other harness adapters
    selftest.ps1      self-contained test for agent-state.ps1
  codex/
    codex-state.ps1   Codex hook: stdin JSON -> ledger record
  opencode/
    harness-ledger.ts OpenCode plugin: server event stream -> ledger record
  guard/
    pre-tool-guard.ps1  optional blocking pre_tool guard (NOT wired)
  NOT-SUPPORTED.md    per-harness adapter status and evidence
```

All adapters append to one ledger so a query does not have to know which
harness produced a record. `harness` on the record says which.

## Files produced

| Path | Contents |
|---|---|
| `~/.jcode/state/agent-ledger.jsonl` | one JSON object per observed event, append-only |
| `~/.jcode/state/current/<session>.json` | latest snapshot for one session: state, turn, cumulative tokens, resume command |

Override the root with `JCODE_STATE_DIR` (used by tests and `selftest.ps1`).

## Ledger record

```json
{
  "ts": "2026-11-21T10:00:00.000Z",
  "event": "turn_end",
  "harness": "jcode",
  "session_id": "session_dolphin_1795231553691_5287d355e7f7c967",
  "session_id_source": "env",
  "hc_terminal_id": "t1y",
  "hc_scope": "0-2dd3...",
  "hc_socket": "\\\\.\\pipe\\herdr-core-koosh-default.sock",
  "cwd": "E:\\koosh\\CodeProjects\\example",
  "model": "gpt-6-luna",
  "status": "ok",
  "source": null,
  "duration_ms": 1200,
  "output_bytes": null,
  "tool": null,
  "tokens": { "input": 100, "output": 40, "cache_read": 10, "cache_write": 5, "prompt": 80 },
  "resume": "jcode --resume session_dolphin_1795231553691_5287d355e7f7c967"
}
```

`tool` is `{ "name": ..., "call_id": ... }` for `post_tool`. Token fields come
from `JCODE_HOOK_*_TOKENS` and are `null` when the harness does not supply them.

`session_id_source` says how the session was identified: `env`
(`JCODE_HOOK_SESSION_ID`), `payload` (`JCODE_HOOK_PAYLOAD.session_id`),
`jcode_env`, or a harness variable such as `kcode_session_id`. When nothing
identifies the session the record keeps `session_id: null` with
`session_id_source: "unresolved"`, writes no snapshot, and never writes the
literal `unknown`.

## Environment consumed

`JCODE_HOOK_EVENT`, `JCODE_HOOK_SESSION_ID` (the resume id),
`JCODE_HOOK_CWD`, `JCODE_HOOK_STATUS`, `JCODE_HOOK_SOURCE`,
`JCODE_HOOK_MODEL`, `JCODE_HOOK_DURATION_MS`, `JCODE_HOOK_OUTPUT_BYTES`,
`JCODE_HOOK_TOOL_NAME`, `JCODE_HOOK_TOOL_CALL_ID`,
`JCODE_HOOK_INPUT_TOKENS`, `JCODE_HOOK_OUTPUT_TOKENS`,
`JCODE_HOOK_CACHE_READ_TOKENS`, `JCODE_HOOK_CACHE_WRITE_TOKENS`,
`JCODE_HOOK_PROMPT_TOKENS`, `HC_TERMINAL_ID`, `HC_SCOPE`,
`HC_TERMINAL_SOCKET`, `JCODE_HOOK_PAYLOAD`, `JCODE_STATE_DIR`.

`JCODE_HOOKS_DISABLED=1` is set **by the harness in the hook's own
environment**, so it is not a self-guard and must never make an observer exit.
It only stops commands the hook spawns from re-entering the hook.

Observer hooks must not read stdin: it is redirected but stays open, so a read
blocks until the timeout kills the hook. Use `JCODE_HOOK_PAYLOAD` instead.

Harness detection requires a `KCODE_HOOK_*` variable to report `kcode`. A bare
`KCODE_*` scan is wrong because a nested run inherits the parent's block.

## Wiring (Jcode)

Jcode parses hook commands shell-style but executes them **directly, not through
a shell**. On Windows, invoke PowerShell explicitly and use forward slashes in
single-quoted TOML strings:

```toml
[hooks]
turn_start    = 'powershell -NoProfile -ExecutionPolicy Bypass -File E:/koosh/CodeProjects/harness-plumbing/hooks/state/agent-state.ps1 turn_start'
turn_end      = 'powershell -NoProfile -ExecutionPolicy Bypass -File E:/koosh/CodeProjects/harness-plumbing/hooks/state/agent-state.ps1 turn_end'
session_start = 'powershell -NoProfile -ExecutionPolicy Bypass -File E:/koosh/CodeProjects/harness-plumbing/hooks/state/agent-state.ps1 session_start'
session_end   = 'powershell -NoProfile -ExecutionPolicy Bypass -File E:/koosh/CodeProjects/harness-plumbing/hooks/state/agent-state.ps1 session_end'
post_tool     = 'powershell -NoProfile -ExecutionPolicy Bypass -File E:/koosh/CodeProjects/harness-plumbing/hooks/state/agent-state.ps1 post_tool'
```

On POSIX, wire `sh /path/to/hooks/state/agent-state.sh <event>`.

Observers are detached and fire-and-forget; failures must be inert, so the
script exits 0 unconditionally and writes nothing to stdout.

## Guard (opt-in, unwired)

`guard/pre-tool-guard.ps1` is read-only until you add a `pre_tool` entry. It
blocks a short list of irreversible commands (`hc stop`, killing hc/herdr,
`diskpart`, `format X:`, root `rm -rf`, host shutdown, recursive delete of the
state ledger). Exit 0 allows, exit 2 blocks and returns the rule id to the
model. It fails open on anything it cannot parse and never echoes the command.

## Self-test

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File hooks/state/selftest.ps1
```

Creates a throwaway state directory and verifies JSON validity,
`hc_terminal_id`, `harness`, token capture, the cumulative snapshot, that
`JCODE_HOOKS_DISABLED=1` still records, the payload fallback, and the
unresolved-identity case. It never touches the real `~/.jcode/state` ledger.

See `docs/hooks-live-proof.md` for the live proof against a spawned
non-interactive session, including the exact hook environment.
