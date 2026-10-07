# Isolated-service acceptance driver — SH-DRIVER-1

## Purpose and boundary

`tools/alpha_acceptance.py` evaluates the FA-0.1.0-candidate scenarios. It does not implement the missing backend. The implementation agent supplies one driver that maps the protected actions to the actual candidate services, database, queue and test transport. Its job is transport and normalization, not to reproduce expected answers.

The expected assertions stay in the verifier process. This is separation of responsibility, not secrecy: visible tests are still visible to an agent. An independently controlled reviewer should add held-out cases and inspect the driver. A malicious driver can lie about its database; a JSON protocol alone cannot certify truthful execution.

## Release phase profile

There are 55 defined scenarios: 54 in `founder-alpha` (the default) and one separately staged V2 sidecar migration case, FA-DATA-08, in `all-planned`. The latter belongs to P10 and does not block V1. Use `--profile all-planned --packet P10` to evaluate it when that phase is implemented. Cases outside a selected phase are not counted as skipped or passed; the profile defines an explicit denominator.

## Run contract

```sh
python3 tools/alpha_acceptance.py --list --packet P05
python3 tools/alpha_acceptance.py --driver agent-progress/local/driver.json --packet P05
```

`driver.json` contains an argv array, an implementation root relative to that config (or absolute), and a mode:

```json
{"argv":["node","tests/driver.cjs"],"implementation_root":"/absolute/isolated/candidate","mode":"real_services","source_files":["tests/driver.cjs","services/api.ts"]}
```

`source_files` lists the actual driver and candidate implementation inputs relative to implementation_root; those bytes are hashed before/after the run. Reviewers must corroborate that the list covers the exercised service and its deployment/dependencies. A candidate-provided list alone is not proof of complete provenance. No actual driver config with machine-specific paths or secrets is delivered. An in-memory driver is permitted only with `mode: "in_memory"`; its result is local model evidence, not service integration. Supplying `real_services` is a declaration to corroborate, not an approval. Missing driver, missing action or unavailable reset returns BLOCKED with exit 2. Assertion or protocol failure exits 1. A complete selected pass exits 0 with `PASS_SCOPED_DRIVER`; release remains blocked.

The runner sanitizes ordinary environment inheritance and does not execute through a shell. This is **not** network/filesystem/credential isolation. Run the candidate under an independently configured sandbox, with an isolated local/test database, deterministic source transport and test email sink. No production origin, production database, real recipient, real coupon or payment instrument may be used for the synthetic corpus.

## Wire format

One UTF-8 JSON object per line. Requests have `protocol`, integer `seq`, `action`, and object `params`. Responses have the matching integer `seq`, `status: OK | NOT_IMPLEMENTED | ERROR`, and an object `result` when OK. Diagnostics go to stderr, never stdout. Request/response line limit is 1 MiB; default per-action timeout is 10 seconds. The complete driver process is terminated after the run.

Example **shape**, not a completed service:

```json
{"protocol":"SH-DRIVER-1","seq":1,"action":"request","params":{"actor":"anonymous","method":"GET","path":"/watches","body":null,"headers":{}}}
{"seq":1,"status":"OK","result":{"status":401,"body":{"error":"unauthorized"}}}
```

No expected value, case verdict or assertion list is sent to the driver. The verifier checks the actual response using bounded JSON Pointer operators: equality, one-of, absence and length. Missing is distinct from null; booleans are distinct from integer money. Unknown operators, malformed JSON, duplicate/out-of-order sequence values and non-finite values fail rather than get repaired.

## Reset and identity

Before every case, `reset` provides the synthetic `alpha_base` fixture and asks to clear external-effect counters. Create the actors, sources, exact variants, watches, Wallet records and policy state in a fresh test namespace. Resolve aliases such as `watch-a` to real generated IDs. Keep alias normalization inside the test driver; production APIs retain their real IDs.

The response must include `isolated_test_environment: true` and `external_payments_enabled: false`. Corroborate isolation outside the driver: controlled DB name/schema, sandbox egress, test-sink origin and absence of production credentials. A test driver returning those booleans without isolation is a defective test setup, not permission to continue.

Fixture counters are **deltas since reset**, not counts of fixture-seeding writes. Initial state contains two accepted observations, one per watch. A later `history_count` assertion describes the declared context's total history, while `accepted_observations_added`, request counters and mutation counters exclude fixture setup. `request` results preserve the actual HTTP status and response body. Do not convert every failure into a generic 200 result.

