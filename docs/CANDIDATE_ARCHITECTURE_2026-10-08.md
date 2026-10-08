# Candidate architecture and engineering evidence — 2026-10-08

This records implemented boundaries and observed evidence for the private candidate. It supersedes the implementation-status portions of the earlier ADR-001; protected semantics and release gates remain unchanged. No methodology name grants release authority.

## Implemented structure

| Boundary | Actual implementation | Limit |
|---|---|---|
| Browser | React DOM `apps/web`; injected fetch client; same-origin private loopback gateway | Memory-only synthetic session; production authentication absent |
| Entry | Core HTTP adapter authenticates bearer session and binds tenant inside one transaction | Loopback candidate; no public deployment qualification |
| Application | `executeCommand` depends on repository/encryption ports; validates unchanged schemas | Commands remain HTTP shaped; no complete aggregate/domain model |
| Persistence | PostgreSQL repository uses the same authenticated connection for mutation, audit and receipt | Composition root and RLS provide authority; interfaces alone do not |
| Domain | Pure projection/canonical modules with no imports | Projection helpers are not a complete DDD implementation |
| Source worker | Policy/context/variant validation, immutable observations/corrections, due-window budgets | Controlled input/fetch adapters; no qualified live merchant resolver |
| Alerts | Evaluation, shared-transaction episode/outbox, durable claim and unknown-send reconciliation | Controlled provider sink; no actual authorized email receipt |
| Wallet worker | Calendar/timezone scheduling, revision windows, deduplication and dispatch revalidation | User-declared balance; real code custody remains gated |

Core architecture fitness rejects cycles, infrastructure imports/SQL in the application, imports in domain modules, and production fixture imports. It is a source-level check, not an AST verifier or OS sandbox. Worker modules deliberately retain SQL orchestration; they have not all been refactored into pure hexagonal domains.

## Methodologies actually used

| Practice | Concrete evidence | Claim boundary |
|---|---|---|
| BDD | Given/When/Then HTTP journeys plus protected action/assertion scenarios | Executed scenarios establish finite behaviors |
| Specification driven work | Preserved source-linked requirements, packets, schemas and protected acceptance assertions | No automatic independent adoption or full requirement completion |
| Contract driven work | Ajv request/response validation and generated Schemathesis positive/negative HTTP checks | Scoped operations; no claim of whole-API or Pact consumer contract coverage |
| Test driven regression repair | Failing empty-pagination, session-stream race and unsafe-role-membership reproducers preceded fixes | Not every implementation was written test first |
| Architecture fitness | Dependency-direction, cycle and fixture-import assertions | Core boundary only; no architectural optimality proof |
| Mutation sensitivity | Targeted compiled mutants challenge version, receipt and related behavior assertions | The harness requires relevant assertion failures; syntax errors are not kills |
| Resilience verification | Real native concurrency/crash/WAL/restore lanes and transactional worker rollback | Evidence belongs to its recorded candidate/environment |

No claim is made to follow “all possible DD.” Full DDD, event sourcing, CQRS, chaos-at-scale, formal verification, comprehensive load testing and consumer-driven contract certification are not established.

## Authority, isolation and retries

The shopper role cannot read session/vault tables or worker state. The private worker parent inherits purpose roles and has no shopper-role membership, schema creation or private vault/session access. Both guards reject elevated connections. Bootstrap accepts an existing API group role only when flags and outgoing memberships are safe; reused-role migration receipts retain original migration-byte hashes.

Private observation RLS restricts source and alert reads to the bound owner. Private observations cannot update public health or fan out to another owner's watch. Alert workers have explicit cross-owner watch/episode authority, so that separate private trust boundary must remain controlled.

Core command keys are scoped by owner and operation; canonical request hashes distinguish reordered JSON from changed intent. Optimistic versions prevent stale overwrites. Browser uncertain mutations retain the same intent key and session generations reject late responses from previous accounts, including after streamed body decode.

