# Core candidate — P05 first service slice

This is the Node/PostgreSQL account-isolation and watch-write slice. It is private, loopback-only, and separate from the existing Drop deployment. It is not a completed authenticated shopper application or a founder-alpha release.

Implemented endpoints use opaque bearer sessions with hashed tokens, a fixed service audience, expiry/revocation checks and active-account checks. Cookies do not authorize requests. Ownership is derived exclusively from the session. PostgreSQL transactions set tenant context locally; the original reference schema's forced RLS policies apply. The runtime must be a non-owner, non-superuser, non-BYPASSRLS member of `basket_api`, without sensitive-table or schema-creation privileges. The service checks that boundary on every transaction.

The slice supports owned watch lists/details, bounded cursor pagination, encrypted manual capture creation and watch creation from an owned capture, note/rule/lifecycle updates, optimistic versions, and scoped idempotency receipts committed atomically with each write. A variant cannot be promoted to confirmed from an arbitrary request value. Encrypted manual capture storage and Wallet listing/metadata creation/editing are now implemented. Capture resolution, source observations, account onboarding, Wallet code storage/reveal, exports/permanent deletion/restore, scheduler and notifications remain disabled. Known price/source fields currently stay unknown rather than imply that ingestion exists.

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

## Current capture and Wallet slice

`POST /captures/resolve` returns the protected 202 Capture DTO in `manual_only` state. It stores the exact original source URL in an AES-256-GCM envelope bound to the owner and capture UUID, and preserves the declared selection, title, source type and channel. No URL is fetched, redirected, canonicalized or promoted to an exact variant. Missing encryption configuration returns a typed 503 with no capture write. Idempotency is committed with the encrypted row.

The local encryption adapter requires `CORE_ENCRYPTION_KEY` (64 hexadecimal characters encoding 32 bytes) and optional `CORE_ENCRYPTION_KEY_ID`. Provision these through approved secret management, never source files or command-line arguments. Key loss prevents recovery; KMS integration, rotation and key-aware restore are unqualified. The adapter tests resource/owner binding, tampering, wrong keys, random nonces and full-length authentication tags. This is implemented encryption, not an independently reviewed vault.

`GET /wallet` lists only the authenticated owner's metadata. `POST /wallet` creates declared amount/percent values with `code:null`; code-bearing creation remains gated. `PATCH /wallet/:id` validates the merged record, requires the expected version and bounded command key, and atomically writes a metadata revision and redacted audit event. Expiry/timezone/reminder-window changes increment the schedule revision; amount/terms/status/mute edits and window ordering preserve it. Reminder generation/delivery is still unbuilt. Values remain user declared and balance verification stays false. Explicit code changes—including removal—remain gated until the vault lifecycle exists. GET item detail is not introduced because the protected V1 API defines no such endpoint. Versioned deletion requests now hide the item and record a blocked operation/tombstone/purge job; permanent purge and restore enforcement remain disabled. Cross-owner PATCH/DELETE uses actual ownership checks and returns 404.

`003_wallet_capture_access.sql` is additive candidate bootstrap input. It grants capture INSERT, Wallet metadata SELECT/INSERT/UPDATE and revision INSERT, but no DELETE, vault, account or operator access. The API never reads `wallet_secret`; ordinary responses include `has_code` and a null mask without retrieving code material. The private synthetic fixture now seeds actual Wallet metadata and synthetic encrypted test codes, allowing the protected leak/delete checks to exercise real records.

Native runner: `node quality/native.mjs` requires two externally provisioned connections in `CORE_QA_ADMIN_DATABASE_URL` and `CORE_QA_RUNTIME_DATABASE_URL`, to the same fresh database named `shopping_home_qa_*` and a separately provisioned login named `basket_qa_runtime_*`. It refuses an existing schema, bootstraps only that isolated DB, grants the candidate API membership, and tests distinct real backend connections, simultaneous command replay, rollback, tenant isolation and revocation. It neither provisions a paid provider nor qualifies process crash/restore. Missing connections report BLOCKED.

## Deletion request and containment candidate

