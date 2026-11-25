<!--
SPDX-FileCopyrightText: 2026 Phenotype
SPDX-License-Identifier: Apache-2.0
-->

# appcenter

The app center: one pane that lists **every applet installed on this machine**
and opens one in a pane when it is clicked.

The registry is the **local filesystem**: the app's own mods directory. There is
no service, no HTTP API and no database anywhere in this mod. It reads the
directory with the host's own file API and opens applets with the host's own
command.

## What it shows

One row per entry in the registry, sorted by title and then by name:

| Column | What it is |
|---|---|
| **title** | the `title` from the entry's `mod.json`, or the entry's own name when it has none |
| **name** | the folder name, shown under the title when the title is not the name |
| **place** | what the entry's `mod.json` says its place is: `right`, `down`, `none`, or `no place` when it says nothing |

A row that cannot be read keeps its place in the list and says why:

```
unreadable — mod.json is not JSON: { "place": "right",}
```

A row with no `main.js` is a folder the app has no view for. It is listed, it
is not clickable, and it says so:

```
not a view — no main.js
```

The pane is never blank. While the registry is being read:

```
apps: reading…
```

When it cannot be read, one line says why and names every path that was tried:

```
apps: unavailable — no registry directory found; tried /Users/you/.config/herdr-app/mods (not a directory); /xdg/herdr-app/mods (not a directory)
```

When it was read and holds nothing:

```
apps: no applets found
```

## Where the registry is

The registry is the app's own mods directory, and the app knows where that is:
`appHome()` is the home it resolved — `$HERDR_APP_HOME` first, then
`$XDG_CONFIG_HOME/herdr-app`, then `~/.config/herdr-app` (`src/mods.rs`). The
mods directory is that home plus `/mods`, and that is the path the discovery
program is pointed at.

`home() + "/.config/herdr-app/mods"` is the fallback, for an environment where
the app has no home of its own to give (an empty or blank `appHome()`).

The discovery program then tries three candidates, in this order. The first one
that is a readable directory wins, and the rest are not tried:

1. the path it was given — the app's mods directory
2. `$XDG_CONFIG_HOME/herdr-app/mods`
3. `$HERDR_APP_HOME/mods`

The footer of the pane always shows the directory this mod actually read.

The listing is one small shell program (`DISCOVERY` in `appcenter.js`) run
through the host's process runner. It prints one tab-separated record per
line: the candidates it tried, the one it used, and each entry with what that
entry holds (`m` a `main.js`, `l` a `link.js`, `j` a `mod.json`). Each entry's
`mod.json` is then read with the host's file reader.

## How an applet is opened

Clicking a row asks the app to open that applet beside this pane:

```js
run("pane.split", { direction: "right", mod: "<name>" });
```

`pane.split` is the app's own command. Its arguments are `direction` (required,
`right` or `down`), `pane`, `argv`, `mod` and `props` (`src/commands.rs`), and
the app's type declarations say the same (`herdr.d.ts`). The applet is opened
in a pane of its own, and the list says which one:

```
opened ocgo
```

`run()` reports nothing back, so that line records the request, not the app's
answer. An applet the app refuses (one it does not know, or one whose view
fails to load) is reported by the app itself.

Only an entry with a `main.js` is clickable: it is the only thing the app can
open in a pane.

## How to open it

Install the mod into the app's mods folder (the app reads
`<app home>/mods/<name>/`, which is `~/.config/herdr-app/mods/<name>/` by
default):

```bash
cp -R mods/appcenter ~/.config/herdr-app/mods/appcenter
```

Then split a pane with it — this is the exact line to type in the app:

```
pane.split {direction: "right", mod: "appcenter", props: {}}
```

`mod.json` asks for the right-hand place, 420 wide, titled **Apps**.

## The fixtures

`fixtures/registry.json` holds the **real** registry state, captured on this
machine. It is not a sample: it is the verbatim output of the very program the
mod runs, plus the verbatim text of every `mod.json` the program found.

| Field | What it holds |
|---|---|
| `captured_at` | when it was captured |
| `captured_from` | the registry directory it was captured from |
| `command` | the exact program that captured it |
| `discovery` | that program's verbatim stdout |
| `mod_json` | every entry's `mod.json`, verbatim, or `null` when it has none |

The test asserts that `command` is the same program the mod runs, so a change
to the program fails a test until the fixture is captured again.

To capture it again, run the same program against the same registry and save
its output the same way.

## The gates

Run both before calling a change done:

```bash
node mods/appcenter/test/appcenter.test.mjs   # 22 tests, no dependencies
npx tsc --noEmit -p mods/appcenter              # typecheck, needs gpui-kit.d.ts
```

`tsc` needs `gpui-kit.d.ts` next to the source. It is generated and
git-ignored, so run `herdr-app types mods/appcenter` once first.
`tsconfig.json` is committed; `jsconfig.json` is not, and is not used.

## The shape of the code

| File | What it holds |
|---|---|
| `main.js` | the view: the list, the poll, the click, the open |
| `appcenter.js` | the model: what the listing means, what a `mod.json` means, and the discovery program |
| `format.js` | the spelling: the place, the unavailable line, the opened line |
| `mod.json` | where the pane goes and what it is called |

`appcenter.js` and `format.js` import nothing, so the node tests run the exact
source the mod runs.

## Testing traps this mod already paid for

- **A listing is not a registry.** A directory that could not be read is not an
  empty registry: it says why and names the paths it tried. An empty list is a
  different state, and it says so.
- **A missing title is not a missing row.** A `mod.json` with no `title` gives
  the row its own name; a `mod.json` that is not JSON at all gives the row the
  same name and the reason. The row is never dropped.
- **A folder is not an applet.** The app opens an applet with a `main.js`.
  A folder without one is listed, marked, and not clickable.
- **`localeCompare` is not in QuickJS.** The order is by lowercased title and
  then by lowercased name, compared by code unit, so it is the same order on
  every machine.
