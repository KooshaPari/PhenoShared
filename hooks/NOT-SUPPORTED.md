# Cross-harness adapters: status

Codex and OpenCode adapters are **not implemented** in this repo yet.

## Why not, and what exists instead

Jcode/KCode hooks share one vocabulary (`turn_start`, `turn_end`, `session_start`,
`session_end`, `pre_tool`, `post_tool`) and one process contract: env vars plus
stdin, executed directly with no shell. That is what `hooks/state/agent-state.*`
targets.

The other harnesses differ enough that a thin script cannot be reused safely:

| Harness | Hook declaration | Input | Missing equivalent |
|---|---|---|---|
| Codex | `~/.codex/hooks.json`, PascalCase event arrays | JSON on stdin (`hook_event_name`) | no `post_tool_feedback`; has `permission_request` / `interrupt`, which Jcode lacks |
| OpenCode | JS plugin (`~/.config/opencode/plugins/*.js`) | SDK events in-process | no lifecycle shell hook at all |
| Claude Code | settings `hooks` | JSON on stdin | different event names and matcher schema |

The existing host-level `herdr-agent-state.ps1` / `.js` files for Codex and
OpenCode target the **deprecated Herdr TUI** socket and the `herdr pane` CLI.
They are not a transport for hc (`herdr-core`) and this repo does not reuse them.

## If an adapter is added later

The mapping should be:

```
Codex SessionStart        -> session_start   (source=create)
Codex UserPromptSubmit    -> turn_start
Codex PreToolUse          -> pre_tool
Codex PostToolUse         -> post_tool
Codex Stop                -> turn_end        (status=ok)
Codex permission_request  -> ledger state "blocked" (kind=permission)
OpenCode session.created  -> session_start
OpenCode message.part     -> turn_start / turn_end
OpenCode permission.asked -> blocked
```

All adapters must call the same ledger writer and preserve the invariants in
`hooks/README.md`: no OSC escapes, no `HERDR_*` reads, exit 0 for observers, and
never touch a live hc/herdr process.
