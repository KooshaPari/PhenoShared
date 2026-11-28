# GlazeWM on Windows

GlazeWM 3.10.1 is the active tiling window manager on this Windows host. It was installed with `scoop install glazewm` from the extras bucket because the winget MSI returns exit code 1602 on this host.

The live config path is `%USERPROFILE%\.glzr\glazewm\config.yaml`. This directory's `config.yaml` is the repo copy of that file.

## Operational notes

- There is no `glazewm validate` subcommand. Config errors surface only in `%USERPROFILE%\.glzr\glazewm\errors.log`.
- Start with `glazewm start -c <path>`.
- Query state with `glazewm query workspaces`. `glazewm command query` is not valid; `query` is top-level.

## Keybindings

The config uses Alt-based bindings:

- `alt+h/j/k/l`: focus left/down/up/right
- `alt+shift+h/j/k/l`: move the focused window left/down/up/right
- `alt+1` through `alt+9`: focus workspace 1 through 9
- `alt+shift+space`: toggle floating, centered
- `alt+f`: toggle fullscreen
- `alt+v`: toggle tiling direction
- `alt+shift+q`: close the focused window
