# Registering `hx-mcp` with other harnesses

`hx-mcp` is the stdio MCP server in `src/mcp/server.ts`. Entry point used everywhere:

```
bun E:\koosh\CodeProjects\harness-plumbing\src\mcp\server.ts
```

It was verified standalone before any config edit, by piping an `initialize` +
`tools/list` handshake into it:

```
{"result":{"protocolVersion":"2024-11-05","capabilities":{"tools":{}},"serverInfo":{"name":"hx-mcp","version":"0.1.0"}, ...},"jsonrpc":"2.0","id":1}
{"result":{"tools":[{"name":"fleet_list", ...}, ...]},"jsonrpc":"2.0","id":2}
stderr: hx-mcp 0.1.0 ready (tools: 11)
```

11 tools: `fleet_list`, `fleet_get`, `fleet_read`, `fleet_send`, `fleet_keys`,
`fleet_wait`, `fleet_kill`, `fleet_label`, `fleet_spawn`, `self_info`, `hc_rpc`.

## Codex: DONE

Real config: `C:\Users\koosh\.codex\config.toml` (TOML, `[mcp_servers.<name>]` tables).
Confirmed by the tables already present (`workos`, `cloudflare`, `octocode`,
`chrome-devtools`, `node_repl`, ...).

Backup: `C:\Users\koosh\.codex\config.toml.bak-hxmcp-20261121T202147Z` (31757 bytes).

Registered with the harness's own writer, so the format is its own:

```
codex mcp add hx-mcp -- bun "E:\koosh\CodeProjects\harness-plumbing\src\mcp\server.ts"
Added global MCP server 'hx-mcp'.
```

Inserted block (verbatim, between `[mcp_servers.cua_repl]` and `[windows]`):

```toml
[mcp_servers.hx-mcp]
command = "bun"
args = ['E:\koosh\CodeProjects\harness-plumbing\src\mcp\server.ts']
```

Verification:

```
> codex mcp list
hx-mcp   bun   E:\koosh\CodeProjects\harness-plumbing\src\mcp\server.ts   -   -   enabled   Unsupported

> codex mcp get hx-mcp
hx-mcp
  enabled: true
  transport: stdio
  command: bun
  args: E:\koosh\CodeProjects\harness-plumbing\src\mcp\server.ts
  remove: codex mcp remove hx-mcp
```

Rollback: `codex mcp remove hx-mcp`, or restore the backup above.

Note: `codex mcp list` reports config state, not a live connection, so the *server*
side is proven by the stdio handshake above, which used the exact registered command.

## OpenCode: DONE

Two config files exist on this host, and only one is live. This matters:

```
> opencode debug paths
config     C:\Users\koosh\AppData\Roaming\opencode
```

- **Active**: `C:\Users\koosh\AppData\Roaming\opencode\opencode.jsonc` (the resolved
  config came back nearly empty before the edit, matching this 3-line stub file).
- **Inert for this install**: `C:\Users\koosh\.config\opencode\opencode.jsonc`
  (53 lines of `permission` rules). `opencode debug config` did not contain any of
  those rules, so this path is not read by opencode 1.18.25 here. It is still where
  `install\install.ps1` puts skills, so it was left in place.

Schema: `https://opencode.ai/config.json`, `$defs/Mcp.LocalConfigEncoded`, required
`type` + `command`, `command` is an **array** of strings.

Backups:

- `C:\Users\koosh\AppData\Roaming\opencode\opencode.jsonc.bak-hxmcp-20261121T202728Z`
- `C:\Users\koosh\.config\opencode\opencode.jsonc.bak-hxmcp-20261121T202350Z`

Inserted into the active file:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "hx-mcp": {
      "type": "local",
      "command": ["bun", "E:\\koosh\\CodeProjects\\harness-plumbing\\src\\mcp\\server.ts"],
      "enabled": true
    }
  }
}
```

Verification (this is a live connection, not just parsed config):

```
> opencode mcp list
┌  MCP Servers
│
●  ✓ hx-mcp connected
│      bun E:\koosh\CodeProjects\harness-plumbing\src\mcp\server.ts
│
└  1 server(s)
```

The same block was also added to the inert `~/.config/opencode/opencode.jsonc`
(backed up above), so an opencode build that reads that path also finds it. It is
schema-valid and has no effect on this install.

Rollback: restore either `.bak-hxmcp-*` file, or delete the `"mcp"` key.

## Not attempted

No other harness MCP configs were edited. `~/.jcode/config.toml` already carries
harness-plumbing hooks but no `hx-mcp` server entry; adding one is out of scope for
this task.
