# Komorebi on Windows

Canonical config location is `C:\Users\koosh\.config\komorebi`, selected by the
`KOMOREBI_CONFIG_HOME` user environment variable. `komorebic` 0.1.41 reads this
variable directly: `komorebic configuration` resolves to
`C:\Users\koosh\.config\komorebi\komorebi.json`, and `komorebic whkdrc` resolves
to `C:\Users\koosh\.config\whkdrc`. Keep only these copies on the machine; do
not leave duplicates in the profile root.

## Restore on a new machine

Prerequisites: git, PowerShell, and [scoop](https://scoop.sh/) with the
`extras` bucket. Install komorebi first (`scoop install komorebi`), then run:

```powershell
git clone https://github.com/KooshaPari/dotfiles-wm.git "$env:USERPROFILE\Agents\scratch\dotfiles-wm"
powershell -NoProfile -ExecutionPolicy Bypass -File "$env:USERPROFILE\Agents\scratch\dotfiles-wm\wm\windows\komorebi\install.ps1"
```

The installer is idempotent: it creates/set `KOMOREBI_CONFIG_HOME`, installs
`whkd` via scoop only if missing, copies `komorebi.json` and `whkdrc` from this
directory into the canonical location, enables autostart for komorebi and
whkd, starts komorebi only if it is not running, and finishes with
`komorebic check`.

If a stale elevated `whkd` process keeps the hotkeys from reloading, terminate
it from an elevated shell:

```powershell
taskkill /F /IM whkd.exe
Start-Process whkd -WindowStyle Hidden
```