`DELETE /watches/:id` and `DELETE /wallet/:id` require a quoted positive `If-Match` version and bounded idempotency key. They return 202 with an actual persisted Operation in `blocked` state. `GET /operations/:id` is owner scoped. Replays return the same operation; different resource paths have independent keys. Stale/missing versions and foreign resources cannot create deletion work.

`004_deletion_requests.sql` adds a narrow fixed-search-path SECURITY DEFINER command with explicit owner/context, resource and version checks. In one transaction it stops/hides the watch or hides/mutes Wallet metadata, supersedes pending/failed watch outbox sends, records a privacy request and pseudonymous deletion tombstone, creates the operation and blocked purge job, and appends a redacted audit event. The API receives execute permission and owner-scoped operation SELECT, without direct job/tombstone/privacy/vault/DELETE privileges. All artifacts roll back with a later transaction error.

Accepted/unknown provider outcomes are preserved; deletion cannot recall an already accepted send. Primary records and encrypted codes are retained at this stage. The worker is unbuilt, job release binding is explicitly `unqualified`, and restore enforcement is explicitly unqualified. This records intent and contains future work; it is NOT a completed data deletion or recovery guarantee. The tombstone subject is SHA-256 of a domain-separated opaque account UUID, a pseudonym rather than an anonymity promise or independent signature. Native concurrency and external trust anchoring remain required. No production migration was run.

Operation reads report the persisted state; only blocked watch/Wallet deletion commands have a containment explanation. Other types or states return a null reason rather than claim resource effects or expose internal result references. A succeeded operation state alone does not establish verified erasure.

GET/PATCH `/me/preferences` read and edit a provisioned owner record with forced RLS, optimistic versions, scoped receipts, merged protected-contract validation and redacted audit in the same transaction. Named timezone and locale syntax are checked; false, zero and null settings survive updates. There are no fabricated defaults or ordinary insert/delete grants: missing onboarding records return 404. Migration 005 adds SELECT/UPDATE only, as part of fresh bootstrap. Saved email/quiet-hour/digest preferences do not enable a sender, schedule or recipient consent. Existing account timezone is not rewritten; future workers must consume the reviewed preference policy.

GET `/retailers` exposes a bounded UUID-cursor catalogue with only the authenticated account's stored follow/membership/card-type declarations joined under forced RLS. Missing declaration rows project false/null, without claiming that the shopper has no actual benefits. Source status is copied from stored metadata; it is not fresh qualification. Cohorts start empty until explicitly populated; none are inferred. Candidate URLs and policy/internal references are excluded. Migration 006 adds cohort metadata and a read-only follow grant in fresh bootstrap. Follow writes remain disabled pending independent review of CR-003: the protected response has no follow version or sale-delivery field.

### Wallet encrypted writes — continuation, 2026-10-17

Wallet create and PATCH now accept the existing write-only `code` field only when the injected `walletVault` gate is exactly true and a keyed encryption adapter is present. The production entrypoint does not activate that gate. No real vault, key custody, retention or rotation qualification is implied.

Codes are encrypted with owner/item authenticated context. Migration 018 adds an owner/context/version/deletion-checked SQL function; the API retains no direct secret-table privileges. Metadata, ciphertext insertion/replacement/deletion, redacted revision, audit and command receipt commit or roll back together. Clearing a code that remains the primary value is rejected; changing to a valid amount/percent representation permits clearing. Secret edits preserve the reminder schedule unless expiry or reminder windows change.

Retry comparison uses a keyed, owner/operation-bound fingerprint and key identifier rather than an unkeyed code digest. Receipts retain only the hash of that redacted command; neither codes nor encryption envelopes are persisted in receipts, revisions or audit metadata. Replacing the configured fingerprint key makes an old command key conflict; it does not silently repeat a mutation. Full key rotation/multi-key replay policy remains unqualified.

Migration 018 joins the existing fresh-database bootstrap. It is not an executed online production upgrade. The dedicated `tests/wallet-write.test.mjs` exercises actual HTTP/SQL create, repeated create, keyed receipt identity, reveal, replace, stale/foreign rejection, clear, deletion and post-secret audit failure rollback using synthetic data. Embedded concurrency is serialized and does not qualify native races.
