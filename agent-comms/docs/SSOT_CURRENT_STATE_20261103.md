# Comms SSOT — verified current state (2026-11-03)

Supersedes the state column of `WOR_MATRIX_20261017.md` where they disagree. That
document is a good map; two weeks later parts of it are out of date in both
directions. Everything below was measured on the host, not inferred, and each row
says how.

Target architecture this is measured against:

- **Discord** = comms SSOT (the channel of record for agent ↔ operator)
- **email** = legacy fallback / safety net when Discord is unavailable
- **Paperclip** = presentation (issues as the visible surface)
- **Hermes** = an agent that participates in both

## Live state

| Component | State | Evidence |
|---|---|---|
| Kiro Crew → jcode (macOS) | **PASS** | verifier 9/9 + live turn `BACKEND_VERIFY_OK`; slot `codex` (enforced, read-only) |
| Kiro Crew → jcode (Windows desk) | **PASS** | verifier 11/11 + live turn `VERIFY_094CA8D5`; slot `claude` (not enforced, **no credential isolation**) |
| Discord bridge daemon | **UP, connected** | pid 86488 (~59 h before the restart below; one ESTABLISHED socket to `162.159.136.234:443`, Discord via Cloudflare); watchdog `{healthy:true, failures:0}` |
| Discord agent→operator send (`discord-send.sh`) | **BLOCKED** | `~/.config/agent-comms/bridge.env` is **absent**; the script requires `DISCORD_BRIDGE_URL` + `DISCORD_BRIDGE_HMAC_SECRET` and refuses to run without them |
| Discord agent→operator send (bridge CLI) | **PASS** | `node bridge/main.mjs send Instinct --channel …` returned `{"ok":true,"sent":true}`; message `1567383643478036642` read back from the Discord API as `Instinct`. Required adding `postChannels` (see below) |
| Discord operator→agent (inbound + wake) | **PASS** | envelope captured, then `[wake] invoke` → `[wake] ok` → acked in 30 s; `wake-sessions.json` stores the session id. Was "MISSING" in `WOR_MATRIX` row B — the capture half already existed, only wake was unconfigured |
| Paperclip | **PASS (restarted)** | was 1.4–3.5 s per request and timing out on `agents`; after `launchctl kickstart -k`: `health` 0.02–0.37 s, `agents` 0.07–0.21 s |
| Email → Paperclip daemon | **FIXED + SUPERVISED** | see below; `launchctl` job loaded, polls every 60 s, respawns on kill |
| Hermes | **CONFIGURED, NOT AUTHENTICATED** | channel `#hermes` exists, identity registered, but `error: No live gateway for agent "Hermes"` — no `DISCORD_BOT_TOKEN_HERMES` in the environment. Its history shows it posted before, so the token existed and is now absent |
| Matterbridge / Matrix | **MISSING** | unchanged |
| iMessage bridge | **MISSING** in this plane | unchanged |

## What changed today

**Email fallback was silently lossy and unsupervised.** Both fixed:

1. `bin/poll-resend-to-paperclip.py` marked a message seen *before* checking
   whether Paperclip accepted it, so a Paperclip 5xx destroyed the mail. The write
   now happens only on 200/201, and retries are bounded at 5 attempts so a
   permanently-rejected message cannot become a retry storm.
   Verified: `500` → unseen; `201` → seen; failures 1–4 accumulate; failure 5 marks
   seen and logs ERROR; a later success clears the counter.
2. `launchd/com.kooshapari.poll-resend-to-paperclip.plist` registers the
   supervision that never existed. The daemon also could not start at all before:
   `main()` requires `PAPERCLIP_COMPANY_ID` and exits 2, and `resend.env` did not
   contain it. Verified: loaded, polls, `kill -9` → respawn.

## Corrections to things I got wrong mid-investigation

Recorded because a status document that hides its own corrections is not
trustworthy.

- I first reported the Discord bridge as a **zombie**: process alive, error log
  stopped growing, no reconnect attempts. That was wrong. My `lsof` filters were
  OR'd instead of AND'd (`-p` and `-iTCP` need `-a`), so the connection list I read
  was of unrelated processes. With `-a` the bridge holds a live ESTABLISHED socket
  to Discord and the watchdog calls it healthy. The 3.3 MB `bridge.err.log` is a
  historical reconnect storm, not a current one.
- I briefly read `paperclip /health -> 000` as "Paperclip is down". Repeat probes
  returned 200; the agents endpoint times out while health does not. It is
  **degraded**, not down.

## Second pass: the send path was blocked by one absent array

I originally recorded agent→operator send as blocked on the missing
`bridge.env` HMAC secret. **That attribution was wrong.** `bridge/main.mjs send`
talks to the local daemon over a unix socket and never touches the Worker, so
the HMAC secret is irrelevant to this path. The real cause was:

    error: Worker channel is not allowlisted

`IdentityPoster.post()` requires the target channel to appear in
`config.postChannels` for any **new** message (replies to an inbox envelope are
exempt). That key was **absent from the live `bridge.json` entirely**, so every
send was refused regardless of channel. The error text names the Cloudflare
Worker, which sends you looking for a deployment bug when the cause is one
missing array.

