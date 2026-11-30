# Desk C: drive inventory, 2026-11-30

Measured on `KOOSHAPARI-DESK` (Windows) while auditing `C:\tmp` before cleanup.
Units are **GiB** (binary) throughout; the volume's own reporting is in decimal GB, which is
why both figures appear below.

## Volume state

| Quantity | Value |
|---|---|
| Capacity | 1997.9 GB decimal |
| Used | 1535.26 GB decimal = 1429.82 GiB |
| Free | 462,678,114,304 bytes = 462.7 GB decimal |
| Policy threshold | 500,000,000,000 bytes |
| Shortfall to threshold | 37,321,885,696 bytes = 34.76 GiB |

E: (`Data`, 4 TB) had 3151.7 GB free at the same moment.

## Measured consumers (GiB)

| GiB | Path |
|---|---|
| 698.76 | `C:\Users\koosh` (whole tree: 9,580,320 files, 1,557,842 dirs, 1141 s) |
| 210.90 | `C:\Program Files (x86)` |
| 124.91 | `C:\Program Files` |
| 95.52 | `C:\pagefile.sys` |
| 68.49 | `C:\ProgramData` |
| 61.04 | `C:\Windows` |
| 22.11 | `C:\$Recycle.Bin` (144,023 files) |
| 12.66 | `C:\Unity` |
| 6.29 | `C:\tmp` |
| 2.91 | `C:\WSL` |
| 0.79 | `C:\adobeTemp` |
| 0.69 | `C:\Python314` |
| 0.56 | `C:\Users\Public` |
| 0.23 | `C:\Temp` |
| 0.09 | `C:\Program1` |
| 0.01 | `C:\Users\kooshapari` |

Largest named directories inside the home tree, measured separately: `Agents` **224.77**,
`AppData\LocalLow` **94.58**, `CodeProjects` **78.70**, `AppData\Roaming` **27.44**,
`Documents` **22.62**, `AppData\Local\Programs` **18.41**, `.rustup` **15.99**,
`AppData\Local\Microsoft` **10.86**, `kcode-win-target` **6.83**, `.cargo` **6.55**,
`Downloads` **6.44**.

## Reconciliation

- MEASURED_TOTAL = **1303.08 GiB**
- VOLUME_USED = **1429.82 GiB**
- UNACCOUNTED = **126.74 GiB**

The residual has not been attributed. `C:\Program Files\WindowsApps` and
`C:\System Volume Information` are ACL-denied to a non-elevated process, `vssadmin
list shadowstorage` refuses without elevation, and `Win32_ShadowCopy` returning `0` from an
unelevated session is a permission-shaped zero rather than evidence of absence.

## Largest individual files

| GiB | Path |
|---|---|
| 95.52 | `C:\pagefile.sys` |
| 7.07 | `...\LocalLow\Colossal Order\Cities Skylines II\.cache\Mods\pdx_mods\92859_4\UK Pack.cok` |
| 5.87 | `...\pdx_mods\101898_2\USA Southwest Pack.cok` |
| 4.65 | `C:\Users\koosh\CodeProjects\PhenoReg-ledger\.git\objects\pack\pack-9b22b875...pack` |
| 4.58 | `...\pdx_mods\94094_4\Japan Pack.cok` |
| 3.41 | `C:\Users\koosh\Tools\UnityInstallers\UnitySetup64-2022.3.71f1.exe` |
| 3.16 | `...\Local\Temp\78C9828A-...\swap.vhdx` |

## Reclamation options, none of which reboot the host

| Action | GiB |
|---|---|
| Empty `$Recycle.Bin` | 22.11 |
| Delete `C:\tmp` scratch | 6.29 |
| Clear `AppData\Local\Temp` | 3.45 |
| Clear `.cache` | 3.52 |
| **Subtotal** | **35.37** (clears the 34.76 shortfall, narrowly) |
| Relocate `.rustup` to E: | 15.99 |
| Relocate `.cargo` to E: | 6.55 |
| **Total with relocation** | **57.91** |

`pagefile.sys` at 95.52 GiB is the single largest reclaimable item but resizing requires a
reboot, so it was excluded.

`C:\Users\koosh\Agents` at 224.77 GiB is work material (worktrees, scratch, clone trees), not
disposable debris. Per the operator's storage policy it belongs on E: under
`E:\koosh\Agents`, not deleted.

## Method and its limits

Directory sizes were accumulated with a stack-based `.NET` walker that skips reparse points
and silently swallows per-directory exceptions, so every figure is a **lower bound** where ACLs
deny enumeration. One earlier pass capped at 1.5M files and reported `Agents` as 41.78 GiB; the
uncapped pass gives 224.77 GiB. Any figure marked `CAPPED` in the source TSVs is a floor, not a
total.

The measurement was taken while other agents were active on the host, so totals move between
runs; the reconciliation above is a single consistent snapshot at 13:01Z.
