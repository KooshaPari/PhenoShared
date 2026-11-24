# CS2 install plan: C: (operator override)

Operator correction, 2026-11-21: CS2 is in C:. Do not use `E:\SteamLibrary`.
C: is the install target. The 500 GB threshold is an explicit operator override
for CS2; do not propose moving it to E:.

## Exact C: state

Checked 2026-11-21 11:41 PT:

- `C:\Program Files (x86)\Steam\steamapps\appmanifest_730.acf`: absent
- `...\steamapps\common\Counter-Strike Global Offensive`: exists, 0 files
- `...\steamapps\downloading\730`: absent. Only 1067360, 228980, 949230 are staged.
- `...\game\bin\win64\cs2.exe`: absent
- `...\game\bin\win64\resourcecompiler.exe`: absent

If CS2 is already installed at a non-default C: path, use that path instead of
reinstalling. Otherwise Steam still needs the install click.

## Steps

1. Steam > Library > Counter-Strike 2 > **Install**. Accept the C: library
   (`C:\Program Files (x86)\Steam`). It is the only writable Steam library.
2. Watch for:
   - `...\steamapps\downloading\730\` appearing immediately.
   - `...\steamapps\appmanifest_730.acf` with `StateFlags = 4`.
   - `...\common\Counter-Strike Global Offensive\` populating.
3. After the base install: CS2 > Properties > **DLC** > enable
   **Counter-Strike 2 Workshop Tools**. It is an owner-only DLC of app 730 and
   has no separate appmanifest. Its binaries land inside the same install dir.
4. Verify:
   ```bat
   dir /b "C:\Program Files (x86)\Steam\steamapps\common\Counter-Strike Global Offensive\game\bin\win64"
   ```
   Expect `cs2.exe`, `resourcecompiler.exe`, `vpk.exe` and `csgocfg.exe`.

Protocol URL: `steam://install/730`, then pick C: in the dialog.

## Disk note

C: free is ~470.6 GB. CS2 is ~85 GB plus tools, so it will leave roughly 380 GB.
This is below the usual 500 GB threshold, but it is the operator's explicit
decision. Do not create or recommend `E:\SteamLibrary`.

`steamcmd.exe` is not installed. The GUI is the reliable path because the Tools
are an owner-only DLC; `app_update 730` is not guaranteed to pull them.

## Watcher and probe

Watch C: only:

- `...\steamapps\appmanifest_730.acf`
- `...\steamapps\downloading\730\`
- `...\common\Counter-Strike Global Offensive\game\bin\win64\resourcecompiler.exe`

When `resourcecompiler.exe` appears, run:

```bat
python tools\post_install_probe.py
```

It inventories `game\bin\win64`, records versions, runs `resourcecompiler.exe`
help variants, and attempts a bounded read-only `.vmdl` compile into
`out\vmdl_compile`. Do not modify game files.
