# dotfiles-wm

Cross-device window manager configs. These are the live configs pulled from each machine, not templates.

| Host | WM | Keybinds | Status | Remaining manual step |
| --- | --- | --- | --- | --- |
| `KOOSHAPARI-DESK` (Windows) | Komorebi + whkd | `Alt+H/J/K/L` focus, `Alt+Shift+H/J/K/L` move, `Alt+1..9` workspace, `Alt+Shift+1..9` move to workspace, `Alt+Shift+Space` float | Configured and active; 9 workspaces, BSP/stack/grid/rows layouts | Ensure Komorebi and whkd launch at login (`komorebic enable-autostart` / Startup folder entry) |
| `kooshas-laptop` (macOS) | Rift 0.8.6 (+ Ghostty quick terminal) | `Alt+H/J/K/L` focus, `Alt+Shift+H/J/K/L` move, `Alt+0..3` workspace, `Alt+Shift+0..3` move to workspace, `Alt+Enter` terminal | Configured and active; 9 per-display workspaces, hot reload on | Grant Accessibility permission to Rift in System Settings > Privacy & Security > Accessibility |
| `nixos` (KDE Plasma) | Krohnkite 0.9.9.2 (user-level) | Plasma/Krohnkite defaults on Meta/Windows modifier (focus, move, resize, toggle float) | Configured and active; 9 desktops, OSD and slide disabled, 4 px padding | `/etc/nixos` needs sudo, so this was applied per-user. Persist it declaratively in the NixOS config with root when convenient. |

## Layout

```
wm/
  windows/komorebi/   komorebi.json, whkdrc
  macos/rift/         config.toml, README.md
  nixos/plasma/       kwinrc, README.md
```

See each platform README for install commands and details.
