# agent-comms

The agent communications plane: how agents talk to the operator and to each
other, and which surface is authoritative for what.

**Roles, as decided:**

| Surface | Role |
|---|---|
| **Discord** | comms SSOT — the channel of record |
| **email** | legacy fallback / safety net when Discord is unavailable |
| **Paperclip** | presentation — issues are the visible surface |
| **Hermes** | an agent that participates in both |

Current verified state, with evidence per row:
[`docs/SSOT_CURRENT_STATE_20261103.md`](docs/SSOT_CURRENT_STATE_20261103.md).

## Check it before you debug it

```bash
./scripts/smoke-comms.sh          # read-only, every path in one pass
./scripts/smoke-comms.sh --send   # also proves Discord send (posts then deletes)
```

Every outage in this plane has been found by hand at least once. This is the
check that replaces that: bridge daemon, `doctor`, envelope backlog, wake
outcomes, email daemon and poll freshness, Paperclip latency, and optionally the
send path.

## Layout

| Path | What it is |
|---|---|
| `bin/discord-send.sh` | signed send via the Cloudflare Worker (HMAC). Needs `~/.config/agent-comms/bridge.env` |
| `bin/poll-resend-to-paperclip.py` | inbound email → Paperclip issues. The **fallback** ingestion path |
| `bin/start-agentcom-inbox.sh` | supervisor for the above |
| `bin/round-trip-test.sh` | older round-trip probe |
| `launchd/` | plists for the inbox and the email daemon |
| `workers/` | Cloudflare Workers (`agentcom-discord` outbound, `agentcom-inbox` webhook) |
| `receiver/`, `lib/` | Worker-side and shared code |
| `docs/` | design notes and audits, including the stale-but-useful `WOR_MATRIX_20261017.md` |
| `scripts/smoke-comms.sh` | the smoke test above |

The live Discord bridge daemon is **not** in this repo: it is
`PhenoBot/bridge/` (`node bridge/main.mjs <verb>`). `PhenoBot` is a separate
repo; `agent-comms` is a symlink to `harness-ops/agent-comms`, so the canonical
git repo here is **harness-ops**.

## Invariants worth not re-learning

- **`postChannels` gates every new message.** `IdentityPoster.post()` refuses any
  channel not listed there, and the error it throws names the *Worker* — which
  sends you looking in the wrong component. `node bridge/main.mjs doctor`
  reports this explicitly.
- **Persona ≠ bot.** An agent's identity is the webhook name (`PhenoBridge-<agent>`),
  created by whichever bot is connected. An agent does **not** need its own bot
  token to post. Its own token is only needed to be matched by `botUserId`
  (mentions) or to receive DMs.
- **Wake is inert by default and must pin a provider.** No `wake` config means no
  spawning. An unpinned wake command resolves to a default provider and can die
  with a 402 while logging only `exit 1`, so always pass `-p` and `-m`.
- **`maxAgeMs` stops a cold backlog from replaying.** Without it, enabling wake
  spawns an agent for every stale envelope in the inbox.
- **A fallback that loses messages is not a fallback.** The email daemon marks an
  email seen only after Paperclip accepts it, with retries bounded at 5.

## Operations

```bash
# Discord bridge (separate repo)
cd ~/CodeProjects/Phenotype/repos/PhenoBot
node bridge/main.mjs status | doctor | send <agent> --channel <id> <text>

# Email fallback
launchctl list | grep poll-resend
tail -20 ~/.config/agent-comms/agentcom-inbox.log
```

Restarting the bridge requires its dependencies to be installed
(`node_modules` with `discord.js`). A bridge that has been up for days proves
nothing about its ability to restart — this has bitten before.
