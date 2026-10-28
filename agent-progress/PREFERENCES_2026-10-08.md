# Persistent preferences — bounded P05 candidate receipt

GET/PATCH /me/preferences now read and edit an existing provisioned account record through the authenticated transaction and forced owner RLS. Updates validate the protected merged response shape, timezone and locale syntax; enforce expected_version; replay identical idempotent commands; and commit redacted audit plus receipt with the settings. False, zero and null settings survive merging. Caller-supplied ownership is rejected. Internal settings outside the protected DTO are not exposed.

There is no fabricated onboarding/default record. Missing preferences return 404. Production onboarding is unimplemented. Saving email_enabled, quiet hours or a digest hour does not authorize a recipient, enable notifications or schedule a job. Account.timezone is not rewritten; future workers need an explicit reviewed preference policy. No reminder rescheduling or timezone delivery semantics are claimed.

## Change and authority

Application paths: services/core/src/{application,contracts,database}.mjs, src/adapters/postgres-repository.mjs, src/domain/preferences.mjs. Migration db/migrations/005_preferences_access.sql adds SELECT/UPDATE to the existing forced-RLS table only; no ordinary INSERT/DELETE, session/vault or operator grants. Fresh bootstrap receipt version is core-access-0.4; this is not an online migration. Test/driver/schema/mutation inventory and docs are updated. Existing public Drop is unchanged.

Requirements: partial BK-API-001 owner/version/idempotency behavior and preference API surface associated with WL-02/WA-02. No whole requirement or notification behavior is qualified. The protected contracts and requirements remain unchanged.

## Executed evidence

Red baseline: node --test services/core/tests/preferences.test.mjs against the previous application; unimplemented routes and missing SQL grants fail. Raw output: runs/20261008-preferences/red/preferences.log. Implemented focused run: five Node test reports pass. Cases cover authenticated reads and missing records; persisted edits, replay and conflict; invalid values/owner injection and nullable settings; actual-role foreign writes and SQL-error rollback. Test records and credentials are synthetic and isolated.

Current methods: runs/20261008T022311Z-methods. Stable source hashes; 44 Node test reports pass, 550 generated OpenAPI HTTP requests pass across eleven operations (including expected 4xx), six targeted valid mutations killed including preferences-version-bypass. These are separate evidence units, not 550 user journeys or exhaustive mutation/security coverage.

Protected fast run 20261008T022312Z-b8f42870: PASS_LOCAL_FEEDBACK. Unfiltered full with actual service driver 20261008T022312Z-ecc150f5: FAIL because Chromium cannot launch; 310 specification cases pass; alpha 12 pass, 0 fail, 42 blocked of 54. Raw current copies: runs/20261008-preferences/{fast,full}.

Native PostgreSQL lane remains BLOCKED without explicit isolated admin/runtime QA connections. Session environment still has root-only UID mapping (0 0 1); no root guard was bypassed. Alumnium remains BLOCKED without local Chromium and an explicitly configured local Ollama model under $0 scope. Node v24.19.0/Python 3.12.14/PGlite embedded PostgreSQL are local candidate evidence, not native login/concurrency/crash qualification.

All 607 original snapshot files verify unchanged. No real private data, cloud resource, provider call, deployment, merge or spend. Main remains untouched; existing PR remains draft.

Rollback: revert this candidate commit before applying the fresh bootstrap to another isolated database. Preserve any provisioned settings; no existing production database was changed. Remaining work includes production onboarding/session issuance and preferences provisioning, native QA/recovery, approved vault/export/purge/restore, authenticated UI, qualified sources, durable schedules/authorized notifications, Apple devices and independent release review.
