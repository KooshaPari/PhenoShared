# Core candidate — P05 first service slice

This is the Node/PostgreSQL account-isolation and watch-write slice. It is private, loopback-only, and separate from the existing Drop deployment. It is not a completed authenticated shopper application or a founder-alpha release.

Implemented endpoints use opaque bearer sessions with hashed tokens, a fixed service audience, expiry/revocation checks and active-account checks. Cookies do not authorize requests. Ownership is derived exclusively from the session. PostgreSQL transactions set tenant context locally; the original reference schema's forced RLS policies apply. The runtime must be a non-owner, non-superuser, non-BYPASSRLS member of `basket_api`, without sensitive-table or schema-creation privileges. The service checks that boundary on every transaction.

The slice supports owned watch lists/details, bounded cursor pagination, creation from an existing owned capture, note/rule/lifecycle updates, optimistic versions, and scoped idempotency receipts committed atomically with each write. A variant cannot be promoted to confirmed from an arbitrary request value. Capture storage/resolution, source observations, account onboarding, Wallet, exports/deletion/restore, scheduler and notifications remain disabled. Known price/source fields currently stay unknown rather than imply that ingestion exists.

Long notes above the response limit and titles above the response limit return an explicit temporary `release_disabled` response naming CD-001 or CD-002. Their protected request schemas remain unchanged. No truncation or new semantic limit has been adopted. Ordinary short-input cases are usable locally; boundary compatibility still needs the independent contract decision.

## Reproduce local evidence

```sh
cd services/core
npm ci --ignore-scripts
npm test
cd ../..
python3 tools/alpha_acceptance.py --driver services/core/tests/driver.json \
  --case FA-AUTH-01 --case FA-AUTH-02 --case FA-AUTH-03 \
  --case FA-AUTH-04 --case FA-AUTH-05 --case FA-AUTH-07 --case FA-AUTH-08 \
  --case FA-DATA-01 --case FA-DATA-02 --case FA-DATA-03
```

The private test harness runs the actual HTTP service against a temporary filesystem-backed PGlite database. It executes the original reference SQL, the additive access migration, real SQL grants, RLS, transactions and rollback. Reset rebuilds its exclusively owned schema and roles; it does not contact merchants, recipients or production services. Expected verdicts remain in the protected runner. The driver maps fixture aliases and projects actual responses/SQL state, and returns `NOT_IMPLEMENTED` for unsupported actions.

**Qualification limit:** PGlite is embedded PostgreSQL with one connection. `SET LOCAL ROLE` exercises SQL privileges; it does not establish native login authentication, separate concurrent database connections, native crash recovery, backups or live hosting. `real_services` describes the exercised Node HTTP service and SQL engine, not a native PostgreSQL qualification or independent approval. Eight simultaneous HTTP calls in the internal test are serialized by the embedded adapter; native races still require native receipts.

`src/main.mjs` uses node-postgres and requires `CORE_DATABASE_URL`; it has no embedded fallback. Provision the login role and secrets through an independently reviewed deployment process. No login credentials, database URL, session tokens or real personal data belong in this repository.

## Bootstrap boundary

`bootstrap(db)` consumes the preserved `specification/db/v1/001_foundation.reference.sql` and `db/migrations/002_core_access.sql` inside one transaction, writing the two file hashes to a migration receipt. It refuses an existing `basket_v1` schema rather than overwrite it. This is a new isolated-database bootstrap, not an online migration of user data. No production bootstrap or rollback has been executed. The reference's original bytes and behavior locks are preserved.

Before live connection, qualify a native PostgreSQL database with actual runtime credentials, an independently reviewed account/session provider, approved secret storage and tests for migration, revocation races, distinct connection concurrency, tombstones and restore. Native role credentials must not own the tables or inherit administrative privileges. Retain the Drop root `prototype/dist`; do not expose this service's test harness or the private kit through Vercel.
