# harness-ops

Operator working files for the harness orchestrator role. This repo exists so
that changes to the orchestrator's live state and tooling are tracked, diffable,
and reversible via the immutable transaction ledger.

## Contents

| Path | What it is | Canonical access path |
|---|---|---|
| `herdr-wiring.md` | Assistant-org wiring state (canonical) | `~/herdr-wiring.md` (symlink) |
| `agent-comms/` | Agent-to-agent comms tooling (pollers, Resend->Paperclip bridge, Cloudflare Worker) | `~/CodeProjects/agent-comms/` (symlink) |

## Symlink contract

The real files live in this repo. The historical paths are **symlinks** back into
the repo, so every existing consumer keeps working unchanged:

```
~/herdr-wiring.md            -> <repo>/herdr-wiring.md
~/CodeProjects/agent-comms   -> <repo>/agent-comms
```

Implication: edits made through either path land in the tracked file. If a tool
replaces a symlink with a real file (e.g. an editor that writes via temp+rename),
`git status` in this repo will show it and the symlink must be restored:

```
ln -sfn <repo>/herdr-wiring.md ~/herdr-wiring.md
ln -sfn <repo>/agent-comms     ~/CodeProjects/agent-comms
```

## Runtime state (NOT tracked)

The live agent-comms daemon reads and writes only under `~/.config/agent-comms/`:

- `~/.config/agent-comms/resend.env`            (secret, never committed)
- `~/.config/agent-comms/agentcom-inbox-state.json`
- `~/.config/agent-comms/agentcom-inbox.log`
- `~/.config/agent-comms/agentcom-inbox.pid`

Within this repo, `logs/` and `state/` are runtime scratch and are gitignored.
`workers/agentcom-inbox/.wrangler/` is a local build cache and is gitignored.

## Reversible

History is append-only. Nothing here is force-pushed or reset. Every commit
carries transaction-ledger trailers (`tx-agent`, `tx-validated`, ...). To move a
path back out of the repo, `mv` the real directory to its original location and
delete the symlink.
