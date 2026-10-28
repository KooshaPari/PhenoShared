# Deletion request containment — candidate evidence

DELETE /watches/{id} and DELETE /wallet/{id} now require owner authentication, a quoted If-Match version and an idempotency key. In one transaction the service hides the item, stops future tracking or reminders, records a privacy request, pseudonymous tombstone, blocked purge job, operation and audit. Watch pending/failed outbox messages are superseded; accepted and unknown deliveries retain their state. GET /operations/{id} is owner scoped.

This is request containment, not permanent erasure. Stored primary data and encrypted secrets remain; jobs say blocked and release_manifest_hash is unqualified. Restore enforcement and purge workers are unimplemented. No live private data, provider calls or paid resources were used. Migration 004 is additive to the fresh-database bootstrap, not an online migration.

## Verification

Final methods receipt: runs/20261008T013247Z-methods, stable source hashes. 34 Node test reports pass; 450 generated OpenAPI requests pass across nine operations (includes expected 4xx, not 450 successful user journeys). Four targeted valid mutations are killed, including removal of the SQL owner/context guard. This is limited targeted coverage, not complete security qualification.

Protected fast run passes. Full protected run passes 310 specification cases but overall FAIL: browser DOM cannot run without Chromium. Alpha results: 12 pass, 0 fail, 42 blocked of 54. Full run predates the final mutation-runner-only change; application code was unchanged between those runs. Both raw protected receipts are in runs/20261008-deletion-protected. Earlier diagnostic methods receipt is retained unchanged.

Native PostgreSQL qualification is blocked without isolated admin/runtime QA connections. Alumnium is blocked without local Chromium and an explicitly configured local Ollama model under the $0 scope. Process crash/restore, production session issuance, vault reveal, authenticated UI, source qualification, scheduler/notifications, Apple devices, independent review and sustained alpha remain outstanding.

Original release snapshot: all 607 recorded files byte-unchanged, no differences. Main remains untouched; draft PR is not release approval.
