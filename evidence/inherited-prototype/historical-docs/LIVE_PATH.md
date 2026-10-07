# Bounded live-source path — actual outcome

## This turn's read-only investigation

The two seed pages from the source PRD were inspected through the research browser. This is a source inspection, not successful execution of a deployed Basket adapter. The live observations were deliberately **not** copied into the synthetic application history.

| Source | Supported by the fetched page | Not established |
|---|---|---|
| SKIMS Cotton Jersey Long Sleeve T-Shirt, Soot | Page-level $58 price; Soot context; size list including S. The page explicitly has no selected size. | Price/availability of the selected size-S offer, a durable variant ID, source permissions or repeatable direct extraction. |
| Schutz Scarlett Sling Mid Sandal, Black | Page-level $158; Black/Patent Leather context; sizes including 8; product SKU S2211800020005. Generic sale/sold-out text coexists with a select-size control. | That the sold-out text applies to size 8, exact selected-size price/stock, or trustworthy automated restock detection. |

Sources, reviewed in this work:
- https://skims.com/products/cotton-jersey-long-sleeve-t-shirt-soot — main product section, no size selected.
- https://schutz-shoes.com/products/scarlett-sling-mid-patent-leather-sandal-p24-heel-height-mid-s2211800020005 — main product section and size controls.

A visible size option does not prove stock. Generic “sold out” text is not safely assignable to the desired size. There was no cart change, checkout, login, anti-bot bypass or source-account access.

The web retrieval tool could not obtain the two robots files. Separately, the bounded direct Python preflight was run once per fixed seed domain. Both attempts ended at DNS resolution with `gaierror: Temporary failure in name resolution`. Receipts are preserved in `evidence/live-preflight-skims.json` and `evidence/live-preflight-schutz.json`. No product fetch occurred through that worker. No retry loop or browser-network-policy bypass was used.

## Deliverable that does execute outside the browser

```sh
npm run build
node worker/replay.cjs fixtures/replay.json .local/replay-state.json
node worker/replay.cjs fixtures/replay.json .local/replay-state.json
```

The first process commits five fixture commands and produces six total logical previews including the seeded event. The second process reports five duplicates, zero newly applied commands and no new previews. A reused command ID with different payload is rejected. An exclusive lock rejects a concurrent writer. The same TypeScript domain/reducer is used by the browser and replay.

This proves a bounded **file-backed synthetic replay**, not PostgreSQL behavior, production queue semantics, an autonomous daemon, live price accuracy, cross-user isolation or external exactly-once email delivery. An interrupted writer's lock requires inspection rather than unbounded automatic takeover. The journal is not encrypted and must contain examples only.

## Next connected path, with exact exit conditions

The first connected path is one **qualified exact-variant watch**, not all seven retailers at once. Its work units are:

1. **Source preflight and sample.** A responsible source owner approves the allowed acquisition and data-use scope. Retrieve an exact selected-variant response using a permitted path; preserve a sanitized fixture, real variant identifier, region, currency and actual extraction result. An inaccessible site remains blocked. Source rights and API approval are not inferred from robots.
2. **Adapter.** Implement the original adapter contract against that fixture and separately held-out cases. Include unknown selection, another size/color, sold-out state, price anomaly and changed template. The adapter returns an observation candidate; it does not send alerts or alter permissions.
3. **Persistent watch.** Execute actual PostgreSQL migrations and owner isolation, observation/outbox atomicity, unique logical-check keys, lease expiry and retry/conflict tests. The existing SQL reference has not been qualified by this prototype.
4. **Scheduled operation.** Run with the shopper tab closed. Record a real scheduled window, its attempted acquisition, accepted or quarantined observation and event outcome. A failure must retain the saved link and last accepted state. Keep request budgets and source controls enforced.
5. **Test delivery.** Select and authorize an email provider/recipient. Deliver a clearly labeled test message; record provider outcomes and retry behavior. No real recipient or paid service has been supplied/authorized in this build. An email preview is not delivery.
6. **Release that capability.** Bind the exact source, code revision, environment, acquisition policy and passing evidence. Only then move the relevant capability from “not qualified” to a scoped supported state. Extend to F7/FS2 afterward; keep the unseen-ten qualification sample separate.

The live blocker is concrete: no direct transport/exact-variant evidence, no operated database/email path and no available Vercel team context. It does not prevent testing the interface delivered here, and it is not solved by calling its static deployment “production.”
