# Live host snapshots

> **HISTORICAL (pre-retirement).** These are observed copies taken on **2026-11-24** and
> re-verified **2026-11-25**, i.e. *before* legacy Herdr was retired on 2026-11-26T07:26:46Z.
> Legacy Herdr is now uninstalled fleet-wide and must not be reinstalled. The `config.toml`
> files below belong to the retired `0.9.x` TUI and are kept only as a record of what each host
> had at that time. HC (`herdr-core` / `herdr-app`, `hc` 0.1.x) is the live runtime and does not
> use `~/.config/herdr`.
>
> Do not treat any row here as a current-state claim. See
> `desk/legacy-migration-input/RETIREMENT-REPORT-20261128.md` on branch
> `chore/legacy-preservation-20261126` for the current, measured fleet state.

These are **observed** copies of each machine's real herdr configuration and plugin set on
**2026-11-24**, re-verified **2026-11-25**, committed so the fleet state is preserved in GitHub
rather than only on the machines. Mac, NixOS and the desk are work surface, not storage of record.

This is different from `../share/config.toml`, which is the **desired** state that
`install.sh` deploys. `hosts/` records what each host actually had.

## Contents

| Host | Directory | Config path on host | herdr client | herdr server | hc |
| --- | --- | --- | --- | --- | --- |
| desk (`KOOSHAPARI-DESK`, native Windows) | `desk/` | `C:\Users\koosh\AppData\Roaming\herdr\config.toml` | 0.9.5 | **0.9.3 (stale, re-measured 2026-11-25)** | 0.1.22 |
| nixos (`100.112.143.99`, user `kooshapari`) | `nixos/` | `/home/kooshapari/.config/herdr/config.toml` | 0.9.5 | **not running (re-measured 2026-11-25)** | 0.1.22 |
| mac (`kooshas-laptop`, `MacBookPro.lan1`, user `kooshapari`) | `mac/` | `/Users/kooshapari/.config/herdr/config.toml` | 0.9.5 | 0.9.5 (re-measured 2026-11-25) | 0.1.22 |

Each directory holds:

- `config.toml` — byte-exact copy of the live file
- `plugins.txt` — the host's installed plugin set, with source and resolved commit where herdr
  reported one

## Known caveat: desk server is stale

> **VOID (post-retirement).** This caveat described a `0.9.3` server that no longer exists; the
> whole legacy TUI was removed on 2026-11-26. The intended fix recorded below (restart on 0.9.5)
> was **never applied and is now prohibited**, because restarting legacy Herdr is forbidden by
> operator directive. Kept verbatim as the record of what was measured on 2026-11-25.

Versions below are measured with `herdr status` (client version and running server version are
reported separately):

| Host | client | running server | `server_binary_stale` |
| --- | --- | --- | --- |
| desk | 0.9.5 | **0.9.3** | **yes** |
| nixos | 0.9.5 | not running (2026-11-25) | n/a |
| mac | 0.9.5 | 0.9.5 | no |

The staleness is not cosmetic: two desk plugins, `koosh.fanout` and `koosh.quota-guard`, require
Herdr 0.9.5 or newer and report `manifest unavailable` against the 0.9.3 server. Restarting the
server on 0.9.5 (`herdr server stop`, then let the 0.9.5 binary restart it) is the intended fix.

**As measured 2026-11-25T10:55Z (02:55 Pacific), that fix has not taken effect.** The desk was
reported as having had its herdr server restarted on 2026-11-25, but `herdr status` still reports
`version: 0.9.3` and `server_binary_stale: yes` while the client is `0.9.5`. Both local plugins
still report `manifest unavailable: plugin requires Herdr 0.9.5 or newer; current Herdr is 0.9.3`.
So `desk/plugins.txt` remains accurate as a record of the reduced state. Do not record the desk
server as 0.9.5 until `herdr status` says so.

`desk/plugins.txt` is verbatim `herdr plugin list` output. One earlier invocation of that command
hung for over 60 s while `herdr status` answered immediately; a retry returned without delay, so
the hang was transient rather than a permanent CLI/server incompatibility.

## Re-verification 2026-11-25

Captured on the desk at **2026-11-25T10:55Z** (02:55 Pacific) over the working ssh wrapper.
All three stored `config.toml` files were still byte-identical to the live files, so no config
was re-committed; only the version/state tables above changed.

| Host | `herdr --version` | `herdr status` server | `server_binary_stale` | `hc --version` | `config.toml` SHA-256 vs stored | plugins |
| --- | --- | --- | --- | --- | --- | --- |
| desk | 0.9.5 | 0.9.3 (running) | yes | 0.1.22 | match (`45dc74eb…`) | 11, unchanged |
| nixos | 0.9.5 | **not running** | n/a | 0.1.22 | match (`72d30f75…`) | 5, unchanged |
| mac | 0.9.5 | 0.9.5 (running) | no | 0.1.22 | match (`a7a09b8f…`) | 6, unchanged |

Commands used, verbatim:

```
herdr --version && herdr status && hc --version          # on the desk
certutil -hashfile %APPDATA%\herdr\config.toml SHA256   # on the desk
ssh ... <host> "herdr --version; hc --version; shasum -a 256 <config>; herdr status"
ssh ... <host> "herdr plugin list"
```

Two findings that contradict the assumption this pass started from:

1. **The desk server restart did not change the server version.** It is still 0.9.3 with
   `server_binary_stale: yes`, so the desk is not on 0.9.5 end-to-end. The two local plugins keep
   their `manifest unavailable` warnings.
2. **NixOS has no running herdr server** at this capture (`status: not running`). The stored
   `nixos/plugins.txt` is still valid: it is produced by the client, which reads the plugin
   registry independently of a running server. It does mean NixOS currently has no live server to
   host `hc machine` sessions.

## Integrity

SHA-256 of each stored `config.toml` at capture time, and of the corresponding live file, matched
exactly. These are the values:

| Host | SHA-256 of `config.toml` |
| --- | --- |
| desk | `45dc74eb656e04634dce849d7e904d066f24f9d20dad52b15427e5a6bbb739cc` |
| nixos | `72d30f75310bb86e23bc17a2c831403692a81e7bfae90655bbc5f005a02819da` |
| mac | `a7a09b8f9064dab2227658ca5b546f215a40b4b17f94829c63e37e4ece95d68c` |

No file here contains a credential. If a future capture does, redact the value, keep the SHA-256
of the true file, and note the redaction in the host's `plugins.txt` header so the stored copy is
still checkable for integrity.

## Reproducing a capture

On the desk, against a remote host:

```
ssh -o BatchMode=yes <host> "cat <config path>" > hosts/<host>/config.toml
ssh -o BatchMode=yes <host> "herdr plugin list" > hosts/<host>/plugins.txt
```

On the desk itself the config is read from `%APPDATA%\herdr\config.toml` and the plugin set from
`herdr plugin list`. If that command stalls, `%APPDATA%\herdr\plugins.json` is the authoritative
registry the CLI reads and can be used instead; note the substitution in the header if you do.
