# Database authority and execution status

**No SQL in this package has been executed against PostgreSQL.**

Choose a lineage; never concatenate these files indiscriminately.

1. `v1/001_foundation.reference.sql` is the proposed V1 bootstrap in `basket_v1`.
2. `v2/002_identity_bridge.reference.sql` is an additive V2 reference using that bootstrap.
3. `001_core.reference.sql` is the inherited full-target alternative. It is retained for design continuity, not a V1 migration and not a dependency of the two files above.

Before production: review application/worker roles and grants; enforce session identity in trusted middleware; test RLS with non-owner roles; validate KMS integration and audit; execute all migrations in a disposable database; test rollback/restore/deletion; verify late receipt concurrency, wallet revision conflicts and outbox atomicity. `app.user_id` is a trusted-server session setting, not user-supplied SQL. The fixture/reference Python code is not a persistence layer.

V2 migration acceptance: local variant IDs, original observations, source attribution, user notes and alert IDs are unchanged; canonical assignments have evidence and validity; matched watches require explicit activation and cannot emit historical alerts before activation; rollback of V2 leaves V1 functioning.