The fixture's `owner`, `actor` and alias fields are test-harness references, not a permission to put `owner_id` in a public API request. The source contract derives identity from authenticated sessions. The one intentionally injected `owner_id` negative case is otherwise a valid capture request; it must fail for the intended reason.

## Clock and scheduling

Use a deterministic clock injected into services. `wallet_reminders.now`, `run_due_checks.now`, and similar explicit `now` parameters advance the test clock before dispatch. An `observe` action with a later timestamp advances receipt time to at least that instant; a late historical observation never moves the service clock backward. Production clock rules are unchanged.

`run_jobs` drains currently due work until quiescent within a bounded deadline. It must not fast-forward future schedules, silently invent successful fetches or consume infinite retries. `quiet_hours` is a test preference/time control; when lifted, dispatch revalidates the actual current observation. Provider unknown outcomes remain unknown unless the test provider exposes a real status response.

For calendar-day Wallet reminders, the baseline uses 09:00 in the named timezone. The DST fixture checks the actual UTC instants on both sides of the US transition. Changing title/code metadata does not change schedule revision; expiry/timezone/windows do. Already delivered reminder windows cannot reappear just because metadata changed.

## Action groups

| Actions | Driver responsibility |
|---|---|
| `request`, `reveal`, `outbound` | Call actual candidate endpoints with the proper actor/session; preserve response status/body and attribution behavior. |
| `command`, `capture`, `wallet_edit`, `set_lifecycle`, `delete_watch`, `delete_account` | Translate into the actual application command/API. Generate unique idempotency keys when the fixture intentionally omits one; preserve explicitly supplied repeated keys. Never directly edit DB state to simulate the command's success. |
| `revoke_session`, `source_control`, `source_policy`, `set_budget`, `operating_state`, `enable_capability` | Invoke real authorization/control services through test-admin authority. No shopper role gains this power. |
| `observe`, `check_failed`, `correct_observation`, `sale_fixture` | Deliver a typed controlled source/provider input through the actual ingestion/qualification path. Do not insert pre-approved results downstream of the logic being tested. |
| `run_jobs`, `configure_checks`, `run_due_checks`, `digest`, `wallet_schedule`, `wallet_reminders` | Exercise actual scheduler, evaluator, outbox and notification logic against deterministic transport. |
| `arm_fault`, `restart`, `backup`, `restore_isolated`, `migrate` | Exercise process/transaction boundaries and actual candidate persistence. A JSON reset of a fake state map does not qualify PostgreSQL crash/restore. |
| `provider_mode` | Configure the isolated notification provider adapter to accept-and-timeout or expose status. Count actual submissions. No real email is sent in this corpus. |
| `clear_baseline`, `set_prior_stock`, `quiet_hours` | Restricted setup actions for the test namespace; use actual state versions, not public debug endpoints. |
| `inspect`, `project_response` | Read-only, deterministic projection of actual DB/event/transport/last-response state; never return expected assertions copied from the corpus. |

The precise parameter shapes and read projections are in `alpha_scenarios.json` and its generated `ALPHA_CASEBOOK.md`. Implement only the first packet's relevant actions, report the rest NOT_IMPLEMENTED, and expand the same driver rather than creating one shortcut per test ID.

## Fault and projection semantics

`before-watch-commit` terminates the worker before transaction commit; no partial note/version change is permitted. `between-episode-and-outbox` interrupts the shared transactional boundary: after recovery there can be neither an orphan episode nor an orphan outbox row. `accept_then_timeout` records one actual submission in the test provider before the caller loses the reply. Reconciliation may read provider status; it must not silently issue another send.

Database inspectors return alias-keyed state, counts and stable fields requested by the cases. `wallet_secret_fields` is derived from the actual last API response, not directly from storage. `watch_aliases` is the actual list response mapped back to fixture aliases. Detailed projection names, expected fields and scopes are enumerated in the casebook. A normalization adapter may rename state labels to the protocol vocabulary, but must not change whether an operation occurred, whether a price was verified, or whether a delivery was accepted.

## Readiness and review

The candidate acceptance set is **ready for implementer/reviewer use**, not independently approved nor executed against an actual backend here. Add scenario expectations only through the controlled behavior path. The driver itself is implementation code and must be reviewed for bypasses. A complete local run still needs independent DB/provider, actual-host, device, source-rights and operating evidence before beta.

Do not install a `/__test__/reset` or similar route in public production. Use a separate test harness process, private test-only service hooks excluded from production artifacts, or direct test fixture setup with restricted credentials. Add a negative release check proving those hooks are absent from the real application.
