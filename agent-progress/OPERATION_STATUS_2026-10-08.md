# Operation status correction — candidate receipt

## Behavior and counterexample

The previous GET /operations/{id} returned the deletion-containment explanation for every owner-visible operation. Four actual HTTP/embedded PostgreSQL counterexamples reproduced this: export/blocked, delete_watch/running, delete_wallet/succeeded, export/outcome_unknown. Each returned the stored state paired with the unsupported assertion that the item was hidden and permanent removal pending. The red run is retained in runs/20261008-operation-status/red/operations.log. Initial test setup had an ambiguous SQL parameter type; it was corrected before the recorded behavioral red run.

The pure operation projection now supplies that explanation only for blocked delete_watch/delete_wallet records, the state produced by the implemented containment command. Other types/states return reason=null. Stored states remain unchanged. Internal result references, hashes and keys are excluded. This does not verify any future worker's completion claim or implement export/purge/restore.

## Scope and verification

Requirements: bounded implementation feedback for BK-API-001 (typed owner-scoped operation states) and SH-SEC-002 (no unnecessary private references in responses); neither whole requirement is qualified. No protected schema, test, expectation or lock changed.

New actual HTTP cases: export blocked, delete_watch running, delete_wallet succeeded, export outcome_unknown. Each checks state, null explanation, bounded response fields, exclusion of synthetic private internal references, foreign-owner 404 and anonymous 401. Existing deletion tests still check blocked containment and exact replay responses.

Commands: node --test services/core/tests/operations.test.mjs (red before implementation); node --test services/core/tests/operations.test.mjs services/core/tests/deletion.test.mjs (12 reports pass); quality/run.py (39 Node reports pass, 450 generated schema requests pass, five targeted valid mutants killed). Final methods receipt: runs/20261008T021656Z-methods, stable source hashes. Generated request counts include expected 4xx responses and are not successful user journeys. Mutation coverage is targeted and incomplete.

Protected fast: PASS_LOCAL_FEEDBACK. Unfiltered protected full with actual service driver: FAIL due missing Chromium; 310 specification cases pass; alpha 12 pass, 0 fail, 42 blocked of 54. Raw current receipts are in runs/20261008-operation-status/{fast,full}. Native PostgreSQL is BLOCKED without explicit isolated QA connections. Alumnium is BLOCKED without local Chromium and configured local Ollama under the $0 scope.

Environment: Node v24.19.0, Python 3.12.14, PGlite embedded PostgreSQL with private synthetic temporary fixtures. No live data, provider effects, deployment or spend. All 607 original snapshot files verify unchanged.

Changed application paths: src/domain/operation.mjs, src/application.mjs; regression tests, driver source inventory, mutation runner and explanatory docs updated. Rollback: revert this candidate commit on the work branch; no schema migration or existing-data change is introduced. Main remains untouched and PR remains draft.

Remaining: authenticated UI/session issuance, qualified source paths, scheduler and authorized notifications, approved vault/export/purge/restore, native concurrency/crash recovery, Apple device evidence and independent release review. The next substantial core dependency remains isolated native PostgreSQL and an approved private-data store; local embedded tests cannot qualify those gates.
