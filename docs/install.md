# Installing harness-plumbing

Three install paths, all reversible, all dry-runnable:

| host | installer |
|---|---|
| Windows (PowerShell 5.1 or 7) | `install/install.ps1` |
| macOS, NixOS, generic POSIX | `install/install.sh` |
| NixOS + home-manager | `install/home-manager.nix` |

What gets installed:

- `hx` shim -> `<repo>/src/cli/index.ts`
- `hx-mcp` shim -> `<repo>/src/mcp/server.ts` (resolved from `package.json`
  `bin`, with fallbacks)
- six skills: `fleet-ops`, `worktree-hygiene`, `session-handoff`,
  `cost-discipline`, `placement-policy`, `guardrails`
- a directory on `PATH` (only if it is not already there)

What is **never** touched:

- `~/.jcode/config.toml` or any `mcp.json` (MCP registration is file-only and
  owned by another component)
- `hooks/` configuration or hook code
- any existing skill that was not created by this installer
- the hc core, its sockets, or `HC_*` environment variables

Prerequisites: `bun >= 1.1.0` on `PATH` (or in `~/.bun/bin`), `git`, and for
`hx` to be useful, a running hc 0.1.21 core reachable through
`HC_TERMINAL_SOCKET` or the standard discovery paths (see `docs/hc-contract.md`).

Component map (what touches disk, and who owns it):

| component | installer does | runtime disk footprint |
|---|---|---|
| `hx` CLI | writes one shim + PATH entry | reads hc socket; writes nothing |
| `hx-mcp` server | writes one shim | reads hc socket; MCP client owns its stdio |
| six skills | copies `skills/<name>/` + marker | read by the harness at session start |
| harness hooks | **not installed here** | `~/.jcode/state/agent-ledger.jsonl`, `~/.jcode/state/current/<session>.json` |
| MCP registration | **not here** | `~/.jcode/mcp.json` or `.jcode/mcp.json`, owned by the MCP component |
| hc core | untouched | its own pipe/socket and session state |

## Windows

Run from the repository root. Dry-run first; it changes nothing.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File install\install.ps1 -DryRun
powershell -NoProfile -ExecutionPolicy Bypass -File install\install.ps1
```

The script targets Windows PowerShell 5.1 and uses no PowerShell 7-only
features (no `??`, no ternary operator, no `-Encoding utf8NoBOM`, no parallel
for-each). The `#requires -Version 5.1` line also allows 7.

Options:

| flag | effect |
|---|---|
| `-DryRun` | print every planned action; no writes, no PATH change |
| `-Uninstall` | remove shims, the USER PATH entry and installer-marked skill dirs |
| `-Force` | overwrite a skill dir that this installer did not create |
| `-RepoRoot <path>` | install from a checkout other than the script's parent |

Writes:

| path | contents |
|---|---|
| `%LOCALAPPDATA%\harness-plumbing\hx.cmd` | batch shim, absolute bun + entry path |
| `%LOCALAPPDATA%\harness-plumbing\hx-mcp.cmd` | batch shim for the MCP server |
| USER `Path` | `%LOCALAPPDATA%\harness-plumbing`, appended only if absent |
| `%USERPROFILE%\.jcode\skills\<skill>\` | copied when `.jcode` exists |
| `%USERPROFILE%\.codex\skills\<skill>\` | copied when `.codex` exists |
| `%USERPROFILE%\.config\opencode\skills\<skill>` or `%APPDATA%\opencode\skills\<skill>` | copied when opencode is detected |

Each installed skill dir contains a `.harness-plumbing` marker; uninstall only
removes dirs that carry it. Re-running the installer is safe: identical shims
and skills are reported as skipped.

Verify (open a **new** terminal after install):

```powershell
Get-Command hx
hx doctor
hx fleet ls
Get-ChildItem "$env:USERPROFILE\.jcode\skills" -Directory | Select-Object Name
```

`hx doctor` exits 0 even when hc is unreachable. It is working if you see the
`harness`, `transport`, `server` and `session` checks; a `FAIL` on `server`
means hc is not running or not discoverable.

Rollback:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File install\install.ps1 -Uninstall -DryRun
powershell -NoProfile -ExecutionPolicy Bypass -File install\install.ps1 -Uninstall
```

The USER PATH entry is removed, the two shims are deleted, and only
marker-bearing skill dirs are deleted. If a shim or skill was edited by hand,
the script leaves it alone and says so.

## macOS and NixOS (POSIX)

```sh
sh install/install.sh --dry-run
sh install/install.sh
```

Options:

| flag | effect |
|---|---|
| `--dry-run` | print every planned action; no writes, no profile edit |
| `--uninstall` | remove shims, the profile PATH block and marked skill dirs |
| `--force` | overwrite a skill dir not created by this installer |
| `--no-profile` | do not edit a profile; print the `export PATH=...` line |
| `--profile <path>` | profile to edit (default `~/.profile`) |
| `--repo-root <path>` | install from another checkout |

Writes:

