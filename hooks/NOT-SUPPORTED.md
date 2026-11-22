# Cross-harness adapters: status and evidence

Both other harnesses on this host now have a working adapter. Neither has a
shell lifecycle hook in the Jcode sense, so each uses its own native extension
point. Everything below cites the command that proves it.

| Harness | Extension point | Adapter | Live proof |
|---|---|---|---|
| Jcode / KCode | `[hooks]` in `~/.jcode/config.toml`, env + payload | `hooks/state/agent-state.ps1` | `docs/hooks-live-proof.md` |
| Codex | `~/.codex/hooks.json`, PascalCase arrays, JSON on stdin | `hooks/codex/codex-state.ps1` | `harness":"codex` lines in the ledger |
| OpenCode | `%APPDATA%\opencode\plugin\*.ts`, in-process event bus | `hooks/opencode/harness-ledger.ts` | `harness":"opencode` lines in the ledger |

All three write the same record shape into
`~/.jcode/state/agent-ledger.jsonl`, so one query covers every harness.

## Codex

Schema, read from the installed build rather than assumed:

```
> type %USERPROFILE%\.codex\hooks.json
{ "hooks": { "PostToolUse": [ { "hooks": [ { "command": "...", "timeout": 10, "type": "command" } ] } ], ... } }
```

Event names observed in `C:\Users\koosh\.codex\config.toml` under
`[hooks.state]` and in the binary: `SessionStart`, `UserPromptSubmit`,
`PreToolUse`, `PostToolUse`, `Stop`, `SessionEnd`, `PermissionRequest`,
`Interrupt`, `SubagentStart`, `SubagentStop`.

Payload fields, extracted from the shipped binary:

```
> rg -a -o --no-filename "hook_event_name|tool_input|tool_response|transcript_path|permission_mode|stop_hook_active" ^
    C:\Users\koosh\AppData\Roaming\npm\node_modules\@openai\codex\node_modules\@openai\codex-win32-x64\vendor\x86_64-pc-windows-msvc\bin\codex.exe
hook_event_name
permission_mode
stop_hook_active
tool_input
tool_response
transcript_path
session_id
```

Codex passes the payload as JSON on **stdin**, so `codex-state.ps1` reads stdin
to EOF (safe here, unlike the Jcode observer whose stdin stays open).

Mapping used, all canonical Jcode vocabulary:

```
SessionStart      -> session_start
UserPromptSubmit  -> turn_start
PreToolUse        -> pre_tool
PostToolUse       -> post_tool
Stop              -> turn_end      (status ok)
Interrupt         -> turn_end      (status interrupted)
PermissionRequest -> blocked
SessionEnd        -> session_end
SubagentStart     -> subagent_start
SubagentStop      -> subagent_stop
```

Wiring is additive: every existing hook entry in `hooks.json` was preserved and
the adapter appended next to it. Backup:
`%USERPROFILE%\.codex\hooks.json.bak-ledger-20261122-0900`.

### Known timing constraint

Codex clamps `SessionEnd` and `Interrupt` hook timeouts to 3 seconds:

```
warning: clamping SessionEnd hook timeout to 3s in C:\Users\koosh\.codex\hooks.json
warning: clamping Interrupt hook timeout to 3s in C:\Users\koosh\.codex\hooks.json
```

On a loaded machine a PowerShell cold start can exceed that, so `session_end`
is the record most likely to be dropped. `turn_end` (Stop) is unaffected and
remains the reliable turn close. Observed in a real run: `session_start`,
`turn_start`, `pre_tool`, `post_tool` and `turn_end` all recorded;
`session_end` did not.

## OpenCode

There is no shell hook and no lifecycle command. The extension point is an
in-process plugin. Three facts had to be established by test, not by docs,
because the published v2 docs do not describe this build:

1. **Discovery directory is `plugin/`, singular.** `opencode debug config`
   resolves a file placed in `%APPDATA%\opencode\plugin\` into a
   `file:///...` spec. Files placed in `plugins/` were not resolved.
2. **`plugins` in `opencode.jsonc` is rejected by this build.**
   ```
   WARN configuration compatibility diagnostic source=opencode.jsonc
        path="[\"plugins\"]" kind=unsupported
        action="Omitted native setting that cannot be represented in V1"
   ```
   So wiring is by file placement in `plugin/`, and the config needs no edit.
3. **The v2 `Plugin.define` contract is not what this build calls.** A plugin
   importing `@opencode/plugin` loaded nothing. The contract that works is a
   default-exported async function returning hooks:
   ```ts
   export default async ({ directory }) => ({ event: async ({ event }) => { ... } })
   ```
   The installed build reports `version=1.18.25`.

Load proof, independent of any model call:

```
> opencode debug config >nul
> type %USERPROFILE%\.jcode\state\opencode-plugin.log
{"ts":"2026-11-22T10:01:54.006Z","event":"plugin_loaded","version":null,"directory":"C:\\Windows"}
```

Event mapping, with what has actually been exercised marked:

| OpenCode event | ledger event | exercised |
|---|---|---|
| `session.created` | `session_start` | yes |
| `session.idle` | `turn_end` (status ok) | yes |
| `session.deleted` | `session_end` | not yet |
| `permission.asked` | `blocked` | not yet |
| `tool.execute.before` | `pre_tool` | not yet |
| `tool.execute.after` | `post_tool` | not yet |
| `chat.message` | `turn_start` | not yet |

Unknown event types are ignored. Tool events did not fire in the proving run
because the prompt invoked no tools; they are mapped but unproven until a run
that calls one.

Install path: `%APPDATA%\opencode\plugin\harness-ledger.ts`, copied from
`hooks/opencode/harness-ledger.ts`.

## What is deliberately not done

- No pruning of `~/.codex/skills` or `~/.agents/skills`. Those hold other
  people's skills and are not ours.
- No edits to live session JSON, and no restart of `hc`.
- No blocking behaviour in any adapter. All observers exit 0 and write nothing
  to stdout. Codex reads stdout as a hook decision for some events, so silence
  is a correctness requirement there, not just politeness.
