# AGENTS.md — harness-ops

Operator working files for the harness orchestrator role.

## Rules for agents

1. This repo tracks operator state and comms tooling. Treat it as a ledger:
   commit as you go, never rewrite history, never force-push, never reset --hard.
2. `herdr-wiring.md` is the canonical orchestrator state file. It is reachable at
   BOTH `~/herdr-wiring.md` (symlink) and `<repo>/herdr-wiring.md` (real file).
   Edit either path; they are the same file. Do not delete the `~/` symlink.
3. `agent-comms/` is the real directory. `~/CodeProjects/agent-comms` is a symlink
   into this repo. The live daemon (`bin/poll-resend-to-paperclip.py`) reads and
   writes only under `~/.config/agent-comms/`, so moving/editing files here does
   not disturb it. Restart it via `bin/start-agentcom-inbox.sh` if needed.
4. Never commit secrets. `resend.env` and `*.key`/`*.pem` are gitignored; the
   Resend key lives in `~/.config/agent-comms/resend.env` (outside this repo).
   Cloudflare secrets are set via `wrangler secret put`, not in `wrangler.toml`.
5. Every commit carries ledger trailers: `tx-agent`, `tx-validated` (required),
   plus `tx-task`, `tx-scope`, `tx-intent` (recommended). Use `git-commit` or add
   them manually.

## Layout

```
harness-ops/
  README.md          this repo's purpose + symlink contract
  AGENTS.md          agent rules (this file)
  .gitignore
  herdr-wiring.md    orchestrator wiring state (canonical)
  agent-comms/
    bin/             poller, handshake, start script, round-trip test
    lib/             shared library scratch
    logs/            runtime logs (gitignored)
    state/           runtime state (gitignored)
    workers/
      agentcom-inbox/  Cloudflare Worker (worker.js, wrangler.toml, deploy.sh)
```
