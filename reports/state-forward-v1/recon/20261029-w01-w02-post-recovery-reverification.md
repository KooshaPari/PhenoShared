# W01/W02 re-verification after the desk disk-corruption episode

Observed 2026-10-29T04:48Z. Read-only against the kit: nothing in the
qualification tree was created, modified, moved or deleted by this check.

## Why this receipt exists

On 2026-10-29T03:30Z the desk host refused WSL outright:

```
Wsl/Service/CreateInstance/WSL_E_DISK_CORRUPTED
The distribution failed to start because its virtual disk is corrupted.
```

The virtual disk sits on `D:`, and `D:` measured **0 GB free of 931 GB used**,
while `C:` had 25.5 GB and `E:` had 1134 GB. The volume-full to corruption link
is an inference, not a proven cause.

Everything this project needs lives inside that image: the kit, the runner venv,
the browser binary. So the honest question was not only "is the host back" but
"**did the image come back with the same bytes**". A corrupted-then-recovered
filesystem that reports success is exactly the case where a digest comparison
earns its keep.

## Current state of the host

```
$ ssh desk 'wsl -e bash -lc "df -h / | tail -1"'
/dev/sdc  1007G  600G  357G  63% /
```

WSL starts, the root filesystem has 357 GB free, and the kit is present.

## Byte comparison against the pre-corruption record

The pre-corruption values are the ones recorded in
`recon/20261028-w01-w02-inventory.md`, committed before the incident.

| Item | Recorded 2026-10-28 | Measured 2026-10-29 | Verdict |
|---|---|---|---|
| Browser sha256 | `481fea1516a1f2b76454664272f12cd9dd1f20117b21e1f1498e08bc7f872c00` | identical | **MATCH** |
| Browser size | 269,778,136 B | identical | **MATCH** |
| Browser version | 145.0.7632.6 | identical | **MATCH** |
| Kit file count | 1,115 files | 1,115 files | **MATCH** |
| Runner interpreter | (not recorded) | Python 3.14.3 | newly recorded |

So the kit and the browser binary are byte-identical after the incident. The
recovery preserved the evidence base. This is the strongest statement available
and it is deliberately narrow: it covers the browser binary and the kit file
count, not a digest of all 1,115 files.

## Browser version: the discrepancy is now pinned, not resolved

The installed browser is Chrome for Testing **145.0.7632.6**, and it now has an
independently measured digest (above). The qualification record still claims
**155.0.8059.39**, and every `sha256` field in `chrome-versions.json` is `null`.

What this does and does not settle:

- **Settled:** which binary is on disk, its bytes, and its version.
- **NOT settled:** why the qualification record claims a different version. That
  record is not from this installation, so it cannot be corrected from here by
  guessing. It must be either re-issued against the real binary or marked
  stale by whoever owns it.
- **NOT claimed:** that 155.0.8059.39 was never downloaded. Absence of evidence
  in this kit is not evidence of absence. It may have been fetched elsewhere and
  replaced, which the kit's missing VCS metadata makes unattributable.

## Dependency lock: 3 of 5 unconstrained, now recorded

`requirements-runner.txt` pins only the top level. The live venv contained
exactly five distributions, none floating:

```
greenlet==3.5.6
playwright==1.58.0
pyee==13.0.1
typing_extensions==4.16.0
websocket-client==1.8.0
```

Recorded as `dependency-lock-runner-20261029.txt`. This closes the *recorded*
gap, not the *structural* one: the file has no per-artifact hashes, so it fixes
the version graph but cannot detect a tampered wheel at the same version. The
next action to make it strict is written into the lock file itself.

## Licence evidence: still absent, confirmed again

| Component | Result |
|---|---|
| `chrome-linux64/` LICENSE or NOTICE | **0 files** (counted, not assumed) |
| `chrome-linux64/ABOUT` | present — a copyright line plus "see chrome://credits" |
| `chrome-linux64/WidevineCdm/LICENSE` | present, but covers the Widevine CDM only |
| agent-browser LICENSE | **0 files** under its tree |

Chrome for Testing is redistributed here without its licence file. That is a
real redistribution gap and it is unchanged by this check.

## What this does NOT establish

- No immutable input manifest for all 1,115 kit files. Only the browser binary
  and the file count were compared. `O01`'s positive oracle stays unmet.
- No resolution of the 155.0.8059.39 claim.
- No hashes in the dependency lock.
- No browser-use or skyvern venv exists, so neither adapter environment is
  covered.
- Nothing about runtime behaviour: this is a static re-verification only, and no
  task was run. `W01` and `W02` remain **UNKNOWN** as complete goals.
