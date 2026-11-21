# RETIRED — superseded by `../ocgo`

The Python tools in this folder (`ocgo_usage.py`, `ocgo_burn.py`, `ocgo_pool.py`,
`luna_bridge.py`) are kept as history. The live implementation is the single Go binary in
`C:\Users\koosh\CodeProjects\ocgo`:

| Old | New |
|---|---|
| `ocgo_usage.py` | `ocgo usage` |
| `ocgo_burn.py` | `ocgo burn [--canonical]` |
| `ocgo_pool.py` + `luna_bridge.py` | `ocgo serve [--luna]` |

The Windows logon entry and the Mac launchd agent both start `ocgo serve` now, so nothing here
runs at boot. Pruning this directory is safe once the Go build is on both machines.