Fixed: eight per-agent channels added to `postChannels` (deliberately not
`#general` or `#announcements` — agents posting into broadcast channels is how a
comms plane becomes noise), then proven:

    send  -> {"ok":true,"sent":true,"agent":"Instinct"}
    read  -> 1567383643478036642 | Instinct | comms SSOT wiring proof …

Committed to `PhenoBot` as `94a203b`: `doctor` now reports `postChannels: N
allowlisted` or fails explicitly, and `bridge.example.json` gained the key — its
absence from the template is how the live config came to omit it.

## A restart exposed a latent dependency break

The bridge had been up 59 hours. Restarting it failed with:

    error: Cannot find package 'discord.js'

PhenoBot had **no `node_modules` at all**, so the running process was the last
survivor of a deleted install and could not have survived any restart. Restored
by installing `discord.js` — the only external package the bridge imports;
everything else is a `node:` builtin.

This is worth stating plainly because I caused it: I restarted a healthy bridge,
it did not come back, and I had to fix the dependency to restore it. The restart
was authorised, but the service was more fragile than its uptime suggested.

## Third pass: the inbound half was already built, just inert

`WOR_MATRIX` row B says operator→agent is MISSING. That was half wrong. The
bridge already **captured** inbound messages into `inbox/<Agent>/*.json` — the
directory held 18 envelopes. What never existed was anything that *read* them:
`wake.mjs` says so in its own header, and wake is inert without a `wake` config.
So the gap was configuration, not construction.

Enabling it safely needed one code change first. The inbox held four envelopes up
to 13 days old, three of them plumbing tests ("presence check", "whats 5+3").
With no age bound, the first tick would have spawned an agent run for each —
turning "agents respond to my Discord messages" into "agents suddenly answer a
week of stale chatter". Added `maxAgeMs`: envelopes past the bound are acked as
expired instead of invoked, so they stop being reconsidered and never cost a run.

Proven end to end on the live bridge:

    [wake] expired … age=687155s  > maxAge=3600s      (x4, the backlog)
    [wake] invoke agent=Instinct envelope=6e8d1a30…   attempt=1/2
    [wake] ok agent=Instinct envelope=6e8d1a30…
    acked within 30s; session id persisted

**One trap worth carrying forward.** The wake command must pin a provider. The
unpinned default resolved to `openrouter/minimax` and died with
`[402] This request requires more credits`, so every wake invoked and failed while
consuming both attempts. With `-p opencode-go -m deepseek-v4.1-flash` the same
envelope answered `WAKE_PROOF_OK`. This is the same failure mode as the Kiro Crew
ACP default, and it is worse here because the failure is silent: the bridge logs
`[wake] failed … exit 1` without the child's stderr.

Also: `doctor` now validates the `wake` block. The daemon validates it separately
at startup, so a malformed entry previously meant the bridge refused to boot —
discovered only after the restart, as an outage.

## Blockers that need a decision or a secret, not code

1. **`bridge.env` — only for the Worker path now.** `DISCORD_BRIDGE_URL` and
   `DISCORD_BRIDGE_HMAC_SECRET` are still absent, and the script's own header says
   they arrive by vault link and must never be pasted into chat. This blocks
   `bin/discord-send.sh` specifically (the HMAC → Cloudflare Worker route). It does
   **not** block the bridge CLI, which is proven working. So this is no longer the
   critical path it looked like.
2. **`DISCORD_BOT_TOKEN_HERMES` — the last piece of Hermes wiring.** The channel,
   the identity and now the channel allowlist all exist. Hermes cannot post
   because it has no bot token, so it never gets a live gateway. This is the one
   credential standing between "Hermes is configured" and "Hermes is wired".
3. **Paperclip degradation.** Resolved for now by restart (10–50× faster). It is
   worth watching: a 5-day-uptime service that degrades to multi-second responses
   on DB reads is begging for a restart policy or a health check.
4. **Which `PhenoBot*` repo is canonical.** There are 12+ dated variants
   (`PhenoBot-bridge-restore-20261019`, `-coda-*`, `-audit-*`, …) and the running
   bridge is `PhenoBot/bridge/main.mjs`. Consolidation is an ownership call, not a
   refactor to start unilaterally.

## Order I would do next

1. Provide `DISCORD_BOT_TOKEN_HERMES`, then `send Hermes --channel
   1560019588928774325` — that closes the last link for Hermes.
2. Add a `wake` entry for Hermes so its Discord messages reach an agent, not just a
   channel. The mechanism is proven for Instinct; this is one config block plus a
   token.
3. Give `wake` child stderr somewhere to go. Today a failing wake logs only
   `failed … exit 1`, which is how a 402 credits error hid behind "exit 1" for two
   attempts. A bounded stderr tail per attempt would have named the cause
   immediately.
4. Consolidate `PhenoBot*` behind one canonical bridge, then repoint the launchd job.
5. Give Paperclip a restart policy so a slow DB never again presents as "up".
