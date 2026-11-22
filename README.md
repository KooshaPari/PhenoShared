# hc-sidecars

Small programs that extend **herdr-core** (`hc`) through its own interfaces. This is the hc-era
extension path: `hc` has no plugin system — 32 OpenRPC methods, none named plugin/mod/hook — so a sidecar
either drives the CLI or speaks JSON-RPC over `hc connect`.

## What is here

| File | Purpose |
|---|---|
| `lib/hc-rpc.mjs` | one-shot JSON-RPC call: `node lib/hc-rpc.mjs doc.get '{"name":"quota"}'`. Needed because `doc.get`/`doc.set` are API-only, with no CLI verb. |
| `bin/quota-publish.mjs` | reads local usage counters (the same collector the Agent usage app mod uses) and publishes a summary into the hc document `quota`. |
| `bin/fanout.mjs` | N tasks -> N git worktrees -> N `hc run --bg` terminals, with `--on <machine>` for remote hosts. Replaces the TUI-era fanout plugin, which depended on `herdr worktree/pane/agent` verbs. |

## Why a document, not a plugin

`hc` exposes `doc.get` / `doc.set` (1 MiB per document, optimistic concurrency via `version`) and
`events.subscribe`. A sidecar that publishes state there is readable by any app mod or hc client, survives
the TUI/app split, and needs no vendor hook. Verified shape:

```
node lib/hc-rpc.mjs doc.get '{"name":"quota"}'      -> {"value":null,"version":0}
node lib/hc-rpc.mjs doc.set '{"name":"quota","value":"{\"probe\":1}","version":0}' -> {"version":1}
```

## Usage

```sh
node bin/quota-publish.mjs                 # publish once
node bin/quota-publish.mjs --watch --interval=300
node bin/quota-publish.mjs --print         # show the summary, publish nothing
```

Environment:

| Var | Default | Meaning |
|---|---|---|
| `HC_BIN` | `hc` | path to the runtime CLI |
| `HC_QUOTA_DOC` | `quota` | document name to publish into |
| `HC_QUOTA_COLLECTOR` | `%APPDATA%\herdr-app\mods\herdr-agent-usage\collect.py` | local counter reader |
| `HC_QUOTA_PYTHON` | first working of `python`, `C:\Python314\python.exe`, `python3` | interpreter |

## Verified output on this host

```
$ node bin/quota-publish.mjs
2026-11-22T13:03:40.916Z published doc "quota" v2 providers=claude,codex,antigravity windows=codex:Weekly=2%

$ node lib/hc-rpc.mjs doc.get '{"name":"quota"}'
{"value":"{\"generated_at\":…,\"providers\":{\"codex\":{\"plan\":\"pro\",\"auth_mode\":\"chatgpt\",
 \"windows\":[{\"name\":\"Weekly\",\"percent\":2,\"resets_in_minutes\":8571,\"window_minutes\":10080}]}}}","version":2}
```

`resets_in_minutes` is computed from the provider's `resets_at` epoch at publish time, so consumers do not
have to guess a timebase.

## fanout.mjs verified run

```
$ node bin/fanout.mjs --tasks tasks.json --repo <repo> --worktree-root E:\koosh\Agents\tmp\wt --dry-run
fanout: 2 task(s), repo <repo>, dry run
  worktree-add: git -C <repo> worktree add -b t-1-demo E:\koosh\Agents\tmp\wt\fanout-test\t-1-demo
  hc-run:       hc run --bg --name t-1-demo --cwd <worktree> --label fanout=T-1 codex

$ node bin/fanout.mjs --tasks tasks.json --repo <repo> --command "pwsh -NoProfile -Command ..."
fanout: T-1 started t5j
fanout: T-2 started t5k
fanout: 2 started, 0 failed; state C:\Users\koosh\.hc-fanout\run-….json
```

`hc get t5j` reported `labels={"fanout":"T-1",...}` and `exit=0`; `hc read` showed the expected output in
both worktrees. Test worktrees and branches were removed after verification.

Safety: refuses when the repo is dirty, requires an explicit `--tasks`, and `--command` lets the plumbing be
tested without spending a model call. Prompt delivery uses `hc send --if idle --wait`, so an agent is never
typed into before it is ready.

## Privacy

The collector reads local counters only: message/request counts, token totals, plan name, reset timestamps.
No credentials, no conversation text, no network calls. The sidecar writes only into the local hc document.
