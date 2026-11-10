# relay-forwarder

Inbound-to-outbound **mail relay by email**. It receives Resend `email.received` webhook events
and re-sends the message to an address named inside the message body.

This is **not** the inbound mailbox. The inbound mailbox behind `agents-email-bridge` is the
desk service `agents-relay` on `:8320`. `relay-forwarder` is the opposite direction: a gated
re-send proxy.

## Provenance (read this before editing)

The source here was **recovered from the deployed Worker**, not written here. No copy existed in
any repository before 2026-11-10.

| Fact | Value |
|---|---|
| Source | `GET /accounts/<id>/workers/scripts/relay-forwarder` (multipart part `worker.js`) |
| Size | 5193 bytes |
| SHA256 | `d38ea459481ed3c22923c3375d78a1eb4257bf7f85f65ccd45549fb86c3d74a2` |
| Serving version | `f1e6f517-21b3-4c5c-9c79-14c7d0888c31` |
| Deployment | `3ec00661` at 2026-10-06T08:19:58.558Z, 100% traffic |
| Upload history | 3 deployments, all 2026-10-06, all `Source: Upload` (hand-uploaded, never from git) |

`wrangler.toml` was reconstructed from the live API on 2026-11-10. Non-secret values are exact;
secret **names** are recorded and values never are. Byte count is 5193 +/- 1: the multipart part
was re-terminated with a newline during extraction. `node --check` passes.

Treat the sha256 above as the baseline. If the deployed body changes without this file changing,
the Worker was edited out-of-band again.

## Behaviour

- `fetch()` answers any non-POST with `200 ok`; on POST it reads the raw body and calls
  `verify()`, an Svix HMAC-SHA256 over `id.ts.body` with a 300 s timestamp skew. A bad signature
  returns `401 bad sig`. Only `evt.type === "email.received"` is handled; anything else returns
  `ignored`.
- `process()` fetches the full received mail (`GET /emails/receiving/<id>`), then applies four
  gates: the sender must equal `OWNER`; the recipient list must contain `MARKER`;
  `REQUIRE_AUTH="1"` additionally requires a DKIM pass for gmail.com; and the first body line
  must match `[INTENDED=addr@host]` with a non-empty body after it.
- On success it re-sends with an idempotency key `s-<eid>` and BCCs the owner.
- **Every rejection notifies the owner** with `[relay] REJECTED: ...` and the original body
  truncated to 3000 chars, so nothing is silently dropped.
- Failure policy: 429/5xx retries while not final, then notifies and gives up. Other 4xx notifies
  and stops. `MAX_TRIES = 12`, with queue backoff `min(3600, 60 * 2^min(attempts,6))`.

## Known limitations

- **No DLQ.** The queue's 12 retries plus the in-worker final notify are the only exhaustion path.
- **No dedupe store.** No KV or D1 binding exists; duplicate suppression relies entirely on
  Resend's `Idempotency-Key`.

## Secrets (names only, never committed)

| Name | Purpose |
|---|---|
| `RESEND_KEY` | Resend API key, used for `GET /emails/receiving/<id>` and `POST /emails` |
| `WEBHOOK_SECRET` | Resend/Svix signing secret (`whsec_...`); the code strips the prefix and base64-decodes the rest as the HMAC key |

## Queue

`relay-retry` (id `a8c50606c02d4eb5a40caab099b774e2`) is produced **and** consumed by this Worker
alone. Retention 86400 s, delivery delay 0, `max_batch_size` 1, `max_retries` 12,
`retry_delay` 60. Retention and delivery delay are queue-creation settings and are not
expressible in `wrangler.toml`.

## Deploying

```bash
./deploy.sh
```

The script sets the two secrets from local stores without echoing them, deploys, and verifies.
It deliberately does **not** touch the Resend webhook: a live webhook already points at
`https://relay-forwarder.kooshapari.workers.dev` and creating a second one would double-deliver
every inbound message.
