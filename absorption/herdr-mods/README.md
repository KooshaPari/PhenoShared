# herdr-mods

Source of record for locally authored Herdr desktop-app mods.

Herdr mods are trusted JavaScript with command and network access, and the app
regenerates per-mod typings on startup. So this repo holds **source only**:
`mod.json`, `main.js`, `README.md`, and any bridge code. The generated
`gpui-kit.d.ts`, `herdr.d.ts` and `jsconfig.json` are ignored.

## Mods

| Mod | What it does | Status |
| --- | --- | --- |
| `jcode-applet` | Shows Jcode daemon health in a pane, via a loopback bridge | Works; verified by screenshot |
| `herdr-layout-editor` | Lists the live layout tree with reversible per-node hide/show | Works; resize deliberately omitted |
| `herdr-plugins` | Config-driven hot-reload plugin host; `revive` and queue-ordered state sync | New; `herdr-app check` and Node tests pass |

## Layout

The app reads mods from `%APPDATA%\herdr-app\mods\<name>\` on Windows
(`~/.config/herdr-app/mods/<name>/` elsewhere, or `$HERDR_APP_HOME`).

This repo is the source; the app directory is a deployment target. Edit here,
then copy into place:

```cmd
xcopy /E /I /Y jcode-applet "%APPDATA%\herdr-app\mods\jcode-applet"
xcopy /E /I /Y herdr-layout-editor "%APPDATA%\herdr-app\mods\herdr-layout-editor"
xcopy /E /I /Y herdr-plugins "%APPDATA%\herdr-app\mods\herdr-plugins"
```

Copy the plugin config once, then edit it in place to add, remove or reconfigure
plugins:

```cmd
mkdir "%APPDATA%\herdr-app\herdr-plugins"
copy herdr-plugins\plugins.json "%APPDATA%\herdr-app\herdr-plugins\plugins.json"
```

Neither existing mod sets a `place` field in `mod.json`, so neither can auto-mount and
surprise the window. The plugin host sets `place: "none"`. Mount explicitly:

```cmd
herdr-app do tab.new --mod jcode-applet --props "{\"port\":47821}"
herdr-app do tab.new --mod herdr-layout-editor
herdr-app do tab.new --mod herdr-plugins
```

See [docs/plugins-design.md](docs/plugins-design.md) for the config schema,
plugin API, protocol verbs, upstream gap check and integration contract.

## Verifying a change

```cmd
herdr-app check "%APPDATA%\herdr-app\mods\<name>"
herdr-app status
herdr-app shot out.png
```

`check` renders the view and exits non-zero on error. `shot` saves the app's own
frame, which is the only reliable way to confirm a mod actually looks right —
two rendering defects in this repo were found by looking at a screenshot after
the code read as correct.

## The bridge

`jcode-applet/bridge/jcode-applet-bridge.js` exists because the transports do not
match: Jcode's daemon is a path-based local socket (a named pipe on Windows) and
Herdr mods can only open TCP. The bridge is operator-started, holds no
credentials, and the mod never spawns it. Full contract and measurements are in
`jcode-applet/README.md`.

## Upstream asks filed

- herdrdev/herdr-app#1572 — capability-gated named-pipe connect for mods
- 1jehuang/jcode#2433 — loopback TCP listener alongside `--socket`

Either one landing removes the need for the bridge entirely.
