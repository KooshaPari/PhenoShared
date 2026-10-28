# Retailer catalogue — bounded candidate receipt

GET /retailers now returns a bounded UUID-cursor catalogue, joining only the authenticated account's existing follow/membership/card-type declarations. Missing declaration rows mean no declaration is stored (false/null), not that the shopper has no actual benefits. The pure projection excludes candidate domains and internal policy references. Price/stock and sale statuses are read from stored metadata, not independently requalified. Cohorts remain empty until explicitly populated; no F7/FS2 assignment or live retailer coverage is inferred.

## Contract review boundary

CR-003-retailer-follow-version.md records an interface gap: FollowRequest requires expected_version but Retailer/RetailerPage have no follow version or sale_delivery. A second device cannot refresh the version or recover the saved delivery setting from the declared response. Alternatives and impacts are recorded for independent review. PUT /retailers/{id}/follow remains 503; no protected field or expectation was changed. This records a proposed correction, not reviewer approval.

## Implementation and authority

Application: src/application.mjs, contracts.mjs, database.mjs, adapters/postgres-repository.mjs, domain/retailer.mjs. Migration 006 adds cohort metadata and SELECT only on the existing forced-RLS retailer_follow table. No follow insert/update/delete grant or source/notification operation is enabled. Fresh bootstrap receipt version core-access-0.5; no online migration or production data change.

Bounded requirements: BK-API-001 owner-scoped typed reads; WL-02 retailer-facing catalogue surface; SH-SEC-002 private response minimization. No complete requirement or source qualification is established. Exact action-level cases: public catalogue joins authenticated declarations; cursor pages do not repeat the boundary; reads preserve stored status and create no sends or audit writes; unresolved follow writes stay disabled.

## Evidence and resource counterexample

Red run before implementation: runs/20261008-retailers/red/retailers.log; missing route prevents the HTTP cases from obtaining catalogue results. Focused implemented run: four Node test reports pass.

Initial methods receipt runs/20261008T023034Z-methods is FAIL. Two test-file processes exited without assertion details; observed Linux cgroup counters reported two OOM kills and peak memory above the 8 GiB limit. This is consistent with memory pressure, but no independent per-process kill attribution was obtained. Raw failed evidence and counters are retained. Initial schema/mutation lanes passed; they do not erase the service-lane failure.

The private Node test runner, npm test and mutation baseline now run test files with concurrency 1. The same cases and within-test concurrent requests still execute. Valid mutants run their bound relevant test after the complete mutation baseline. This bounds embedded fixture memory; it is not native multi-connection qualification. Observed OOM-kill counters did not increase during the bounded service/full rerun.

Final methods: runs/20261008T023251Z-methods. Source hashes are stable; service/schema/mutation lanes pass. Native PostgreSQL and Alumnium remain blocked. Service lane reports 48 pass, 0 fail. Schema lane reports 600 generated HTTP requests across twelve operations, including expected 4xx; these are not 600 successful user journeys. Seven valid targeted mutations are killed, including the retailer-cursor boundary probe, as reported in mutation.log; they are not exhaustive coverage.

Initial protected fast 20261008T023035Z-633c8f40 passes. Final unfiltered full 20261008T023252Z-b5ecfa34 uses the current candidate and driver: 310 specification cases pass; alpha 12 pass, 0 fail, 42 blocked. Overall FAIL because Chromium cannot launch. Raw protected copies are in runs/20261008-retailers, including both initial and final full runs.

Native PostgreSQL and Alumnium remain BLOCKED without isolated QA connections and local Chromium/model prerequisites. Node v24.19.0/Python 3.12.14/PGlite with private synthetic fixtures are local candidate evidence. All 607 original snapshot files verify unchanged. No live private data, merchant calls, cloud resources, messages, deployment, merge or spend.

Rollback: revert this candidate before another fresh bootstrap; preserve existing follow metadata. Main remains untouched and PR draft. Remaining: reviewed follow interface/write flow; production onboarding/session issuance; native QA/crash/restore; approved vault/export/purge; authenticated UI; qualified sources, durable scheduler and authorized notifications; Apple devices, independent review and sustained alpha.
