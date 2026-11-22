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
8. **Task Scheduler cannot reach hc.** A scheduled task runs in a different logon
   session and the core pipe rejects it (`Access is denied (os error 5)`,
   `ECONNREFUSED`), while the same user's interactive shell gets 7/7. Measured 2
   successes in 10 runs. Run periodic hc work from a hook inside a real session
   instead — `hooks/state/session-start.ps1` does exactly that for fleet naming.

## Skills: where they live and how they are actually reached

| Harness | Skills directory | All six advertised? |
|---|---|---|
| Jcode / KCode | `~/.jcode/skills/<name>/SKILL.md` | yes |
| Codex | `~/.codex/skills/<name>/SKILL.md` | **no — budget cap** |
| OpenCode | `%APPDATA%\opencode\skills\<name>\SKILL.md` | yes |

`~/.config/opencode` is inert on opencode 1.18.x; the live root is `%APPDATA%\opencode`.

### The Codex skills budget, measured

Codex prints on stderr:

```
Exceeded skills context budget. All skill descriptions were removed and 1097
additional skills were not included in the model-visible skills list.
```

So with ~1,436 skills on this box, only **339** are advertised, cutting alphabetically at
`dispatch`. One merged budget across all roots, not one per root (observed split:
r2:4, r1:159, r0:158, plugin roots 18). Only `cost-discipline` of our six survives.

Two fixes do **not** work, verified by measurement:

- `-c features.omit_skill_descriptions=true` — the advertised block already carries no
  descriptions; entry count and the missing five are unchanged (133,727 vs 133,780 bytes
  is noise).
- `skill_search` — `codex features list` reports it true, but the tool is not exposed.
  Asked directly inside `codex exec`, the model answers that it has no such tool.

What does work: **name the skill explicitly**, e.g. `Use the $worktree-hygiene skill:`
followed by the task. Codex then reads `~/.codex/skills/worktree-hygiene/SKILL.md`
regardless of the advertised list. Verified by reading back section headings from the file.

There is also an advertised entry point: `a-skills-index` sorts before the cut and lists
all six with when-to-use guidance, so a Codex session can discover them even though the
five are not individually advertised. Verified PRESENT in the 339-entry catalog.

Do not prune `~/.codex/skills` to make room. It is not our directory, and 1,097 of those
skills are not ours to delete.

## Relocation state

C: crossed the 500,000,000,000-byte threshold (446 GB free at last measure). Policy:
new work goes to `E:\koosh\{CodeProjects,Agents}`. Phase 1 reclaims regenerable build
artifacts (`node_modules`, `.venv`, `target`, `dist`, `__pycache__`). Phase 2 moves
cold archives and inactive repos, verifying content before removing sources.
