# herdr-fleet

Apply the desk's Herdr setup to the other machines (`mac`, `nixos`), and keep it in git so it is
reproducible rather than hand-tuned per host.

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

## Status at time of writing

Both `mac` and `nixos` were unreachable from the desk (`hc exec` returned
`unavailable: no answer within 20 s`, and plain `ssh mac`/`ssh nixos` timed out too), so nothing has
been applied remotely yet. The kit is committed and ready; running `rollout.sh` when they are awake is
the only remaining step.

## Notes

- `share/config.toml` uses `~/.herdr/worktrees` so each host keeps worktrees on its own filesystem.
- The app mods are only meaningful for a host that runs the GUI app; servers skip them.
- The jcode hook is display-only metadata. Lifecycle state needs an hc-aware jcode build, which is
  upstream work, not something this kit can fake.