| path | contents |
|---|---|
| `${XDG_DATA_HOME:-$HOME/.local/share}/harness-plumbing/bin/hx` | POSIX shim, mode 755 |
| `${XDG_DATA_HOME:-$HOME/.local/share}/harness-plumbing/bin/hx-mcp` | POSIX shim |
| `~/.profile` (or `--profile`) | marked `# >>> harness-plumbing >>>` PATH block, only if the dir is absent from PATH |
| `~/.jcode/skills/<skill>/` | copied when `~/.jcode` exists |
| `~/.codex/skills/<skill>/` | copied when `~/.codex` exists |
| `~/.config/opencode/skills/<skill>/` | copied when that config dir exists |

The script is plain POSIX `sh` (no arrays, `[[ ]]`, `local`, `pipefail`, or
bash-only `$'...'`). macOS `sh` and NixOS `sh` both parse it.

On NixOS, bun is usually not on the default PATH. The installer never fetches
anything: put bun in the environment first (your existing profile, a dev shell,
or the home-manager module below), then run:

```sh
command -v bun
sh install/install.sh --dry-run
```

If `bun` is missing, the dry-run reports it and the real run stops before
changing anything.

Verify:

```sh
command -v hx
hx doctor
hx fleet ls
ls ~/.jcode/skills
```

Rollback:

```sh
sh install/install.sh --uninstall --dry-run
sh install/install.sh --uninstall
```

The PATH block is removed by matching its exact markers; surrounding profile
content is preserved. Back up `~/.profile` first if you keep unrelated manual
edits next to the block.

zsh and fish users: pass `--profile ~/.zshrc` (or `~/.zprofile`) explicitly, or
use `--no-profile` and add the printed line yourself. Fish syntax differs; add
`set -gx PATH <shim-dir> $PATH` manually.

## NixOS with home-manager

`install/home-manager.nix` is a home-manager module. It is **untested on a
NixOS host** in this repository; validate it before relying on it:

```sh
nix-instantiate --parse install/home-manager.nix
home-manager build
home-manager switch
```

Use:

```nix
{ config, ... }:
{
  imports = [ /path/to/harness-plumbing/install/home-manager.nix ];

  programs.harness-plumbing = {
    enable = true;
    packagePath = "${config.home.homeDirectory}/CodeProjects/harness-plumbing";
    skills.enable = true;
    skills.harnesses = [ "jcode" "codex" "opencode" ];
  };
}
```

Options:

| option | default | meaning |
|---|---|---|
| `enable` | `false` | install the shims and add the shim dir to `home.sessionPath` |
| `packagePath` | `${config.home.homeDirectory}/CodeProjects/harness-plumbing` | checkout the shims exec from |
| `skills.enable` | `false` | link the six skills |
| `skills.harnesses` | `[ "jcode" ]` | which skill roots to populate |

What it writes: `~/.local/share/harness-plumbing/bin/hx` and `hx-mcp` as
`home.file` symlinks to `pkgs.writeShellScript` store paths, plus one symlink
per skill at the selected harness root. `pkgs.bun` is added to `home.packages`.
Removing the module (or setting `enable = false`) and running
`home-manager switch` removes the generated symlinks; home-manager owns them,
so no manual delete is needed.

Rollback: set `programs.harness-plumbing.enable = false` (and
`skills.enable = false`), then `home-manager switch`. To remove the skills but
keep the shims, set only `skills.enable = false`.

Note: `packagePath` must be readable at activation time. A local checkout works
because `home.file` copies it into the store (`recursive = true`); update skills
by re-running `home-manager switch` after changing the checkout.

## Verify checklist (all platforms)

1. `hx --help` prints the usage banner (note: `hx --version` is currently
   parsed as help by the CLI; use `hx doctor --json` for machine checks).
2. `hx doctor` shows the harness, transport and server lines. `server` may be
   `unreachable` until hc is running.
3. `hx status` prints `no live terminals` or a table; both are healthy.
4. The six skill dirs exist under the intended harness root and each contains
   `SKILL.md` with `name`, `description`, `when-to-use`.
5. A new shell resolves `hx` from the shim dir (`Get-Command hx` /
   `command -v hx`), not from a different installation.

## Troubleshooting

| symptom | cause | fix |
|---|---|---|
| `hx` not found | PATH change not picked up | open a new shell; on Windows check `[Environment]::GetEnvironmentVariable('Path','User')` |
| `hx-mcp` fails immediately | MCP entry missing | confirm `<repo>/src/mcp/server.ts` exists; rerun the installer |
| `bun was not found` | bun missing from PATH | install bun >= 1.1.0, rerun; dry-run reports it without failing |
| `hx: hc unavailable` | no reachable hc core | start hc, or export `HC_TERMINAL_SOCKET`; `hx doctor` lists attempted transports |
| skill not visible in harness | wrong harness root | check `skills.harnesses` / detected dirs; restart the harness |
| installer wants to overwrite a skill | name collision with a foreign skill | inspect it; use `-Force` / `--force` only if you intend to replace it |

Nothing in this installer contacts the network, prints credentials, or edits an
MCP/config file.
