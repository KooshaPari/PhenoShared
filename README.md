# herdr-fleet

> ## ⚠️ DEPRECATED — THIS README DESCRIBES A RETIRED PRODUCT AND MUST NOT BE FOLLOWED
>
> **Legacy Herdr 0.9.5 was retired by operator directive on 2026-11-26T07:26:46.559Z**
> ("kill all legacy herdr or dupl hc" / "uninstall legacy herdr from all devices"). Its artifacts have
> been removed from all three hosts and the removal is preserved in this repository.
>
> **The instructions below describe installing legacy Herdr 0.9.5 on `mac` and `nixos`.**
> Do not follow them. Current Herdr work uses the **HC** product line
> (`herdr-core` / `herdr-app`, `hc` CLI, versioned `0.1.x`) only.
>
> ### Current state of the scripts in this directory
>
> | Script | Status |
> | --- | --- |
> | `install.sh` | **Guard in place.** Every legacy-TUI action is refused unless `ALLOW_LEGACY_HERDR=1` is set for a documented forensics purpose. The `hc` install path still works. The summary reports `legacy actions refused: N`. |
> | `rollout.sh` | **Not safe to run as-is.** It invokes `install.sh` (which will refuse legacy, so nothing is installed) and then runs `verify.sh`, whose legacy checks then report `bad herdr not on PATH`. It has no guard of its own. |
> | `verify.sh` | **Not meaningful post-retirement.** Its `herdr on PATH` and `herdr integration status` checks assert the presence of the retired TUI and will report failures on a correctly retired host. |
> | `share/config.toml`, `share/mods/*`, `share/layouts/*` | Legacy TUI configuration and HC-app mods. Historical record only. |
>
> The specific hazard the branch banner called out still applies to any override: the nixos path
> uses `nix profile install github:herdrdev/herdr/v0.9.5`, which is **exactly** the command that
> would re-create the store path the cleanup is trying to remove. Never run it, even with
> `ALLOW_LEGACY_HERDR=1`.
>
> Treat `rollout.sh` and `verify.sh` as **CONTRABAND, not as tools.** Whether to quarantine or
> delete them, and whether to retire or rewrite `verify.sh`, is an **open operator decision**
> (see `INDEX.md`).
>
> **Read [`INDEX.md`](INDEX.md)** for the current state of the fleet, the evidence report, the
> preserved residue, and the open decisions. The full retirement record is under
> `hosts/desk/legacy-migration-input/`, including `OPERATOR-DIRECTIVE-legacy-herdr-retired.md`
> and `RETIREMENT-REPORT-20261128.md`.
>
> ---
>
> Everything below this line is the **pre-retirement** document, unaltered. It is preserved as
> evidence of the previous state, not as instruction.

Apply the desk's Herdr setup to the other machines (`mac`, `nixos`), and keep it in git so it is
reproducible rather than hand-tuned per host.

> **Status of this section: historical (pre-retirement).** The table below describes what the
> script *used to* install. The legacy TUI rows are now refused by default; only the `hc` row
> still applies.

## What it installs

| Piece | macOS | NixOS/Linux |
|---|---|---|
| Herdr TUI | `brew install herdr`, else `herdr.dev/install.sh` | `nix profile install github:herdrdev/herdr/v0.9.5`, else `install.sh` |
| herdr-core `hc` | `releases.herdr.dev/core/install.sh` | same |
| TUI config | `share/config.toml` -> `~/.config/herdr/config.toml` (backup first) | same |
| Integrations | `herdr integration install <agent>` for each agent actually on PATH | same |
| jcode metadata hook | `share/herdr-jcode-meta.sh` -> `~/.jcode/hooks/` (display only) | same |
| Herdr app + mods | optional (`--with-app`): app installer, `mods/` and `layouts/scopes.json` | not applicable |
| Linger | n/a | `loginctl enable-linger` so `hc machine` sessions survive logout |

Idempotent and non-interactive: safe to re-run, backs up `config.toml` before replacing, skips anything
missing rather than failing.

