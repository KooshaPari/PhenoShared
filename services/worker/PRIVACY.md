# Candidate account privacy service

`DELETE /me` keeps the protected request and response contract. An authenticated,
versioned, idempotent command creates an accepted operation, marks the account
`deleting`, and revokes sessions. It removes active tracking and queues immediately.
A pending intent does not claim permanent deletion.

`processAccountDeletion(db, {operationId, ledger})` writes and reads back an
integrity-checked account exclusion fence before the SQL purge transaction.
`applyAccountTombstones(restoredDb, {ledger})` verifies the external ledger first,
then reconciles matching restored accounts in one transaction. Callers must keep
restored databases isolated until reconciliation succeeds. Any exception keeps
restore exposure blocked; this module does not operate a deployment/router gate.

The ledger is a separate database excluded from the application backup. Provision
its 32-byte HMAC key externally; no production default exists. The ledger stores
a deterministic subject hash, scope, operation identifier, effective timestamp,
and integrity tag. Purpose roles have fixed least-privilege checks and cannot
read sessions or Wallet codes directly. Native worker logins require membership
in their dedicated purpose role, separate from the API login.

The purge removes owned captures, watches, Wallet values and revision/secret rows,
private observations and sales/assertions, subscriptions, preferences, sessions,
command receipts and private outbox payloads. It retains a scrubbed account
placeholder and redacted operation/privacy/audit receipts needed for referential
integrity. Accepted, delivered and unknown delivery outcomes retain a minimal
receipt without message payload or code, with one-way digests replacing delivery
keys and provider identifiers; an unknown send is not called recalled. No provider
reconciliation adapter reads these retained receipts. A longer reconciliation
retention purpose remains unqualified until independently reviewed.

HMAC detects modification of a present fence. It cannot detect deletion of the
entire ledger or rollback to an older correctly signed snapshot. Production
ledger-disaster recovery remains blocked without separately administered
monotonic completeness evidence and qualified key custody/backup policy. A
successful reconciliation against an empty ledger proves only what that ledger
contains; it does not certify historical completeness.

The candidate now accepts `{checkpoint, requireCheckpoint: true}` on restore.
`privacyLedgerCheckpoint` computes a canonical fence count and digest from an
authenticated snapshot; pin that result outside ledger/application backups.
Restore checks the supplied checkpoint before touching the staging database,
rejecting absent, truncated, changed or older fence sets. The default remains
available for isolated tests and is not a production qualification. Generating
the checkpoint from the same restored snapshot defeats the check. An independent
operator must still enforce the latest checkpoint, serialize deletion/restore
cutovers, and qualify checkpoint custody; this module cannot establish those.

Local tests exercise actual SQL, protected HTTP and an independent PGlite ledger;
they do not establish native login isolation or backup/restore qualification.
The native QA lane supplies separate PostgreSQL databases and actual
`pg_dump`/`pg_restore` evidence. This candidate does not provide independent
privacy/security approval or qualify live infrastructure.