Observation receipts serialize a variant/context and reject changed semantic identity. Accepted ingestion and alert episode/outbox writes share a transaction. Dispatch claims durable unknown before calling the provider outside the transaction; uncertainty permits reconciliation, not blind resubmission. Wallet windows use schedule revisions and uniqueness; metadata edits retain delivered windows.

Explicit Wallet reveal checks owner, item version and deletion hiding before replay. Ciphertext reads take row locks; AES-GCM binds owner/resource. Receipts and audits omit plaintext. Default startup keeps reveal and code writes disabled. Key custody/rotation/backup review and an explicit partial-use reason interface remain outstanding.

## Federation and evidence

Implemented seams include repository/encryption ports, injected client fetch, controlled source acquisition callbacks and notification submit/lookup callbacks. These support replacement and later composition. They do not establish federated identity, GraphQL federation, networked commerce federation, microfrontends, independent service deployment or a live federation executor.

`agent-progress/parallel-hardening-2026-10-08.json` records 65 core at that candidate; the transport-hardening follow-up records 66 core, 4 source, 15 alert, 7 Wallet and 11 client local passing tests; protected alpha records 44 passed / 10 blocked / 54 total. Candidate Chromium receipt records 8 actual authenticated-client cases. Native PASS receipts identify their own earlier candidate; fresh follow-up qualification is reported separately. PGlite, browser, native PostgreSQL and live/device evidence are never interchangeable.

## Remaining integration and release gates

The context integration batch adds owner-scoped HTTP Watch price, freshness, observed time and due-check projection for an explicitly trusted variant/context/audience/region/currency binding. Unbound, manual, rejected, quarantined, future and legacy unknown-region evidence remains unknown. Native and browser receipts identify the actual candidate checked; API integration alone does not qualify retailer operation. Controlled capture acquisition preserves encrypted original provenance and selected variants through bounded redirects; default production acquisition stays disabled.

Alert state now partitions baselines and floors by exact context and requires the current trusted binding. A private native acceptance driver uses separate restricted connections, real subprocess SIGKILL and a durable isolated provider sink. Account purge and restore exclusion remain unbuilt; those scenarios remain blocked.

The 10 alpha blocks are FA-DATA-04/07, FA-SOURCE-01/02, FA-ALERT-07/08, FA-WALLET-01, FA-SALE-01/02 and FA-ROUTE-01. They require crash-driver and provider-reconciliation protocol evidence, deletion/restore acceptance, capture resolution/provenance, a reviewed Wallet rename interface, sales digest/applicability and direct outbound attribution. Standalone tests do not silently clear them.

Production login, genuine source rights/ground truth, authorized notification delivery, Safari/macOS/iOS, reviewed new-client binding CR004, sensitive release review CR003 and CD-001/CD-002 remain gates. No merge, public deployment, paid spend, real shopper codes or purchases are implied. Rollback disables candidate entry points and reverts additive code without deleting existing customer data or historical evidence.

Current context batch local evidence: 82 core, 34 worker, 12 client and 3 native configuration guard checks passed. Stable founder-alpha remains 46 PASS, 0 FAIL, 8 BLOCKED; 14 candidate Chromium actions passed in CI. Native worker rollback checks the complete context-state snapshot and outbox. Native fault-driver configuration is explicit because the protected runner removes ambient environment variables; only a secretless loopback QA control URL is permitted. Final native execution is recorded in the context batch receipt.

Final candidate338a8bc02ff4be050c09ff04858e5a2843a714d6: native connection/concurrency, process/WAL/backup restore, restricted worker concurrency and all three protected native fault scenarios passed (run37858155353). Chromium candidate actions14/14 passed (run37858155477). Protected origin run37858155337 retains aggregateBLOCKED with all original suites passing, alpha46/54 and pending new-client review. Evidence-only follow-up does not change executable inputs.
