# Herdr plugin system design

Status: implementable on Herdr app 0.1.21 and Herdr Core 0.1.23 without patches to `jcode`, `kcode`, `herdr-app`, or `hc`.

## Goal

Herdr should gain plugins the way an operator actually configures tools:

1. A config file declares plugins.
2. Editing that config or a plugin source hot-reloads into the running window.
3. Plugins can add protocol verbs and messages.
4. `revive` is the first plugin, not a compiled-in feature.
5. Machine state for spaces, tabs and panes can sync, including split tree, orientation and labels.
6. Conflict resolution is "latest event in queue order wins", independent of per-event timestamps or `seq`.
7. jcode/kcode touch this only through config, CLI or MCP. No compiled changes.

## Upstream check

Rechecked against upstream `herdrdev/herdr-app` `master`, the local fork `KooshaPari/herdr-app`, and installed `herdr-app 0.1.21`/`hc 0.1.23` on 2026-12-11. The first check on 2026-12-09 found the same boundaries.

What exists upstream:

- Herdr app mods are trusted JavaScript under `mods/<name>/`, with `main.js`, `link.js`, `mod.json`, palette entries and `<mod>.<command>` dispatch through `nextCommand()`.
- Herdr app reloads a mod when its files change, cancels its timers/tasks, keeps the last good version on a broken save, and exposes `shared()`, `setShared()`, `readTextFile()`, `writeTextFile()` and `watchFolder()`.
- The gpui-shell vendored in `herdr-app` has a native `PluginManager` for manifest-discovered, permission-scoped shell plugins. It is not exposed to Herdr mods: `herdr.d.ts` has no plugin API, and `herdr-app commands` has no config-declared plugin list or protocol verb dispatcher.
- Spaces, tabs and panes are already published to mods through `spaces()`, `panes()`, `focused()` and `layout()`. Each machine's Herdr Core `herdr-app` document is authoritative, and simultaneous edits use newest accepted document wins. Built-in `pane.rename`, `tab.rename` and `space.rename` labels propagate through that document.
- `herdr-app commands` exposes built-ins including `terminal.keep`, `terminal.park`, `pane.split`, `pane.rename`, `layout.set`, and `hc` exposes `run --keep` for lost terminals. `hc keep <t>` recovers lost terminals in place.
- The operator's separate `KooshaPari/herdr-revive-hc` implements a full external revive tool with save, preview, restore, recovery and migration. Its mod is a UI over `herdr-revive --host core status` and commands, with no event/verb namespace that Herdr mods can call.

What is missing upstream:

- No config-declared plugin list that a Herdr mod can load and hot-reload from an app config file.
- No mod-facing plugin-owned protocol verb namespace or message envelope.
- No script API for a queue-ordered authoritative conflict resolver over split/label/metadata events.
- No built-in `revive` command or extension exposed to mods.

Therefore this repo implements the missing layer as a Herdr mod, not as a compiled fork. It does not duplicate the native layout tree API or the external revive tool: it snapshots what upstream already publishes, and its `revive` plugin wraps the supported `hc` keep/run surface instead of trying to reimplement agent session capture.

## Deployment

Copy `herdr-plugins/` into the Herdr app mod directory:

```cmd
xcopy /E /I /Y herdr-plugins "%APPDATA%\herdr-app\mods\herdr-plugins"
```

Copy `plugins.json` into the app home:

```cmd
copy herdr-plugins\plugins.json "%APPDATA%\herdr-app\herdr-plugins\plugins.json"
```

The mod declares `"place": "none"`, so it does not move panes. Show or focus it only to see status:

```cmd
herdr-app do tab.new --name plugins --mod herdr-plugins
```

Edit either `plugins.json` under the app home or a plugin source under `mods/herdr-plugins/plugins/`. The mod's `watchFolder` loops watch both directories and reload config and source contents into a fresh generation without restarting Herdr.

## Config schema

```json
{
  "plugins": [
    {
      "id": "revive",
      "enabled": true,
      "source": "plugins/revive.js",
      "config": {}
    }
  ]
}
```

- `id`: stable unique identity.
- `enabled`: `false` disables without deleting the declaration.
- `source`: module path relative to the plugin mod.
- `config`: plugin-specific JSON.

A bad config keeps the previous generation active and publishes an error in `herdr.plugins.status.v1`. A bad plugin source is reported and skipped; other plugins still load.

## Plugin API

A plugin module exports:

```js
export async function activate(host, config) {}
export async function message(payload, host) {} // optional
```

`host` provides:

- `host.herdr`: the Herdr API surface (`shared`, `setShared`, `hc`, etc.).
- `host.registerVerb(verb, handler)`: adds a verb. The reserved `plugin.message` verb dispatches to `message()`.
- `host.generation`: current config/source generation.

A verb handler receives `{ verb, seq, payload, source }` and `host`. Envelopes come from CLI/palette commands or shared request state, so this is a protocol extension without changing binaries.

Built-in verbs:

- `plugin.message`: generic message delivery.
- `revive.queue`: records a lost terminal to the durable queue.
- `revive.replay`: recreates queued terminals with `hc run --bg --keep`.
- `revive.status`: reports queue contents.
- `state.snapshot`: snapshots spaces, panes, focus and layout tree.
- `state.event`: appends a state event to the queue.
- `state.reconcile`: resolves state by queue order.
- `state.status`: reports state and event queue.

## Revive plugin

`revive` stores pending terminals in `herdr.plugins.revive.queue.v1`. Queueing is idempotent by terminal id. Replay calls `hc run --bg --keep --name <terminal> ...` and marks each item `revived` or `failed`. The queue survives reload because it lives in Herdr shared state, not module memory.

This replaces the intended compiled revive path with a plugin: no jcode/kcode changes, no Herdr fork.

## State sync plugin

The plugin records:

- spaces from `spaces()`
- panes from `panes()`
- focused pane/terminal from `focused()`
- layout tree from `layout()`, which carries split structure and orientation
- explicit events with `kind`, `machine`, `data`, `seq` and arrival index

Upstream already propagates built-in labels. This plugin adds an explicit event layer for split/label/metadata changes and a deterministic reconciler.

### Conflict rule

For each logical key, events are applied in arrival order. The last event for a key wins. `seq` is only a tie-breaker within the same arrival index; it never overrides queue order. This satisfies "latest event in queue order wins" directly and avoids clock skew between machines.

## jcode/kcode integration

Compiled jcode/kcode remain unchanged. Consumers use:

- Config: edit `plugins.json`.
- CLI: `herdr-app do herdr-plugins.<command>`, keys bound to `<mod>.<command>`, or `hc` calls from plugin code.
- MCP: an MCP client can edit config files or invoke the CLI; no in-process API is required.

## Tests

`node --test herdr-plugins/tests/plugins.test.js` covers config load, disabled/bad config handling, verb registration, revive queue/replay, queue-order reconciliation, reload generation changes, and shipped config/source consistency.

## Limits / follow-ups

- Dynamic import is mapped to the two shipped plugin source files. Third-party plugin modules need a loader mapping or a general module fetch adapter.
- Shared state is per Herdr connection. Cross-machine durable sync needs an hc document or file-backed event log if the built-in core document does not cover custom keys.
- Applying a remote split tree back into the live app needs a safe `layout.set` translator. This implementation snapshots and reconciles authoritative metadata; it does not blindly rewrite the person's live layout.
