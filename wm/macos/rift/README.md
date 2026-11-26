# Rift (macOS)

Tiling window manager for macOS on `kooshas-laptop`.

## Install

```sh
brew install acsandmann/tap/rift
```

Version in use: **Rift 0.8.6**.

## Config

The live config is [`config.toml`](config.toml). Copy it to:

```
~/.config/rift/config.toml
```

Rift hot-reloads on config changes (`hot_reload = true`).

## Required manual step

Grant Accessibility permission to Rift:

**System Settings > Privacy & Security > Accessibility > +**

Add the Rift app/binary and enable it. Rift cannot manage windows without this grant. After granting, restart Rift if it does not pick up the permission immediately.

## Ghostty quick terminal

The following lines live in `~/.config/ghostty/config` and drive the Alt+Backtick quick terminal used alongside Rift:

```sh
quick-terminal-position = top
keybind = global:alt+grave=toggle_quick_terminal
```

## Keybinds

Modifiers: `Alt` (jump/focus), `Alt + Shift` (move windows and workspaces), `Meta` is Command on macOS.

| Keys | Action |
| --- | --- |
| `Alt + Z` | Toggle space activation |
| `Alt + H/J/K/L` | Focus left/down/up/right |
| `Alt + Shift + H/J/K/L` | Move node left/down/up/right |
| `Alt + 0..3` | Switch to workspace 0..3 |
| `Alt + Shift + 0..3` | Move window to workspace 0..3 |
| `Alt + Tab` | Switch to last workspace |
| `Alt + Shift + Arrow` | Join window in direction |
| `Alt + Comma` / `Alt + Slash` | Toggle stack / toggle orientation |
| `Alt + Ctrl + E` | Unjoin windows |
| `Alt + Shift + Space` | Toggle window floating |
| `Alt + F` / `Alt + Shift + F` | Toggle fullscreen / fullscreen within gaps |
| `Alt + Shift + +/-` | Resize grow/shrink |
| `Alt + Enter` | Open Terminal.app |
| `Alt + Ctrl + Q` | Save and exit |

Nine per-display workspaces are configured: 1-3 BSP, 4-6 scrolling, 7 floating, 8-9 master-stack.
