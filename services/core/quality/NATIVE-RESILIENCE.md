# Native alpha process resilience

The native manifest delegates ordinary actions to the existing service driver. Reset creates a fresh loopback-only `shopping_home_qa_alpha_*` PostgreSQL database, common synthetic fixtures, and distinct generated API, worker and provider-sink logins. API/worker connections undergo the production restricted-role checks. Provider acceptance resides in a separate table accessed by its own login; no external email or provider call occurs. Credentials remain in memory and private subprocess environment, never protocol output.

Run in an isolated PostgreSQL cluster. The manifest explicitly supplies the secretless disposable CI control URL `--qa-control-url=postgres://postgres@127.0.0.1:55432/shopping_home_qa_ci`; the protected transport sanitizes inherited environment variables. The factory consumes this validated explicit option, never an ambient database URL. The CLI requires exactly one bounded argument, an explicit port, loopback host and QA database name, with no password or URL query override:

```
node --test services/core/quality/native-resilience.test.mjs
python3 tools/alpha_acceptance.py --driver services/core/quality/driver-native.json --case FA-DATA-04 --case FA-ALERT-07 --case FA-ALERT-08
```

FA-DATA-04 executes actual authenticated PATCH on a child HTTP service. Its transaction pauses after the successful application mutation but before COMMIT; the parent observes IPC acknowledgement and sends SIGKILL. Inspection reads actual persisted notes/version through the common projection.

FA-ALERT-07 invokes actual ingestion and evaluation in a restricted worker subprocess. A private transaction wrapper pauses after a successful episode INSERT, before the outbox INSERT/commit. SIGKILL interrupts the transaction, and a distinct restarted worker drains persisted jobs. Orphan projections are SQL queries.

FA-ALERT-08 executes the actual dispatcher, which durably records unknown delivery before submission. The sink commits acceptance through a separate restricted native connection; the worker then pauses before returning the acceptance reply. The parent observes that boundary and SIGKILLs it. Restart creates a distinct process; real provider-status lookup reads the sink's durable receipt. Submission count is a SQL count, not an expected constant or process-local map. No deterministic state repair occurs.

Faults are subprocess-only IPC hooks. Production entry points do not import this module; there is no public fault route. Child work and startup have bounded deadlines. A missing fault boundary, child crash, qualification failure or missing PostgreSQL stays a failure/blocker. The native lane is not PGlite evidence.

Historical boundary before migration013: FA-DATA-07 was NOT_IMPLEMENTED because account purge and restore-exclusion enforcement were absent. The current helper is described below. Existing `recovery.mjs` separately tests native WAL restart and pg_dump/restore after resource deletion; those tests do not qualify account purge or tombstone reapplication. Current receipt expectation follows actual bootstrap core-access-0.8.

Local validation: two configuration/synthetic-boundary tests passed and all new modules parsed. Native fault cases require execution in the isolated PostgreSQL CI environment; no native pass is claimed from the local environment without PostgreSQL binaries.

Manifest dry run without PostgreSQL configuration returned FAIL for all three cases at reset (`isolated_native_qa_configuration_required`), not a synthetic pass. Local receipt: `/tmp/native-alpha-configcheck/result.json`. The missing native environment is the underlying blocker; the verifier labels driver reset errors FAIL.

Observed follow-up CI 3198 passed native core/worker/recovery lanes, but all three native fault cases failed reset because the protected runner removed inherited `CORE_QA_ADMIN_DATABASE_URL`. The explicit CLI injection repairs this harness configuration defect without modifying the grader. Native fault behavior still requires fresh execution.

## Account restore candidate added after privacy implementation

FA-DATA-07 now has an actual native helper (`native-privacy.mjs`). Its backup uses pg_dump before deletion, the authenticated DELETE /me service revokes access, the dedicated privacy worker records an HMAC-verified append-only fence in a separate freshly created PostgreSQL database, then performs actual purge. pg_restore targets another fresh database. The service applies current independently persisted account exclusions BEFORE the test harness exposes restored inspection. Restored counts come from actual private tables, not expected constants. Dedicated privacy and ledger logins remain outside the general API/worker roles.

Add `--case FA-DATA-07` to the native alpha invocation. Actual native execution is still required; local embedded adversarial tests do not qualify backup transport. The helper uses pg_dump/pg_restore from the installed disposable cluster toolchain through PATH, not inherited database credentials.

This case qualifies recovery against the current separate ledger only. HMAC verification proves the integrity of fetched rows; it does not prove that no fence was omitted or that the ledger was not restored to an older valid snapshot. Production ledger disaster recovery/rollback remains BLOCKED until an independently administered monotonic checkpoint or equivalent completeness/anti-rollback mechanism is specified, implemented and tested. Losing the ledger or integrity key must fail closed. A known independent current ledger is an explicit test assumption, not a cryptographic proof of completeness.

`native-source-leases.mjs` adds genuine native worker SIGKILL after reserved and started source leases, competing worker exclusion, expired recovery, budget refund distinction, changed lease-token fencing and rejection of late completion. It uses no live source transport. Run with the same explicit --qa-control-url option.

## Native restore quarantine repair

The restore database now revokes PUBLIC CONNECT immediately after creation, before pg_restore reinstates application role grants. Only the dedicated privacy login receives CONNECT for fencing; admin tooling remains isolated. The native helper attempts an actual API-login connection before and after fence application and requires PostgreSQL SQLSTATE42501 both times. Restored API/worker connectivity remains denied after successful fencing because this harness exposes only an explicit private read-only inspection. No production exposure or native PASS is claimed until that actual test executes.

The source native addon also checks deadline fencing independently of the longer lease expiry: late reserved start must return false and persist missed/deadline_elapsed, while late started completion must reject with SOURCE_LEASE_LOST. No source-attempt observation may be inserted.
