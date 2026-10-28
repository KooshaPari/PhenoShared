# Wallet/capture candidate implementation receipt

Owner direction: continue work across the missing features and testing lanes. This is another P05 implementation increment, not a completed founder alpha or a release authorization.

## Actual new behavior

- `POST /captures/resolve`: authenticated, idempotent, encrypted manual capture persistence; protected 202 Capture response; exact original URL sealed with AES-256-GCM bound to owner and capture UUID. Stores declared selection/title/source/channel. No fetch, redirect resolution, accepted price, canonical URL or confirmed variant is fabricated. Missing key blocks the write. A resulting capture can create only an owned manual watch unless future source qualification actually confirms a variant.
- `GET /wallet`: owner-scoped, bounded pagination of actual persisted metadata. Ordinary DTOs never read the vault. `has_code` comes from metadata; masked code remains null and declared balance remains unverified.
- `POST /wallet`: creates user-declared amount/percent metadata with `code:null`, validates the protected creation schema, checks retailer identity, and writes metadata revision/audit/receipt atomically. Code creation remains disabled pending the dedicated vault.
- `PATCH /wallet/:id`: validates the fully merged Wallet DTO, value invariants and date timezone; rejects stale versions; writes versioned metadata, redacted revision and audit inside the same receipt transaction. Expiry/timezone/reminder-window changes increment schedule revision; value/terms/status/mute metadata changes and window reordering preserve it. No reminders are generated or sent yet. Explicit code changes, including removal, remain disabled.
- Cross-owner PATCH/DELETE queries actual RLS-scoped metadata and returns 404. Owned DELETE remains disabled because deletion/restore lifecycle is unbuilt. A GET item-detail endpoint was not adopted: the protected V1 API defines no such route.

Requirements: Wallet privacy/secret handling WA-05 and BK-WAL-003; account ownership BK-API-001; watch save SF-05/WL-01; capture interface source links SF-01/SF-02/SF-03/SF-04/SF-06. These links identify exercised portions, not complete requirement qualification. Source resolution, tracking and failed-source transport obligations remain open.

## Architecture, migration and confidentiality

`003_wallet_capture_access.sql` adds a capture channel column and candidate metadata permissions. No vault, account, operator, DELETE, TRUNCATE or schema-create privileges are granted. Forced inherited RLS remains active. Bootstrap consumes original SQL + 002 + 003 atomically, writes the combined access digest under `core-access-0.2`, and refuses an existing schema. This is fresh isolated bootstrap; no online or live migration was run. It is not safe to remove the additive migration file from an already migrated live database as a rollback.

The encryption adapter uses injected 32-byte material, random 12-byte nonces, 16-byte tags and resource/owner-bound authenticated context. Tests reject altered ciphertext, short tags, incorrect keys and resource substitution. Production key defaults do not exist. KMS provisioning, rotation, key loss/recovery, backup handling and independent cryptographic review remain unqualified. No real private link, coupon, login credential or encryption key was committed. The private fixture seeds synthetic Wallet records and a real encrypted test-only code; the API cannot read its secret table.

The application still uses the same repository port and tenant transaction. Ordinary Wallet projections live in the pure domain module. Full authenticated consumer UI and account onboarding are still unbuilt; these server features are not yet available in the deployed preview.

## Fresh evidence and counterexamples

- `agent-progress/runs/20261008T010428Z-methods/result.json`: inputs stable; 27 reported Node tests (including parent tests) PASS; schema PASS; mutation PASS; native PostgreSQL BLOCKED; Alumnium BLOCKED. Overall BLOCKED, no skipped-success.
- Schema: fixed-seed 25 positive + 25 negative requests across six operations, 300 actual HTTP requests total. Operations are four watch operations, encrypted manual capture creation and Wallet listing. Shape/status/content checks and no server errors pass. Random unknown IDs mostly produce 404; these are not 300 successful shopper journeys. Wallet metadata create/edit have explicit concrete HTTP/SQL tests; the schema lane does not pretend code-bearing writes are enabled.
- Mutations: valid optimistic-version bypass, receipt-replay bypass and Wallet metadata-rescheduling mutants all killed by relevant actual behavior assertions. Baseline passes. This remains targeted sensitivity, not comprehensive mutation coverage.
- `agent-progress/runs/20261008-wallet-first/result.json`: protected FA-AUTH-06 and FA-DATA-05 now PASS against actual HTTP/SQL records. Wallet inspection derives actual DB state; leak projection derives actual last response. Expected assertions remain in the original verifier.
- `agent-progress/runs/20261008-wallet-capture-protected/fast/result.json`: unfiltered PASS_LOCAL_FEEDBACK.
- `agent-progress/runs/20261008-wallet-capture-protected/full/result.json`: unfiltered FAIL because Chromium cannot launch. All other original local reference/specification/type/API suites pass. Founder-alpha result is BLOCKED: 12 passed, 0 failed, 42 blocked, 54 total. Unsupported capabilities are still unavailable, not skipped or waived.
- All 607 original delivered files are still byte-unchanged; requirements, protected contracts, oracle, locks, grader and original expectations were preserved.

Generated tests caught an implementation error: manual capture originally returned 200 while the unchanged OpenAPI requires 202. The implementation and additive test were corrected to the protected API, not vice versa. The failed diagnostic is retained in `agent-progress/runs/20261008-capture-contract-red/result.json`; it also records a schema-lane attempt to select an undefined GET item-detail operation. The corrected final lane tests only declared routes.

An initial additive test omitted required `manual_title` in a WatchCreate command, receiving a legitimate 400 rather than reaching ownership lookup. The request was corrected to `manual_title:null` so the ownership test actually exercises that boundary. No protected expectation was changed.

## Resource qualification and limits

Vercel Sandbox inventory for the known project/team returned 403 scope denial; no authenticated Vercel CLI is available. Cloud-browser access to the existing Vercel tab timed out and reset its kernel. Neither resource access nor a successful new deployment is claimed. No unchanged retry loop or permission expansion was used.

The native smoke runner `services/core/quality/native.mjs` is ready for explicitly provisioned admin/runtime connections to a fresh `shopping_home_qa_*` database and distinct `basket_qa_runtime_*` login. It refuses existing schemas, tests distinct native backend connections and concurrent HTTP replay, rollback, other-owner RLS and revocation. It does not provision a provider, create login credentials, contact production or qualify crash/restore. Actual execution is BLOCKED because those isolated connections are not available. Current PGlite tests remain single-connection SQL/RLS/HTTP evidence.

Alumnium is installed and wired but its local exploration lane lacks Chromium and an explicitly configured local model. No paid resource/model request or real notification was made. The existing cloud-browser session is not exported or reused as a framework authentication profile.

## Remaining work and rollback

Account onboarding, dedicated Wallet vault/reveal and lifecycle deletion, backups/restore, service-backed client, qualified source adapters, observation ingestion, scheduler/episodes/outbox, authorized notification delivery, Apple-device testing and the supervised alpha remain unbuilt/unqualified. CD-001/CD-002, independent oracle administration and release review remain open. Forty-two blocked alpha cases accurately retain those omissions.

No original Drop bytes, main-branch merge, production promotion or live database migration was performed. Reverting the candidate commit restores the previous offline implementation; deployed data rollback must be designed before any actual migration. Code and receipts go to the existing draft PR. Next work requires secure onboarding/provider and isolated native-runner access before an operated end-to-end claim; source and notification authority cannot be established by an AI test verdict.
