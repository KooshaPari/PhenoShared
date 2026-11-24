# Live host snapshots

These are **observed** copies of each machine's real herdr configuration and plugin set on
**2026-11-24**, committed so the fleet state is preserved in GitHub rather than only on the
machines. Mac, NixOS and the desk are work surface, not storage of record.

This is different from `../share/config.toml`, which is the **desired** state that
`install.sh` deploys. `hosts/` records what each host actually had.

## Contents

| Host | Directory | Config path on host | herdr client | herdr server | hc |
| --- | --- | --- | --- | --- | --- |
| desk (`KOOSHAPARI-DESK`, native Windows) | `desk/` | `C:\Users\koosh\AppData\Roaming\herdr\config.toml` | 0.9.5 | **0.9.3 (stale)** | 0.1.22 |
| nixos (`100.112.143.99`, user `kooshapari`) | `nixos/` | `/home/kooshapari/.config/herdr/config.toml` | 0.9.5 | 0.9.5 | 0.1.22 |
| mac (`kooshas-laptop`, `MacBookPro.lan1`, user `kooshapari`) | `mac/` | `/Users/kooshapari/.config/herdr/config.toml` | 0.9.5 | 0.9.5 | 0.1.22 |

Each directory holds:

- `config.toml` — byte-exact copy of the live file
- `plugins.txt` — the host's installed plugin set, with source and resolved commit where herdr
  reported one

## Known caveat: desk server is stale

The desk runs herdr **server 0.9.3** while the TUI **client is 0.9.5**. The other two hosts run
0.9.5 on both sides. A `herdr plugin list` on the desk hangs because the CLI waits on the local
server, so `desk/plugins.txt` was derived from `%APPDATA%\herdr\plugins.json` (the authoritative
registry the CLI reads) rather than from the CLI. Until the desk server is restarted on 0.9.5,
treat desk plugin state as read from the registry, not from the CLI.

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
`%APPDATA%\herdr\plugins.json`, because the CLI hangs against the stale server.
