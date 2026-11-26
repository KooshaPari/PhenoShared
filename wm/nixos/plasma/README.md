# Krohnkite on Plasma (NixOS)

Tiling window manager for KDE Plasma on `nixos`.

## Install

**Krohnkite 0.9.9.2** from `anametologin` was installed at user level:

```
~/.local/share/kwin/scripts/krohnkite
```

It was enabled with:

```sh
kwriteconfig6 --file kwinrc --group Plugins --key krohnkiteEnabled true
```

## Config

The live config is [`kwinrc`](kwinrc). Copy it to:

```
~/.config/kwinrc
```

Current state from the live file:

- `krohnkiteEnabled=true`
- `desktopchangeosdEnabled=false` (OSD disabled)
- `slideEnabled=false` (slide animation disabled)
- `blurEnabled=false`
- Nine desktops (`Rows=9`) with 4 px tiling padding

## Why user-level

`/etc/nixos` requires sudo, so this setup was applied per-user instead of modifying the system configuration. A future system-level NixOS module would need root access to declare Krohnkite declaratively.

## Keybinds

Krohnkite shares Plasma's shortcuts. Common tiling actions (focus/move left/right/up/down, toggle floating, resize) follow Krohnkite defaults on the Meta/Windows modifier. The config records the desktop/tile layout but keybindings live in Plasma's shortcut settings (`kglobalaccel`), not `kwinrc`.
