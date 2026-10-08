# Core Wallet candidate delta — 2026-10-08

The protected POST `/wallet/{id}/reveal` request/response shapes are preserved. Only an explicitly provisioned `walletVault` service option plus the encryption port enables revealing isolated fixture secrets. Normal startup still leaves the vault disabled. Wallet code creation/change remains disabled; the inherited tests require that boundary and independent sensitive-storage review is outstanding.

`010_wallet_vault.sql` adds only a tenant/version/deletion-scoped ciphertext read function. It grants no direct secret-table privilege. AES-GCM decryption binds owner and item ID; changed ciphertext, owner substitution and missing configuration fail closed. No-store HTTP responses carry the explicit reveal/copy result; idempotency receipts contain only resource, expiration and audit ID. Audit metadata and Wallet revision snapshots contain no code. Deleted/hidden items cannot replay an old reveal receipt.

Partial amount edits already preserve the declared value origin and transactional redacted revision snapshot; replay does not duplicate that adjustment. They never create savings entries or claim a verified retailer balance. The candidate FA-WALLET-06 `reason` input has no corresponding property in protected WalletPatch. The explicit reason-text persistence interface requires independent contract review. This change does not add an undocumented request field or silently reuse unrelated terms fields.

Changed implementation: application.mjs, contracts.mjs, adapters/postgres-repository.mjs; additive migration010; new wallet-vault.test.mjs. Existing tests, schemas, acceptance assertions and oracle locks are unchanged.

New cases exercise actual loopback HTTP and role-scoped SQL on disposable PGlite: anonymous/nonowner denial, explicit action/version validation, concurrent idempotent reveal, redacted receipts/audit, direct SQL denial, missing tenant/foreign owner denial, cryptographic substitution, deletion replay hiding and partial-use adjustment persistence. These are local candidate evidence, not native PostgreSQL/KMS/Safari qualification. Root integration owns bootstrap, driver bindings and native reruns.

Executed receipt: `node --test tests/wallet-vault.test.mjs` passed7/7; `npm test` passed55/55, zero skipped/cancelled/todo, 25.23seconds. This first whole-core run used core-access0.5 bootstrap; the additive test applied010 only when absent. An integrated core-access0.6 bootstrap run remains integration-owner work.

Rollback: keep `walletVault` unconfigured; revoke function execution and drop only the additive function after dependent callers are disabled. Do not delete existing Wallet rows or historical receipts. Pending: native DB migration/role tests, qualified key custody/rotation/recovery, explicit reason contract, actual Apple-device consumer integration and independent security review.
