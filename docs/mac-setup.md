# macOS setup (parity with the desk)

Verified on `macbookpro` (`kooshapari`, arm64, zsh) on 2026-11-22.

## What was installed

| Piece | Where |
|---|---|
| repo | `~/CodeProjects/harness-plumbing` (branch `feat/core`) |
| shims | `~/.local/share/harness-plumbing/bin/{hx,hx-mcp}` |
| PATH block | `~/.zshrc` (inserted by `install.sh --profile`) |
| skills | `~/.jcode/skills`, `~/.codex/skills`, `~/.config/opencode/skills` |
| MCP | `~/.jcode/mcp.json` (`servers.hx-mcp`), `~/.codex/config.toml` (`[mcp_servers.hx-mcp]`), `~/.config/opencode/opencode.json` (`mcp.hx-mcp`) |
| hooks | `~/.jcode/config.toml` `[hooks]` → `hooks/state/agent-state.sh` |

Backups made before every edit: `config.toml.bak-hooks-<ts>`,
`config.json.bak-hxmcp-<ts>`, `config.toml.bak-hxmcp-<ts>`.

## Install

```sh
cd ~/CodeProjects/harness-plumbing
sh install/install.sh --dry-run --profile "$HOME/.zshrc"   # preview
sh install/install.sh --profile "$HOME/.zshrc"             # apply
```

`install.sh` is not committed executable, so invoke it with `sh`. It derives the skill
list from `skills/*/SKILL.md`, so new skills need no installer edit.

## Verified

```
~/.local/share/harness-plumbing/bin/hx doctor   → 6/7 (harness "none detected" in a plain
                                                   ssh shell; expected)
hc-binary  /Users/kooshapari/.local/bin/hc 0.1.21
server     macbookpro 0.1.21, via stdio fallback (`hc connect`)
skills      7 in each of the three harness roots
MCP probe   printf initialize | bun src/mcp/server.ts → "hx-mcp 0.1.0 ready (tools: 11)"
hook probe  JCODE_HOOK_SESSION_ID=… sh hooks/state/agent-state.sh session_start
            → ledger record + state/current/<sid>.json written
```

### Proven in a real session, not just a probe

`jcode run 'reply with the single word ok'` on the mac grew the ledger 4 → 5 and wrote:

```
{"event":"session_start","harness":"jcode","session_id":"session_crab_1795358833870_830ee69886438106",
 "session_id_source":"env","cwd":"/Users/kooshapari/CodeProjects/harness-plumbing",
 "model":"deepseek-v4.1-flash","resume":"jcode --resume session_crab_..."}
```

An earlier natural session (`session_ant_1795357839587_...`) had already written a
`session_end`, so the wiring is exercising on both start and end. The model call itself
returned `429 OpenCode Go usage limit reached (weekly, resets in 9h)`, which is a quota
fact, not a hook fact — the hook fired before the model refused.

- **hc's own view of the mac flaps.** At one point `hx fleet ls` from the desk showed
  `mac/t1`; minutes later both `mac` and `nixos` reported `unreachable` and mac terminals
  dropped to zero, while a direct `ssh mac` from this machine kept working. Treat that as
  hc-side machine connectivity, not as a broken install.

## Differences from the desk, and why

- **Transport is stdio, not a pipe.** The desk uses
  `\\.\pipe\herdr-core-koosh-default.sock`; macOS falls through to `hc connect` because
  no `HC_TERMINAL_SOCKET` was exported in a plain ssh shell. Inside a real hc terminal it
  should pick the socket up normally. `HC_TERMINAL_ID` is likewise unset outside a session.
- **`jcode` was v0.84.0 and is now v1.0.3** (matching the desk). `jcode update` downloads
  into `~/.jcode/builds/versions/<ver>/` and points `~/.jcode/builds/current/jcode` at it,
  but the PATH entry `/opt/homebrew/bin/jcode` was a symlink to the stale
  `~/bin/jcode`, so the old build kept winning. Repointed:

  ```
  ln -sfn ~/.jcode/builds/current/jcode /opt/homebrew/bin/jcode
  ```

  The old binary is untouched at `~/bin/jcode`, so reverting is one `ln -sfn` away.
  After the repoint, `jcode --version` → `v1.0.3 (a0ae514c4)` and MCP is verified:

  ```
  jcode mcp list      → hx-mcp [stdio; enabled]
  jcode mcp test hx-mcp → Connected … Tools: 11 (fleet_get … self_info)
  ```
- **Legacy hook commands were replaced.** The mac previously pointed `turn_start`,
  `turn_end`, `session_start` and `post_tool` at `~/.orca/agent-hooks/jcode-hook.sh`,
  `~/bin/jcode-combined-herdr-hook` and `~/bin/jcode-herdr-report` — the deprecated herdr
  plane. Those are now the shared ledger adapter. `pre_tool` was left alone
  (`~/bin/jcode-tool-safety`). Restore from the `.bak-hooks-*` backup to undo.
