# ADR-001: a modular core with ports and adapters

Status: candidate implementation decision, 2026-10-08. No protected behavior change or production qualification.

The existing Node/PostgreSQL service has one owner-scoped transaction boundary. Keep that deployment shape while separating domain, application, transport and persistence. It avoids distributed consistency work before any real scaling or team boundary justifies it.

Implemented dependency direction:

- `service.mjs`: HTTP adapter, bounded JSON parsing, session authentication and tenant-scoped transaction composition.
- `application.mjs`: watch use cases, contract validation, idempotency decisions and optimistic-update handling; depends on an injected repository port, never SQL/pool/HTTP-server APIs.
- `domain/watch.mjs`: pure canonical command representation and watch projection. No imports, network, storage or clock effects.
- `adapters/postgres-repository.mjs`: SQL implementation of watch, capture lookup, receipts, session revocation and audit operations, all using the SAME authenticated transaction.
- `database.mjs`: native PostgreSQL pool, runtime-role checks, rollback and bootstrap.
- `contracts.mjs`: unchanged reviewed external schemas. Known CD-001/CD-002 remain held.

This is an incremental hexagonal boundary, not a completed DDD implementation. Application routing still represents HTTP-shaped commands. Identity/authentication belongs at the trusted entry boundary. A caller must not construct a repository using an administrative connection. The composition root and forced RLS remain essential; an interface alone does not confer authorization.

## Domain boundaries and federation

Proposed bounded contexts: identity/access; owned captures/watches; private Wallet; source acquisition/qualification; scheduling/observations; episodes/notifications; operator controls. Only the first watch/access slice is implemented. Do not pretend these are deployed independent services.

Federation means independently replaceable source adapters and later client/API composition. Each source adapter must return a candidate observation with exact variant identity, money/currency, observation and receipt timestamps, retrieval method, context/audience, policy/version and evidence reference. It cannot mark its own observation accepted, write history directly, substitute page-wide stock for variant stock, or invent unknown price as zero. The qualification use case checks policy and evidence before persistence. Public and account-specific evidence must not mix. Failed adapters preserve existing evidence with its age and limitation.

Source adapter execution is isolated from the core, bounded by source policy, deadlines, budgets and retry limits. The registry contains qualified capabilities, not merely retailer names. Acquisition ports, policy checks and actual ingestion are NEXT work; no federation executor or live adapter exists in this commit.

Use a transactional outbox when episode creation and notification intent are built. At-least-once delivery requires consumer idempotency and unknown-send reconciliation. Never hold a database transaction open while calling a merchant or notification provider. These are requirements for the next slice, not claims of implemented jobs.

GraphQL federation, microservices, event sourcing and CQRS stay optional. Adopt a separate service only with measured need for independent deployment, scaling, trust isolation or ownership. Retain stable external contracts and source provenance across that extraction. PostgreSQL remains the source of truth; modular boundaries must not produce multiple competing identity or money models.

## Verification and consequences

Architecture fitness tests reject cycles, domain imports, application infrastructure imports/SQL and production fixture imports. They are source-level checks, not a complete static parser or sandbox. Actual HTTP/SQL tests retain RLS, rollback, sessions and idempotency. BDD checks behavior through the transport and confirms persisted rows. Two targeted valid mutants must fail those assertions. Generated OpenAPI tests complement them; documented error shapes alone do not establish implemented capability.

The refactor preserves V1 behavior except malformed empty cursor/limit now returns 400 rather than an internal 503 or default page. Schemathesis found the cursor counterexample; its regression was run failing before the fix. Native multiple-connection/crash, Apple devices, hosted origins and independent release review remain separate qualifications.

Rollback: revert the candidate commit on the work branch. There are no new migrations or public Drop changes in this slice.