## Usage

On the host itself:

```sh
./install.sh --dry-run          # see exactly what would run
./install.sh --tui-only         # servers, config, integrations
./install.sh --with-app         # macOS GUI + mods
```

From the desk, over the `hc` channel (no ssh keys needed):

```sh
./rollout.sh --attempts=8 --sleep=300 --hosts=mac,nixos
```

`rollout.sh` polls hosts that are asleep, streams a tar of this directory through `hc exec ... -i`,
runs `install.sh` there with a 900 s budget, and reports which hosts are still pending.

## Live host snapshots (`hosts/`)

`share/` holds the **desired** config that `install.sh` deploys. `hosts/` holds the **observed**
live state of each machine, captured on 2026-11-24 and committed so the fleet is preserved in git
rather than only on the machines:

- `hosts/desk/config.toml` + `hosts/desk/plugins.txt` (11 plugins; server 0.9.3 is stale vs client 0.9.5, re-measured 2026-11-25 and still stale)
- `hosts/nixos/config.toml` + `hosts/nixos/plugins.txt` (5 plugins; no herdr server running on 2026-11-25)
- `hosts/mac/config.toml` + `hosts/mac/plugins.txt` (6 plugins)

See `hosts/README.md` for per-host paths, versions, the desk server-staleness caveat, and the
SHA-256 of each stored config. All three hosts are on herdr 0.9.5 client and hc 0.1.22 as of that
capture, which supersedes the 0.1.21 figures below. The snapshots were re-verified on 2026-11-25:
all three `config.toml` files were still byte-identical, and the only measured changes were server
state (desk still 0.9.3 stale; nixos server not running).

## Status: both hosts applied and verified

| Host | Result | Evidence |
|---|---|---|
| `nixos` | `RESULT: ready` | herdr 0.9.5 (nix profile), hc 0.1.21, config parses, `hc server` responds, codex integration v10, jcode hook executable |
| `mac` | `RESULT: ready` | herdr 0.9.5 (Homebrew), hc 0.1.21, config parses, `hc server` responds, codex v10 / copilot v4 / opencode v13 / hermes v5 current, jcode hook executable, 30 app mods and `scopes.json` layout in place |

Both were rolled out over the working ssh wrapper (`C:\Users\koosh\Agents\bin\ssh.cmd`), because plain `ssh`
on this desk is the broken Windows OpenSSH 8.0p1 build. `hc exec --on mac uname -s` and
`hc exec --on nixos uname -s` now both answer, so the `hc machine` records were rebuilt to use that wrapper
as their transport.

### Two real bugs this rollout exposed

1. **A malformed PATH line broke every non-login ssh command on nixos.** `~/.bashrc` line 1 read
   `export PATH="\$HOME/.local/bin:\$PATH"` — escaped dollars, so `PATH` became a literal string. That made
   `uname`, `ls`, `ln` and `hc` all "not found" for `ssh host <cmd>`, while `bash -lc` still worked because a
   login shell re-derives PATH from `/etc/profile`. Fixed in place; `hc machine add` then succeeded.
2. **`~/.nix-profile/bin` is a read-only nix store path**, so hc cannot be symlinked there. The machine
   transport therefore relies on `~/.local/bin` being on PATH, which the repaired `.bashrc` now provides.

### Rollout behaviour

- `--with-app` skips the GUI installer when the app is already present, backs up an existing
  `scopes.json` before replacing it, and keeps a host's existing mod copies except `herdr-agent-usage`
  (which carries the local `python` resolution fix).
- `verify.sh` is the acceptance gate: rollout only marks a host done when it exits 0.

## Notes

- `share/config.toml` uses `~/.herdr/worktrees` so each host keeps worktrees on its own filesystem.
- The app mods are only meaningful for a host that runs the GUI app; servers skip them.
- The jcode hook is display-only metadata. Lifecycle state needs an hc-aware jcode build, which is
  upstream work, not something this kit can fake.
