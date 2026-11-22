# Operator runbook

What this repo installs, how it talks to hc, and the traps that cost us time.

## Component map

| Layer | Entry point | Purpose |
|---|---|---|
| CLI | `hx` (`src/cli/index.ts`) | doctor, raw rpc, fleet control, autolabel |
| MCP | `hx-mcp` (`src/mcp/server.ts`) | 11 fleet tools over stdio, for any MCP-capable harness |
| Hooks | `hooks/state/agent-state.ps1` / `.sh` | lifecycle ledger + per-session state, fed by harness hook events |
| Guard | `hooks/guard/pre-tool-guard.ps1` | opt-in `pre_tool` gate, not wired by default |
| Skills | `skills/*/SKILL.md` | six operator skills |
| Install | `install/install.ps1`, `install.sh`, `home-manager.nix` | shims, PATH, skill links; dry-run first |

## How we talk to hc (herdr-core)

- Core binary: `%LOCALAPPDATA%\Programs\herdr-core\hc.exe` (not on PATH), version 0.1.21.
- Transport: **Windows named pipe**, exported to every program hc runs as
  `HC_TERMINAL_SOCKET=\\.\pipe\herdr-core-<user>-<profile>.sock`.
- Identity: `HC_TERMINAL_ID` (e.g. `t1y`) and `HC_SCOPE`.
- Protocol: JSON-RPC 2.0, one message per line, 32 methods (`hello`, `server.*`,
  `terminal.*`, `machine.*`, `file.*`, `doc.*`, `events.subscribe`, `rpc.discover`).
- The legacy `herdr` TUI is **deprecated**. Its variables (`HERDR_SOCKET_PATH`,
  `HERDR_PANE_ID`, ...) are stale and `hx doctor` warns about them. Never use them.

## Daily commands

```
hx doctor --json            # 7 checks: harness, binary, transport, server, self, session, cwd
hx fleet ls --json          # live terminals with labels
hx fleet spawn --name foo --label purpose=test -- cmd /c echo hi
hx fleet read <addr>        # screen + history
hx fleet wait <addr>        # blocks until it stops; returns exit code
hx fleet send <addr> "..."  # type a line
hx fleet label --self name=mcpfinder
hx fleet autolabel --dry-run | --apply | --revert
hx watch                    # live event stream
```

## Traps we have already paid for

1. **Hook values must be single command strings.** TOML arrays on
   `turn_start`/`turn_end`/`session_start`/`session_end` make the whole `[hooks]`
   table fail to deserialize, so *nothing* runs and there is no error visible in the
   UI. If the ledger stops growing, check this first.
2. **Do not leave the legacy `herdr-jcode-meta.ps1` observer wired.** It belongs to
   the dead TUI plane.
3. **A config edit is cached; a script edit is not.** Changing the command string in
   `config.toml` needs a session reload. Editing the `.ps1` takes effect on the next
   event, because the command is re-executed each time.
4. **`JCODE_HOOKS_DISABLED=1` appears in a hook's own environment.** Treating it as a
   recursion guard silently disables every observer.
5. **Bash tool calls execute inside terminal `t3c`, not the session's `HC_TERMINAL_ID`.**
   Parent attribution that looks wrong is usually telling the truth.
6. **`swarm spawn` can report `deadline has elapsed` while the agent starts anyway.**
   Always check for an existing worker before retrying, or you get three agents
   rewriting one file.
7. **`HERDR_*` present does not mean the TUI is alive.** Verify with `herdr status`
   before believing any pane identifier.

## Relocation state

C: crossed the 500,000,000,000-byte threshold (446 GB free at last measure). Policy:
new work goes to `E:\koosh\{CodeProjects,Agents}`. Phase 1 reclaims regenerable build
artifacts (`node_modules`, `.venv`, `target`, `dist`, `__pycache__`). Phase 2 moves
cold archives and inactive repos, verifying content before removing sources.
