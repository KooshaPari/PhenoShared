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
| Discord bridge daemon | **UP, connected** | pid 40116, one ESTABLISHED socket to `162.159.136.234:443` (Discord via Cloudflare); watchdog `{healthy:true, failures:0}` |
| Discord agent→operator send (`discord-send.sh`) | **BLOCKED** | `~/.config/agent-comms/bridge.env` is **absent**; the script requires `DISCORD_BRIDGE_URL` + `DISCORD_BRIDGE_HMAC_SECRET` and refuses to run without them |
| Discord operator→agent (inbound) | **MISSING** | never built; `WOR_MATRIX` row B, still true |
| Paperclip | **DEGRADED** | pid 57476 listening on 3180; `/health` 200 but 1–3 s; DB-backed `/api/companies/{id}/agents` times out at 6 s |
| Email → Paperclip daemon | **FIXED + SUPERVISED** | see below; `launchctl` job loaded, polls every 60 s, respawns on kill |
| Hermes | **NOT WIRED** | exists as a Paperclip agent (`hermes_gateway`, idle) but has no Discord or email participation |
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

## Blockers that need a decision or a secret, not code

1. **`bridge.env` for Discord send.** `DISCORD_BRIDGE_URL` and
   `DISCORD_BRIDGE_HMAC_SECRET` are secrets the script's own header says are
   delivered by vault link and must never be pasted into chat. Nothing can be
   wired here until they are placed at `~/.config/agent-comms/bridge.env` (0600).
2. **Paperclip degradation.** It is the presentation surface and it is timing out
   on DB-backed reads. Restarting `ing.paperclip.paperclipai` is the obvious
   remedy, but it is a live service with 5 days uptime and I did not restart it
   unasked.
3. **Which `PhenoBot*` repo is canonical.** There are 12+ dated variants
   (`PhenoBot-bridge-restore-20261019`, `-coda-*`, `-audit-*`, …) and the running
   bridge is `PhenoBot/bridge/main.mjs`. Consolidation is an ownership call, not a
   refactor to start unilaterally.

## Order I would do next

1. Place `bridge.env`, then prove one signed send end to end — that is the moment
   Discord becomes a usable SSOT rather than a notification firehose.
2. Restart Paperclip and confirm the agents endpoint returns under a second.
3. Build Discord inbound, which is what makes Discord the channel of record in
   both directions.
4. Wire Hermes: Paperclip for presentation, Discord for comms.
5. Consolidate `PhenoBot*` behind one canonical bridge, then repoint the launchd job.
