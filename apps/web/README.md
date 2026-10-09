# Private authenticated browser candidate

React DOM client over the existing core API. This is an additive implementation candidate, not DROP-1.3.0 and not a public application release. `prototype/**` remains unchanged.

## Run in private development

```
cd services/core
npm ci --ignore-scripts
# Start core with the existing externally provisioned isolated database and encryption configuration.
cd ../../apps/web
npm ci --ignore-scripts
npm run build
SH_PRIVATE_DEV=1 CORE_LOOPBACK_ORIGIN=http://127.0.0.1:8787 npm start
```

Only IPv4 loopback is supported. Connect with an **externally provisioned synthetic development session** through the password input. The client does not create accounts, receive tokens from URL parameters, store bearer credentials in cookies/localStorage/sessionStorage, or bundle credentials. Refresh requires reconnecting. Do not use real personal data or production sessions. Auth provider onboarding and secure production sessions remain unbuilt.

The same-origin gateway validates Host, accepts same-origin mutation requests only, bounds bodies, allowlists API routes, disables caching, and forwards to the actual loopback core. It does not log request bodies or headers. It cannot be started without the explicit private development flag. It is not a production proxy or trusted authorization boundary; core authentication/RLS remains authoritative.

## Implemented slice

Home, authenticated owned Wishlist, explicit paste capture review, explicit save, detail, editable notes/status, optimistic version conflict with retained draft, reload without erasing draft, pagination, session revocation and local disconnect on uncertain sign-out. Detail now renders the existing protected API recorded price, server freshness, observed time, next-check time and authenticated retailer-name lookup. Stock, region, shipping, tax and personal-benefit context remain explicit unknown; an observed price is not a final-total claim. A bound public source never adopts a different private context merely because its observation is newer. Original URL and parameters are retained in the core capture encryption path. Manual-only capture visibly discloses unknown price/stock, unverified variant, and unavailable monitoring/notifications. Short title/note limits fail without truncation while CD-001/CD-002 remain pending.

Shared behavior comes from existing core commands and protected request/response shapes. There is no second browser-local domain store. React replaces rendering only; esbuild is a private build shell in the prescribed React DOM family, with no framework/deployment migration claims.

## Actual evidence and limits

`npm run build` passed locally. `npm test` now passes 11 candidate cases: CLIENT-01 through CLIENT-10 and CLIENT-HTTP-01. The session-race follow-up reproduced two failures using streamed response bodies, then passed after generation was checked again after body decode; stale session errors cannot disconnect the current account. See `evidence/session-race-2026-10-08.json`. The HTTP case calls actual core through the private gateway and checks isolated PGlite SQL persistence, explicit save boundary, replay, stale edit denial, owner isolation and session revocation. PGlite is not native PostgreSQL.

`npm run test:browser` passed all 8 actual Chromium action cases on isolated Linux GitHub Actions run 37853099647 (candidate 655b775bae72f661f24e2bbf0e7b9a81fd7347a7), after the initial two browser failures were preserved and the Notes label was given a stable explicit association. This includes actual stale PATCH409, retained local draft, unchanged SQL notes, memory-only refresh boundary, other-owner isolation, and sign-out revocation. Receipt: `evidence/chromium-ci-2026-10-08.json`. The earlier local attempt was BLOCKED by browser download failure; CI installed pinned Chromium successfully. Run `npx playwright install --with-deps chromium` on an isolated runner, then `npm run build && npm run test:browser`; it writes `test-results/browser.json` and failure diagnostics. No cloud secrets are needed. No inherited preview result qualifies this new client. CR004 proposes independent binding review; the existing protected harness must continue reporting new-client qualification BLOCKED until reviewed. Chromium Linux + PGlite evidence does not qualify native PostgreSQL, Safari/iOS, or production authentication.

Unbuilt/unqualified: production login/signup/refresh, actual Safari/macOS/iOS/Firefox device checks, extension/OS share handoff, guest/offline saves, source resolver, variant confirmation, manual target editing, verified observations and monitor/outbox delivery, Wallet secret collection/reveal, account export/deletion UI, persisted Wishlist sorting, polished owner alpha URL, screen-reader/manual accessibility qualification. These are visible gaps, not hidden passes. The short-input online manual slice and display of already qualified, trusted bound source observations are implemented. This client does not acquire or qualify live sources itself.

Rollback: remove `apps/web` and CR004; core and original Drop do not depend on this tree. No existing data migration or cloud setting is changed.

## Source projection and draft follow-up

Fresh local build and all 12 candidate Node cases passed, including CLIENT-SOURCE-HTTP-01: actual trusted worker context binding plus ingestion, authenticated API reads/reconnect, private-context price exclusion and cross-owner denial. Setup is explicitly synthetic and calls service commands rather than directly inserting accepted history. New source-browser runner has 4 actions; the original runner adds CLIENT-DOM-09 late capture-response/draft change and CLIENT-DOM-10 save-in-flight draft protection. These new browser actions await fresh CI execution; the historical 8-case browser receipt does not qualify this changed code. `test:browser` runs both candidate suites. Local Chromium remains unavailable.

A capture revision guard rejects an old Review response if URL/title/variant/source fields changed while it was in flight. Save locks capture inputs until its result arrives, preventing a successful old save from clearing a newly entered draft. These recovery changes preserve scoped idempotency and explicit user save. Retailer name service failure keeps owned records usable and names unknown.

## Wallet and Alerts candidate extension (2026-10-09)

Wallet now lists owned metadata, explicitly creates entered USD amounts or percentages, edits status/value origin/redemption notes, preserves unedited terms, and records explicit expiry date/timezone plus reminder preferences. Existing exact-time expiry is preserved unless changed explicitly. Existing code-primary records remain metadata-only: code collection and reveal are disabled, with no secret route in the gateway. Values are not verified balances or savings. Wallet reload uses the declared paginated list, retains the local draft, and updates the expected version; no undeclared detail endpoint is invented.

Alerts lists owned persisted events through GET /alerts and renders the actual delivery state. Pending/accepted/unknown outcomes do not become delivered. It offers no shopper operator-suppression endpoint and no inferred price, stock, severity or offer details. Wallet mute/status and Home pause remain valid shopper controls.

Fresh build and 13 candidate Node tests passed locally, including CLIENT-WALLET-HTTP-01 against authenticated HTTP, isolated PGlite, and actual reminder/outbox commands. The extended Wallet HTTP case also verifies used/muted metadata and actual worker supersession. Historical browser receipts do not qualify this extension. New tests/wallet-browser.mjs declares six action cases and is wired into test:browser; its local execution reports BLOCKED at Chromium launch. Fresh CI execution remains required. Receipt: evidence/wallet-client-2026-10-09.json. CR004 remains proposed; native PostgreSQL, Apple devices, independent client binding, production account onboarding and actual provider delivery remain separate gaps.
