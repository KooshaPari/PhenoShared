# Delivery sequence and accountable decisions

The current kit is a reviewed design plus a bounded local-preview implementation. It is not a staffed or fully qualified live company. The following sequence continues without relying on a future chat. Each packet has a closure receipt; a blocked packet does not block unrelated work.

## Work ownership

The sibling is product owner, not automatically the security reviewer, Apple release engineer, privacy lawyer or insurance underwriter. Product choices may be decided by the owner using the visible alternatives. Code, access, money and safety claims require the relevant technical or specialist evidence. An agent may prepare that evidence but cannot impersonate an independent human approval.

A named technical owner is mandatory before collecting private codes, creating real accounts, enabling paid sources, sending mail, operating unattended monitoring or submitting an extension for ordinary users. One qualified contractor may cover several engineering roles; that does not remove independent review of sensitive changes. Unassigned roles block their affected release gates. Do not require the sibling to diagnose stack traces to operate the product.

## Dependency-ordered execution packets

| Packet | Work and output | Prerequisites | Closure; missing capability remains visible |
|---|---|---|---|
| P01 Controlled handoff | Verify archive, versions, source provenance and request coverage; appoint owner/reviewer; place oracle root outside agent workspace | None | Owner can identify deployable child ZIP, current spec, actual status and next blocked action without chat history |
| P02 Oracle and CI | Review source interpretations, freeze acceptance baseline, protect tests/specs/CI, exercise forged/stale/missing receipts and bypass permissions | P01 | Independent reviewer establishes real trust root; protected-branch denial and trusted CI execution demonstrated |
| P03 Preview deployment | Use dedicated owner-preview project and appropriate plan; run exact packaged bytes, headers, persisted state and source-disabled checks | P01; approved account/budget | macOS Safari and Chrome plus iOS Safari tested; no project bundle or private seeds served; no beta claim |
| P04 Tri-browser capture | Package shared minimal capture; Safari macOS/iOS, Chromium macOS, Firefox desktop with consent; verify denied/revoked site permission and handoff | P02/P03; owner-controlled distribution accounts | Separate signed/package/device receipts. A Chromium pass does not complete Safari; Firefox is secondary, not silently dropped |
| P05 Operated core | Implement Next/React DOM over shared contracts; real identity, sessions, PostgreSQL, migrations, tenant isolation, encrypted secrets and ownership checks | P02; infrastructure selection | Cross-user negative tests, migration/restore/delete evidence, actual-role tests. Admin role cannot be selected from client input |
| P06 Exact observation | Author F7/FS2 capability/rights records and source fixtures; qualify selected-variant extraction and coalesced schedules | P05; permitted sources | End-to-end exact item observation and current-price history; ambiguity/403/CAPTCHA remain blocked, never a guessed price |
| P07 Attention delivery | Transactional outbox, source recheck, email provider, digest/quiet-time/timezone semantics and delivery reconciliation | P05/P06 | A real authorized test recipient receives correct notification while browser is closed; retry and unknown outcomes tested |
| P08 Controlled beta | Independent security and accessibility review, owner task sessions, support roster, source reliability and budgets; gradual cohorts | P04–P07 critical scope complete | Release-specific grader passes with external attestations. Noncritical Firefox distribution may remain separate, clearly unadvertised until qualified |
| P09 iOS app | Expo development build; native share extension/app groups, links, secure storage, push, offline reconciliation, accessibility and store review | Core API stable; P02/P05 | Actual signed device binary and TestFlight/store qualification. Web preview performance does not establish native performance |
| P10 Market decision layer | Canonical identity sidecar, ShoppingMission, broad retrieval, comparable routes, benefits, recommendation/alternative/Show all and Genie tools | Stable evidence/data rights; V2 contract approved | Cross-merchant holdouts, cost/identity assertions and real decision-effort study. V1 remains functional throughout |
| P11 Commercial augmentation | Rebate/provider protection product, obligor, terms, expected loss and liquidity, support and claims process | Counsel/partner approvals; P10 route model | Named routes and funded limits; price parity does not falsely claim delivery/warranty parity |
| P12 Execution and proxy | Merchant agreement, payment/legal role, exact approval, spending reservation, unknown-outcome reconciliation, refund/returns | P11 where augmentation is used; explicit separate authorization | E2–E4 scopes qualify individually. No test count enables spending by itself |

P execution packets refine the existing W01–W36 target and B01–B16 release slices. The specification register also has X01–X08 audit refinements; those are a separate namespace, not these P01–P12 execution packets. None of these views is an additive project budget. Plan labor once using a work allocation table; map overlapping deliverables back to their controlling W/B item. Estimates remain planning ranges until the real repository and integrations are measured.

## Chosen service baseline and substitution rules

For a small operated alpha, use one TypeScript modular application, a managed PostgreSQL service with point-in-time backup capabilities, object storage with per-class retention, a managed secret store, and an email provider with durable message IDs/status. Prefer PostgreSQL-backed jobs/outbox initially rather than adding Redis/Kafka merely because a diagram can contain them. Run browser acquisition separately with hard concurrency and egress isolation. A dedicated search engine is added only after measured retrieval needs exceed the qualified Postgres projection.

The following provider choices are a **procurement shortlist**, not accounts created or contracts approved: Vercel for the web/short API path; managed Postgres selected between a hosted Postgres/auth service and a separate Postgres + identity pair; S3-compatible evidence storage; transactional email with domain authentication, documented deduplication/status and deletion controls. Prefer the smallest provider set that can pass the actual data-isolation and recovery tests. The technical owner records selected plan, region, subprocessors, quotas, worst-case overage, exit/export route and tested versions. Unknown commercial limits are a purchase gate, not an invented $0 budget.

The owner approves fixed, metered and emergency spend limits separately. Billing alerts are warning signals; an application budget reservation and source kill switch must stop excess work. Every retry consumes actual cost. Do not assume a free hosting tier permits a commercial venture. Changing providers must preserve contracts, retention, data export, secret ownership and release evidence.

## Before public claims

The supported-services statement must say which exact browsers/OS versions, geographies, retailers, operations and evidence freshness are qualified. It must distinguish save-only, manually confirmed, automatically observed and account-connected functions. Marketing may not turn a store directory into seven working adapters or a generic page price into size-specific stock.

The release manifest records source commit, lockfile, SBOM/dependency checks, schema version, migration order, changed capabilities, oracle version, artifact hashes, tests, independent approvals and rollback. Generate preview from the same source tree that produces the release. Use backward-compatible API/schema evolution and a tested expand/migrate/contract sequence; do not drop old fields before clients stop depending on them.

## Default operational stopping behavior

On source drift, disable that capability and keep user intent. On suspected wrong prices, suppress downstream alerts before repair. On tenant/private-data exposure, revoke affected access and invoke the incident process. On unknown order submission, retain the spend reservation and reconcile; never retry blindly. On loss of the technical owner, stop new risk-bearing releases and leave only the capabilities the remaining operator can safely maintain. A silent abandonment of maintenance must not leave a service making increasingly false claims.
