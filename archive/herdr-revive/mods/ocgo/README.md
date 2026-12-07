<!--
SPDX-FileCopyrightText: 2026 Phenotype
SPDX-License-Identifier: Apache-2.0
-->

# ocgo

A read-only console over the `ocgo` CLI. Three stacked sections — **Usage**,
**Burn** and **Capacity** — each fed by one command, each drawn with a window
bar per row.

The pane reads and draws. It never writes a file, never changes a setting,
never sends anything anywhere. The only program it runs is `ocgo`, and only
with `--json`.

## What it shows

| Section | What is in it |
|---|---|
| **Usage** | every key in the pool, and for each key a bar per window (5 hours, Weekly, Monthly): how much of the window is used, the CLI's own status for it (`ok`, `rate-limited`) and when it resets. A key the CLI could not read keeps its row and says why. |
| **Burn** | the projection: for each provider, a bar per window showing how full it is now and how full it is projected to get, the plans spent and projected, and the forward blackout — when the window next goes dark and for how long. |
| **Capacity** | the measured demand (sessions, requests, requests per hour per chat, chats per hour, peak concurrency) and, for each provider, how much of each window is still free and what that free share can still serve. |

The bars are windows, not money: a full bar is a full window. The capacity
headroom is a pool's free capacity as a percent of **one key's** window, so a
pool of six keys can read above 100 — the number is the truth, the bar is one
window wide.

## Which command feeds which section

| Section | Command | What it reads |
|---|---|---|
| Usage | `ocgo usage --json` | the current windows per key |
| Burn | `ocgo burn --json` | the projected drain and the forward blackout windows |
| Capacity | `ocgo capacity --json` | the measured demand and the remaining capacity |

Each command is run on its own, and each section carries its own reason: one
command failing never loses the other two.

## How it refreshes

- **On open**, all three commands run once.
- **Every 30 seconds**, the same three commands run again. The poll is
  `cx.timer.every`, the host's own interval, and it is cancelled when the
  copy of the mod closes.
- **On a click** — the *Refresh* button, or anywhere in the pane — the three
  commands run again immediately.

A read that fails does not blank the pane. While the first read is still
running, each section says so:

```
usage: reading…
```

A read that failed says why:

```
usage: unavailable — the command printed nothing
```

A command that ran and reported nothing shows `usage: nothing reported`
instead. The pane is never blank, and a section never claims a number it did
not read.

## How to open it

Install the mod into the app's mods folder (the app reads
`~/.config/herdr-app/mods/<name>/`):

```bash
cp -R mods/ocgo ~/.config/herdr-app/mods/ocgo
```

Then split a pane with it:

```json
{ "command": "pane.split", "args": { "direction": "right", "mod": "ocgo", "props": {} } }
```

`mod.json` asks for the right-hand place, 520 wide, titled **OCGO**.

## The fixtures

`fixtures/` holds the verbatim output of the three commands, captured on this
machine:

| File | Bytes | Captured from |
|---|---|---|
| `fixtures/usage.json` | 3.7 kB | `ocgo usage --json` |
| `fixtures/burn.json` | 869 kB | `ocgo burn --json` |
| `fixtures/capacity.json` | 828 kB | `ocgo capacity --json` |

They are large because the burn projection carries 720 hourly steps per
window and the capacity projection carries the same horizon. They are kept
whole, not trimmed, because the test drives the mod from exactly these bytes:
a change in the CLI's shape breaks a test rather than a screen.

The fixtures hold environment-variable **names** (`OC_GMAILDEF_API_KEY`), not
key material. A test asserts that.

## The gates

Run all three before calling a change done:

```bash
node mods/ocgo/test/ocgo.test.mjs      # 24 tests, no dependencies
npx tsc --noEmit -p mods/ocgo           # typecheck, needs gpui-kit.d.ts
herdr-app check mods/ocgo               # load, describe, materialize
```

`tsc` needs `gpui-kit.d.ts` next to the source. It is generated and
git-ignored, so run `herdr-app types mods/ocgo` once first. `tsconfig.json` is
committed; `jsconfig.json` is not, and is not used.

`herdr-app check` runs `init()` for real, so the three commands really run
during the check. It warns that it exec'd `sh` and that a reload stranded the
poll: both are true of every mod that polls, and the check still passes.

## The shape of the code

| File | What it holds |
|---|---|
| `main.js` | the view: the three sections, the bars, the poll, the click |
| `ocgo.js` | the model: what a payload means, and when a section is unavailable |
| `format.js` | the spelling: percentages, counts, durations, "unknown" |
| `mod.json` | where the pane goes and what it is called |

`ocgo.js` and `format.js` import nothing, so the node tests run the exact
source the mod runs.

## Testing traps this mod already paid for

- **A member access is not a host call.** `Object.keys(...)` matches a naive
  `keys\(` scan, so the read-only test looks for a bare `exec(`, `send(`,
  `fetch(` and friends, and then checks every program it execs is `sh` or
  `ocgo` itself.
- **A percent of a pool is not a percent of a window.** The capacity
  headroom is the pool's free capacity against *one* key's window, so it
  reads above 100 for a pool of six keys. Clamping it silently would have
  drawn a full bar for every pool and lost the number.
- **A span is not a run.** The burn simulation's dark steps come in more than
  one run; the forward blackout is the first *consecutive* run, and the total
  dark time in the horizon is counted separately.
- **The CLI's zero time is not a moment.** `0001-01-01T00:00:00Z` means
  "never", and it reads as `unknown`, never as "now".
