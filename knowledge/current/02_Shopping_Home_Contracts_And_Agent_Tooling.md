# Shopping Home — current project knowledge

Distribution: **SH-KIT-2026.10.05.2**.

Private agent/project material, never a consumer deployment. This document embeds complete native source content, not summaries. The inherited SPEC-1.3.0 / DROP-1.3.0 / BC-1.0.0 component baseline is explicitly preserved. Headers naming the prior distribution inside inherited content are historical component context, not a competing active version. Current distribution and additive execution rules are controlled by `release/current.json`, root `AGENTS.md`, and AH-1.0.0. No test result is a production approval.

Use the original native files for execution. Never execute a pasted Markdown code block in place of the controlled source. All embedded sources carry hashes so a later generator can detect stale views.


## Native source: `agent/DRIVER_PROTOCOL.md`

SHA256: `efe0b92d0bca3d148c4ff9e1e0cd215a4e6157f695059a9101afa5a86bb8bc92`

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





## Native source: `agent/ALPHA_CASEBOOK.md`

SHA256: `68fb613da37ff086d8458fc6272d77922bba5fc66f25304e5a9bcb493a2974f9`

# Alpha service acceptance casebook

FA-0.1.0-candidate | 55 total candidate scenarios: 54 in the default V1 `founder-alpha` profile; FA-DATA-08 is separately staged V2 in P10 and requires `--profile all-planned`. Implementation driver absent; no executed backend result.

The machine-readable file controls exact inputs and assertions. The driver protocol explains aliases, test clock, deltas, faults and isolation. A missing action is BLOCKED, not skipped-success. The profile defines its explicit denominator.

## FA-AUTH-01 — Unauthenticated protected list is denied

Packet: P05 · Phase: V1 · Requirements: BK-API-001

Delivery state: NOT_IMPLEMENTED.

### Step 1 — request

```json
{
  "method": "GET",
  "path": "/watches",
  "actor": "anonymous",
  "body": null,
  "headers": {}
}
```

Expected:
- `/status` eq 401
- `/body/items` absent

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-AUTH-02 — Revoked session cannot read private records

Packet: P05 · Phase: V1 · Requirements: BK-API-001, SH-SEC-001

Delivery state: NOT_IMPLEMENTED.

### Step 1 — revoke_session

```json
{
  "actor": "alice"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — request

```json
{
  "method": "GET",
  "path": "/wallet",
  "actor": "alice",
  "body": null,
  "headers": {}
}
```

Expected:
- `/status` eq 401

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-AUTH-03 — Owner field cannot impersonate another principal

Packet: P05 · Phase: V1 · Requirements: BK-API-001

Delivery state: NOT_IMPLEMENTED.

### Step 1 — request

```json
{
  "method": "POST",
  "path": "/captures/resolve",
  "actor": "alice",
  "body": {
    "source_url": "https://merchant.test/item-a",
    "source_type": "retailer",
    "channel": "paste",
    "selection": {
      "quantity": 1
    },
    "owner_id": "bob"
  },
  "headers": {
    "Idempotency-Key": "fixture-step-1"
  }
}
```

Expected:
- `/status` eq 400

### Step 2 — inspect

```json
{
  "kind": "database"
}
```

Expected:
- `/captures_created` eq 0

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-AUTH-04 — Cross-owner detail read does not disclose a watch

Packet: P05 · Phase: V1 · Requirements: BK-API-001, SH-SEC-001

Delivery state: NOT_IMPLEMENTED.

### Step 1 — request

```json
{
  "method": "GET",
  "path": "/watches/@watch-a",
  "actor": "bob",
  "body": null,
  "headers": {}
}
```

Expected:
- `/status` one_of [403, 404]
- `/body/title` absent

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-AUTH-05 — Cross-owner mutation has no effect

Packet: P05 · Phase: V1 · Requirements: BK-API-001

Delivery state: NOT_IMPLEMENTED.

### Step 1 — request

```json
{
  "method": "PATCH",
  "path": "/watches/@watch-a",
  "actor": "bob",
  "body": {
    "expected_version": 1,
    "notes": "stolen"
  },
  "headers": {
    "Idempotency-Key": "cross-edit"
  }
}
```

Expected:
- `/status` one_of [403, 404]

### Step 2 — inspect

```json
{
  "kind": "watches"
}
```

Expected:
- `/watch-a/notes` eq "original"

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-AUTH-06 — Cross-owner delete cannot remove data

Packet: P05 · Phase: V1 · Requirements: BK-API-001

Delivery state: NOT_IMPLEMENTED.

### Step 1 — request

```json
{
  "method": "DELETE",
  "path": "/wallet/@wallet-a",
  "actor": "bob",
  "body": null,
  "headers": {
    "Idempotency-Key": "cross-delete",
    "If-Match": "\"1\""
  }
}
```

Expected:
- `/status` one_of [403, 404]

### Step 2 — inspect

```json
{
  "kind": "wallet"
}
```

Expected:
- `/wallet-a/amount_minor` eq 4000

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-AUTH-07 — Shopper cannot act as operator

Packet: P05 · Phase: V1 · Requirements: BK-API-002

Delivery state: NOT_IMPLEMENTED.

### Step 1 — request

```json
{
  "method": "POST",
  "path": "/admin/retailers/@retailer-a/controls",
  "actor": "alice",
  "body": {
    "action": "pause",
    "capabilities": [
      "price"
    ],
    "expected_version": 1,
    "reason": "Permission denial test",
    "qualification_ref": null
  },
  "headers": {
    "Idempotency-Key": "denied-control"
  }
}
```

Expected:
- `/status` eq 403

### Step 2 — inspect

```json
{
  "kind": "sources"
}
```

Expected:
- `/source-a/enabled` eq true

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-AUTH-08 — Private lists exclude another owner

Packet: P05 · Phase: V1 · Requirements: BK-API-001

Delivery state: NOT_IMPLEMENTED.

### Step 1 — request

```json
{
  "method": "GET",
  "path": "/watches",
  "actor": "alice",
  "body": null,
  "headers": {}
}
```

Expected:
- `/status` eq 200

### Step 2 — project_response

```json
{
  "projection": "watch_aliases"
}
```

Expected:
- `/items` eq ["watch-a"]

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-DATA-01 — Same command key and body has one effect

Packet: P05 · Phase: V1 · Requirements: SH-DAT-003

Delivery state: NOT_IMPLEMENTED.

### Step 1 — command

```json
{
  "actor": "alice",
  "idempotency_key": "k1",
  "operation": "watch.note",
  "watch": "watch-a",
  "expected_version": 1,
  "notes": "one"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — command

```json
{
  "actor": "alice",
  "idempotency_key": "k1",
  "operation": "watch.note",
  "watch": "watch-a",
  "expected_version": 1,
  "notes": "one"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — inspect

```json
{
  "kind": "database"
}
```

Expected:
- `/watch_note_mutations` eq 1

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-DATA-02 — Reusing command key with different body conflicts

Packet: P05 · Phase: V1 · Requirements: SH-DAT-003

Delivery state: NOT_IMPLEMENTED.

### Step 1 — command

```json
{
  "actor": "alice",
  "idempotency_key": "k1",
  "operation": "watch.note",
  "watch": "watch-a",
  "expected_version": 1,
  "notes": "one"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — command

```json
{
  "actor": "alice",
  "idempotency_key": "k1",
  "operation": "watch.note",
  "watch": "watch-a",
  "expected_version": 1,
  "notes": "two"
}
```

Expected:
- `/status` eq 409

### Step 3 — inspect

```json
{
  "kind": "watches"
}
```

Expected:
- `/watch-a/notes` eq "one"

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-DATA-03 — Stale version cannot overwrite a later edit

Packet: P05 · Phase: V1 · Requirements: BK-API-001, SH-DAT-003

Delivery state: NOT_IMPLEMENTED.

### Step 1 — command

```json
{
  "actor": "alice",
  "operation": "watch.note",
  "watch": "watch-a",
  "expected_version": 1,
  "notes": "new"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — command

```json
{
  "actor": "alice",
  "operation": "watch.note",
  "watch": "watch-a",
  "expected_version": 1,
  "notes": "old"
}
```

Expected:
- `/status` eq 409

### Step 3 — inspect

```json
{
  "kind": "watches"
}
```

Expected:
- `/watch-a/notes` eq "new"

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-DATA-04 — Crash before transaction commit has no partial state

Packet: P05 · Phase: V1 · Requirements: SH-DAT-005

Delivery state: NOT_IMPLEMENTED.

### Step 1 — arm_fault

```json
{
  "point": "before-watch-commit",
  "mode": "terminate-worker"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — command

```json
{
  "actor": "alice",
  "operation": "watch.note",
  "watch": "watch-a",
  "expected_version": 1,
  "notes": "new"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — restart

```json
{}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 4 — inspect

```json
{
  "kind": "watches"
}
```

Expected:
- `/watch-a/notes` eq "original"
- `/watch-a/version` eq 1

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-DATA-05 — List responses never disclose Wallet secret

Packet: P05 · Phase: V1 · Requirements: WA-05, BK-WAL-003

Delivery state: NOT_IMPLEMENTED.

### Step 1 — request

```json
{
  "method": "GET",
  "path": "/wallet",
  "actor": "alice",
  "body": null,
  "headers": {}
}
```

Expected:
- `/status` eq 200

### Step 2 — project_response

```json
{
  "projection": "wallet_secret_fields"
}
```

Expected:
- `/plaintext_codes` eq []
- `/ciphertexts` eq []

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-DATA-06 — Only owner explicitly reveals a test secret

Packet: P05 · Phase: V1 · Requirements: WA-05, BK-API-001

Delivery state: NOT_IMPLEMENTED.

### Step 1 — reveal

```json
{
  "actor": "bob",
  "wallet": "wallet-code"
}
```

Expected:
- `/status` one_of [403, 404]

### Step 2 — reveal

```json
{
  "actor": "alice",
  "wallet": "wallet-code"
}
```

Expected:
- `/status` eq 200
- `/headers/cache-control` eq "no-store"
- `/code` eq "TEST-ONLY-NOT-REDEEMABLE"

### Step 3 — inspect

```json
{
  "kind": "audit"
}
```

Expected:
- `/secret_reveals` eq 1
- `/logged_secret_values` eq []

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-DATA-07 — Deletion tombstone prevents restore resurrection

Packet: P05 · Phase: V1 · Requirements: SH-SEC-004, SH-OPS-003

Delivery state: NOT_IMPLEMENTED.

### Step 1 — backup

```json
{
  "name": "before-delete"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — delete_account

```json
{
  "actor": "alice"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — restore_isolated

```json
{
  "name": "before-delete",
  "apply_tombstones": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 4 — inspect

```json
{
  "kind": "database"
}
```

Expected:
- `/alice_visible_records` eq 0
- `/alice_secret_values` eq []

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-DATA-08 — V2 sidecar preserves local identities and historical series

Packet: P10 · Phase: V2_MIGRATION · Requirements: BK-ID-001, BK-MIG-001

Delivery state: NOT_IMPLEMENTED.

### Step 1 — migrate

```json
{
  "target": "v2_sidecar_only"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — inspect

```json
{
  "kind": "identity"
}
```

Expected:
- `/v1_watch_ids` eq ["watch-a", "watch-b"]
- `/cross_retailer_alerts` eq 0
- `/local_history_rows` eq 2

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-SOURCE-01 — A blocked source still leaves a durable save

Packet: P06 · Phase: V1 · Requirements: SF-06, SH-INT-001

Delivery state: NOT_IMPLEMENTED.

### Step 1 — capture

```json
{
  "actor": "alice",
  "url": "https://blocked.test/real-reference",
  "title": "My desired item",
  "source_response": "403"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — inspect

```json
{
  "kind": "captures"
}
```

Expected:
- `/latest/preserved` eq true
- `/latest/tracking` eq "manual_only"
- `/latest/accepted_price` eq null

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-SOURCE-02 — Creator provenance and selected variant survive resolution

Packet: P06 · Phase: V1 · Requirements: SF-02, SF-04

Delivery state: NOT_IMPLEMENTED.

### Step 1 — capture

```json
{
  "actor": "alice",
  "url": "https://creator.test/link/42",
  "resolved_url": "https://merchant.test/item?variant=42&utm_source=creator",
  "selected_variant": "42"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — inspect

```json
{
  "kind": "captures"
}
```

Expected:
- `/latest/original_url` eq "https://creator.test/link/42"
- `/latest/canonical_url` eq "https://merchant.test/item?variant=42"

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-SOURCE-03 — Wrong size cannot update selected-size history

Packet: P06 · Phase: V1 · Requirements: SF-05, PE-02

Delivery state: NOT_IMPLEMENTED.

### Step 1 — observe

```json
{
  "id": "o1",
  "watch": "watch-a",
  "price_minor": 10000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:00:00Z",
  "variant": "variant-a-M",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — inspect

```json
{
  "kind": "watches"
}
```

Expected:
- `/watch-a/last_price_minor` eq 12000

### Step 3 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/new_episode_count` eq 0

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-SOURCE-04 — Generic offer is not exact variant evidence

Packet: P06 · Phase: V1 · Requirements: SH-NET-002, PE-03

Delivery state: NOT_IMPLEMENTED.

### Step 1 — observe

```json
{
  "id": "o1",
  "watch": "watch-a",
  "price_minor": 10000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:00:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": false
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — inspect

```json
{
  "kind": "watches"
}
```

Expected:
- `/watch-a/last_price_minor` eq 12000

### Step 3 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/new_episode_count` eq 0

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-SOURCE-05 — Missing currency is never assumed USD

Packet: P06 · Phase: V1 · Requirements: PE-02

Delivery state: NOT_IMPLEMENTED.

### Step 1 — observe

```json
{
  "id": "o1",
  "watch": "watch-a",
  "price_minor": 10000,
  "currency": null,
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:00:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — inspect

```json
{
  "kind": "watches"
}
```

Expected:
- `/watch-a/last_price_minor` eq 12000

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-SOURCE-06 — Missing price cannot create a free-price alert

Packet: P06 · Phase: V1 · Requirements: SH-NET-002, PE-02

Delivery state: NOT_IMPLEMENTED.

### Step 1 — observe

```json
{
  "id": "o1",
  "watch": "watch-a",
  "price_minor": null,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:00:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — inspect

```json
{
  "kind": "watches"
}
```

Expected:
- `/watch-a/last_price_minor` eq 12000

### Step 3 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/new_episode_count` eq 0

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-SOURCE-07 — Regionalized source cannot overwrite domestic basis

Packet: P06 · Phase: V1 · Requirements: PE-02, SH-ACQ-002

Delivery state: NOT_IMPLEMENTED.

### Step 1 — observe

```json
{
  "id": "o1",
  "watch": "watch-a",
  "price_minor": 5800,
  "currency": "EUR",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:00:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "DE",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — inspect

```json
{
  "kind": "watches"
}
```

Expected:
- `/watch-a/currency` eq "USD"
- `/watch-a/last_price_minor` eq 12000

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-SOURCE-08 — Withdrawn access policy prevents a new fetch

Packet: P06 · Phase: V1 · Requirements: SH-SRC-003, PE-05

Delivery state: NOT_IMPLEMENTED.

### Step 1 — source_policy

```json
{
  "source": "source-a",
  "access": "denied"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — run_due_checks

```json
{}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — inspect

```json
{
  "kind": "transport"
}
```

Expected:
- `/source-a/request_count` eq 0

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-SOURCE-09 — Kill switch suppresses only affected source

Packet: P06 · Phase: V1 · Requirements: OP-01

Delivery state: NOT_IMPLEMENTED.

### Step 1 — source_control

```json
{
  "source": "source-a",
  "enabled": false
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — run_due_checks

```json
{}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — inspect

```json
{
  "kind": "transport"
}
```

Expected:
- `/source-a/request_count` eq 0
- `/source-b/request_count` eq 1

### Step 4 — inspect

```json
{
  "kind": "watches"
}
```

Expected:
- `/watch-a/exists` eq true

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-SOURCE-10 — Large change enters review before alert or accepted history

Packet: P06 · Phase: V1 · Requirements: PE-04

Delivery state: NOT_IMPLEMENTED.

### Step 1 — observe

```json
{
  "id": "o1",
  "watch": "watch-a",
  "price_minor": 1000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:00:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — inspect

```json
{
  "kind": "observations"
}
```

Expected:
- `/o1/decision` eq "quarantined"

### Step 3 — inspect

```json
{
  "kind": "watches"
}
```

Expected:
- `/watch-a/last_price_minor` eq 12000

### Step 4 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/new_episode_count` eq 0

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-SOURCE-11 — Correction is append-only and retains original evidence

Packet: P06 · Phase: V1 · Requirements: OP-02, SH-DAT-002

Delivery state: NOT_IMPLEMENTED.

### Step 1 — observe

```json
{
  "id": "o1",
  "watch": "watch-a",
  "price_minor": 1000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:00:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — correct_observation

```json
{
  "id": "o1",
  "actor": "operator",
  "price_minor": 11000,
  "reason": "independent fixture corroboration"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — inspect

```json
{
  "kind": "observations"
}
```

Expected:
- `/o1/price_minor` eq 1000
- `/latest/supersedes` eq "o1"

### Step 4 — inspect

```json
{
  "kind": "audit"
}
```

Expected:
- `/observation_corrections` eq 1

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-SOURCE-12 — Late observation cannot roll current price backward

Packet: P06 · Phase: V1 · Requirements: BK-ALT-002

Delivery state: NOT_IMPLEMENTED.

### Step 1 — observe

```json
{
  "id": "o1",
  "watch": "watch-a",
  "price_minor": 11000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:00:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — observe

```json
{
  "id": "o2",
  "watch": "watch-a",
  "price_minor": 9000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T16:30:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — inspect

```json
{
  "kind": "watches"
}
```

Expected:
- `/watch-a/last_price_minor` eq 11000

### Step 4 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/new_episode_count` eq 1

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-SOURCE-13 — Unchanged observations advance freshness without price events

Packet: P06 · Phase: V1 · Requirements: SH-INTEL-001, PE-03

Delivery state: NOT_IMPLEMENTED.

### Step 1 — observe

```json
{
  "id": "o1",
  "watch": "watch-a",
  "price_minor": 12000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:00:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — inspect

```json
{
  "kind": "watches"
}
```

Expected:
- `/watch-a/last_observed_at` eq "2026-10-05T17:00:00Z"

### Step 3 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/new_episode_count` eq 0

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-SOURCE-14 — Two failed due windows create stale state and suppress new alerts

Packet: P06 · Phase: V1 · Requirements: BK-OBS-001

Delivery state: NOT_IMPLEMENTED.

### Step 1 — check_failed

```json
{
  "source": "source-a",
  "window": "w1"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — check_failed

```json
{
  "source": "source-a",
  "window": "w2"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — inspect

```json
{
  "kind": "watches"
}
```

Expected:
- `/watch-a/freshness` eq "stale"

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-SOURCE-15 — Shared public work coalesces but private audiences do not

Packet: P06 · Phase: V1 · Requirements: SH-ACQ-005

Delivery state: NOT_IMPLEMENTED.

### Step 1 — configure_checks

```json
{
  "same_public_context_users": [
    "alice",
    "bob"
  ],
  "private_context_users": [
    "alice",
    "bob"
  ]
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — run_due_checks

```json
{}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — inspect

```json
{
  "kind": "transport"
}
```

Expected:
- `/public_requests` eq 1
- `/private_requests` eq 2

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-SOURCE-16 — Missed undispatched window remains in reliability denominator

Packet: P06 · Phase: V1 · Requirements: PE-01, PE-06

Delivery state: NOT_IMPLEMENTED.

### Step 1 — configure_checks

```json
{
  "due_windows": 4,
  "dispatch_limit": 3
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — run_due_checks

```json
{}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — inspect

```json
{
  "kind": "windows"
}
```

Expected:
- `/due` eq 4
- `/dispatched` eq 3
- `/missed` eq 1

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-SOURCE-17 — Exhausted budget prevents new dispatch and repeated repair

Packet: P06 · Phase: V1 · Requirements: SH-ACQ-006, SH-OPS-003

Delivery state: NOT_IMPLEMENTED.

### Step 1 — set_budget

```json
{
  "source": "source-a",
  "remaining_requests": 0
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — run_due_checks

```json
{}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — inspect

```json
{
  "kind": "transport"
}
```

Expected:
- `/source-a/request_count` eq 0

### Step 4 — inspect

```json
{
  "kind": "jobs"
}
```

Expected:
- `/source-a/state` eq "budget_deferred"

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-ALERT-01 — New lows produce two episodes from repeated prices

Packet: P07 · Phase: V1 · Requirements: BK-ALT-001, OP-04

Delivery state: NOT_IMPLEMENTED.

### Step 1 — observe

```json
{
  "id": "o1",
  "watch": "watch-a",
  "price_minor": 11000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:00:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — observe

```json
{
  "id": "o2",
  "watch": "watch-a",
  "price_minor": 11000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:01:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — observe

```json
{
  "id": "o3",
  "watch": "watch-a",
  "price_minor": 10500,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:02:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 4 — run_jobs

```json
{}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 5 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/new_episode_count` eq 2
- `/provider_submit_count` eq 2

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-ALERT-02 — Bounce to previous notified low creates no new episode

Packet: P07 · Phase: V1 · Requirements: BK-ALT-001

Delivery state: NOT_IMPLEMENTED.

### Step 1 — observe

```json
{
  "id": "o1",
  "watch": "watch-a",
  "price_minor": 10000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:00:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — observe

```json
{
  "id": "o2",
  "watch": "watch-a",
  "price_minor": 12000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:01:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — observe

```json
{
  "id": "o3",
  "watch": "watch-a",
  "price_minor": 10000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:02:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 4 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/new_episode_count` eq 1

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-ALERT-03 — First accepted price creates a baseline not a historical drop

Packet: P07 · Phase: V1 · Requirements: SH-WAT-003

Delivery state: NOT_IMPLEMENTED.

### Step 1 — clear_baseline

```json
{
  "watch": "watch-a"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — observe

```json
{
  "id": "o1",
  "watch": "watch-a",
  "price_minor": 11000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:00:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/new_episode_count` eq 0

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-ALERT-04 — Unknown-to-in-stock is not a restock event

Packet: P07 · Phase: V1 · Requirements: SF-05, SH-WAT-003

Delivery state: NOT_IMPLEMENTED.

### Step 1 — set_prior_stock

```json
{
  "watch": "watch-a",
  "stock": "unknown"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — observe

```json
{
  "id": "o1",
  "watch": "watch-a",
  "price_minor": 12000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:00:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/new_episode_count` eq 0

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-ALERT-05 — Confirmed out-to-in-stock alerts once

Packet: P07 · Phase: V1 · Requirements: SH-WAT-003, OP-04

Delivery state: NOT_IMPLEMENTED.

### Step 1 — set_prior_stock

```json
{
  "watch": "watch-a",
  "stock": "out_of_stock"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — observe

```json
{
  "id": "o1",
  "watch": "watch-a",
  "price_minor": 12000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:00:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — observe

```json
{
  "id": "o2",
  "watch": "watch-a",
  "price_minor": 12000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:01:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 4 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/new_episode_count` eq 1

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-ALERT-06 — Paused or deleted watch cannot receive a new alert

Packet: P07 · Phase: V1 · Requirements: BK-ALT-002, WL-05

Delivery state: NOT_IMPLEMENTED.

### Step 1 — set_lifecycle

```json
{
  "watch": "watch-a",
  "state": "paused"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — observe

```json
{
  "id": "o1",
  "watch": "watch-a",
  "price_minor": 11000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:00:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — delete_watch

```json
{
  "watch": "watch-a",
  "actor": "alice"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 4 — observe

```json
{
  "id": "o2",
  "watch": "watch-a",
  "price_minor": 10000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:01:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 5 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/new_episode_count` eq 0

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-ALERT-07 — Crash before outbox commit cannot leave an orphan event

Packet: P07 · Phase: V1 · Requirements: SH-WAT-007, OP-04

Delivery state: NOT_IMPLEMENTED.

### Step 1 — arm_fault

```json
{
  "point": "before-episode-outbox-commit",
  "mode": "terminate-worker"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — observe

```json
{
  "id": "o1",
  "watch": "watch-a",
  "price_minor": 11000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:00:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — restart

```json
{}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 4 — run_jobs

```json
{}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 5 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/orphan_episode_count` eq 0
- `/orphan_outbox_count` eq 0

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-ALERT-08 — Crash after provider acceptance reconciles rather than resends

Packet: P07 · Phase: V1 · Requirements: BK-ALT-003, OP-04

Delivery state: NOT_IMPLEMENTED.

### Step 1 — provider_mode

```json
{
  "accept_then_timeout": true,
  "status_lookup": "accepted"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — observe

```json
{
  "id": "o1",
  "watch": "watch-a",
  "price_minor": 11000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:00:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — run_jobs

```json
{}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 4 — restart

```json
{}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 5 — run_jobs

```json
{}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 6 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/provider_submit_count` eq 1
- `/latest_delivery_state` eq "accepted"

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-ALERT-09 — Unreconciled provider timeout remains unknown

Packet: P07 · Phase: V1 · Requirements: BK-ALT-003

Delivery state: NOT_IMPLEMENTED.

### Step 1 — provider_mode

```json
{
  "accept_then_timeout": true,
  "status_lookup": "unavailable"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — observe

```json
{
  "id": "o1",
  "watch": "watch-a",
  "price_minor": 11000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:00:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — run_jobs

```json
{}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 4 — run_jobs

```json
{}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 5 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/provider_submit_count` eq 1
- `/latest_delivery_state` eq "unknown"

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-ALERT-10 — Quiet-hour delay revalidates the qualifying price

Packet: P07 · Phase: V1 · Requirements: SH-WAT-006

Delivery state: NOT_IMPLEMENTED.

### Step 1 — quiet_hours

```json
{
  "active_now": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — observe

```json
{
  "id": "o1",
  "watch": "watch-a",
  "price_minor": 11000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:00:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — run_jobs

```json
{}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 4 — observe

```json
{
  "id": "o2",
  "watch": "watch-a",
  "price_minor": 12000,
  "currency": "USD",
  "stock": "in_stock",
  "observed_at": "2026-10-05T17:01:00Z",
  "variant": "variant-a-S",
  "source": "source-a",
  "scope": "public",
  "region": "US",
  "variant_specific": true
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 5 — quiet_hours

```json
{
  "active_now": false
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 6 — run_jobs

```json
{}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 7 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/provider_submit_count` eq 0

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-WALLET-01 — Renaming does not reissue a delivered expiry window

Packet: P07 · Phase: V1 · Requirements: WA-02, BK-WAL-002

Delivery state: NOT_IMPLEMENTED.

### Step 1 — wallet_reminders

```json
{
  "wallet": "wallet-a",
  "now": "2026-10-18T16:00:00Z"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — wallet_edit

```json
{
  "wallet": "wallet-a",
  "title": "Renamed value"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — wallet_reminders

```json
{
  "wallet": "wallet-a",
  "now": "2026-10-18T16:00:00Z"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 4 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/wallet_reminder_count` eq 1

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-WALLET-02 — Expiry edit supersedes old queued reminders

Packet: P07 · Phase: V1 · Requirements: WA-02, BK-WAL-002

Delivery state: NOT_IMPLEMENTED.

### Step 1 — wallet_schedule

```json
{
  "wallet": "wallet-a"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — wallet_edit

```json
{
  "wallet": "wallet-a",
  "expiry_date": "2026-12-01"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — run_jobs

```json
{}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 4 — inspect

```json
{
  "kind": "wallet"
}
```

Expected:
- `/wallet-a/schedule_revision` eq 2

### Step 5 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/old_schedule_dispatch_count` eq 0

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-WALLET-03 — DST uses local calendar days not fixed seconds

Packet: P07 · Phase: V1 · Requirements: BK-WAL-001, WA-02

Delivery state: NOT_IMPLEMENTED.

### Step 1 — wallet_edit

```json
{
  "wallet": "wallet-a",
  "expiry_date": "2026-11-02",
  "timezone": "America/Los_Angeles"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — wallet_schedule

```json
{
  "wallet": "wallet-a"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — inspect

```json
{
  "kind": "wallet_schedule"
}
```

Expected:
- `/window_1/at` eq "2026-11-01T17:00:00.000Z"
- `/window_3/at` eq "2026-10-30T16:00:00.000Z"

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-WALLET-04 — Late creation emits one catch-up not all expired windows

Packet: P07 · Phase: V1 · Requirements: WA-02

Delivery state: NOT_IMPLEMENTED.

### Step 1 — wallet_edit

```json
{
  "wallet": "wallet-a",
  "expiry_date": "2026-10-06"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — wallet_reminders

```json
{
  "wallet": "wallet-a",
  "now": "2026-10-05T18:00:00Z"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/wallet_reminder_count` eq 1

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-WALLET-05 — Used/archived value cannot trigger reminders

Packet: P07 · Phase: V1 · Requirements: WA-03

Delivery state: NOT_IMPLEMENTED.

### Step 1 — wallet_edit

```json
{
  "wallet": "wallet-a",
  "status": "used"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — wallet_reminders

```json
{
  "wallet": "wallet-a",
  "now": "2026-10-18T16:00:00Z"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/wallet_reminder_count` eq 0

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-WALLET-06 — Partial use preserves value origin and adjustment trail

Packet: P05 · Phase: V1 · Requirements: WA-03, BK-VAL-001

Delivery state: NOT_IMPLEMENTED.

### Step 1 — wallet_edit

```json
{
  "wallet": "wallet-a",
  "amount_minor": 2300,
  "reason": "Used 17.00"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — inspect

```json
{
  "kind": "wallet"
}
```

Expected:
- `/wallet-a/amount_minor` eq 2300
- `/wallet-a/value_origin` eq "existing_promotional_value"
- `/wallet-a/adjustments_count` eq 1

### Step 3 — inspect

```json
{
  "kind": "savings"
}
```

Expected:
- `/automatic_new_savings_minor` eq 0

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-WALLET-07 — Unknown expiry produces no fabricated countdown

Packet: P07 · Phase: V1 · Requirements: BK-WAL-001

Delivery state: NOT_IMPLEMENTED.

### Step 1 — wallet_edit

```json
{
  "wallet": "wallet-a",
  "expiry_date": null
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — wallet_schedule

```json
{
  "wallet": "wallet-a"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — inspect

```json
{
  "kind": "wallet_schedule"
}
```

Expected:
- `/jobs` eq []

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-SALE-01 — Only followed, current, qualified sale enters digest

Packet: P07 · Phase: V1 · Requirements: RS-01, RS-02, RS-04

Delivery state: NOT_IMPLEMENTED.

### Step 1 — sale_fixture

```json
{
  "id": "sale-a",
  "retailer": "retailer-a",
  "verified": true,
  "major": true,
  "expires_at": "2026-10-06T00:00:00Z"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — sale_fixture

```json
{
  "id": "sale-b",
  "retailer": "retailer-b",
  "verified": true,
  "major": true,
  "expires_at": "2026-10-06T00:00:00Z"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — digest

```json
{}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 4 — digest

```json
{}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 5 — inspect

```json
{
  "kind": "notifications"
}
```

Expected:
- `/sale_event_ids` eq ["sale-a"]
- `/sale_digest_entries` eq 1

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-SALE-02 — Unknown applicability is not an item discount

Packet: P07 · Phase: V1 · Requirements: WA-04, RS-04

Delivery state: NOT_IMPLEMENTED.

### Step 1 — sale_fixture

```json
{
  "id": "sale-a",
  "retailer": "retailer-a",
  "headline": "Up to 50% off",
  "applicability": "unknown"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — inspect

```json
{
  "kind": "watches"
}
```

Expected:
- `/watch-a/last_price_minor` eq 12000

### Step 3 — inspect

```json
{
  "kind": "savings"
}
```

Expected:
- `/automatic_new_savings_minor` eq 0

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-ROUTE-01 — Disclosed direct handoff does not fabricate attribution

Packet: P05 · Phase: V1 · Requirements: SF-07, BK-VAL-002

Delivery state: NOT_IMPLEMENTED.

### Step 1 — outbound

```json
{
  "actor": "alice",
  "watch": "watch-a",
  "chosen_route": "original-creator",
  "basket_affiliate_enabled": false
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — inspect

```json
{
  "kind": "outbound"
}
```

Expected:
- `/basket_attribution_added` eq false
- `/original_route_preserved` eq true

### Step 3 — inspect

```json
{
  "kind": "savings"
}
```

Expected:
- `/automatic_new_savings_minor` eq 0

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-OPS-01 — Funding stop preserves intent and stops new dispatch

Packet: P08 · Phase: V1 · Requirements: SH-HAND-003, SH-OPS-003

Delivery state: NOT_IMPLEMENTED.

### Step 1 — operating_state

```json
{
  "state": "funding_stopped"
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — run_due_checks

```json
{}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 3 — inspect

```json
{
  "kind": "transport"
}
```

Expected:
- `/total_requests` eq 0

### Step 4 — inspect

```json
{
  "kind": "watches"
}
```

Expected:
- `/watch-a/exists` eq true

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."

## FA-OPS-02 — Loss of operating owner cannot enable new risky capabilities

Packet: P08 · Phase: V1 · Requirements: SH-HAND-002, SH-HAND-003

Delivery state: NOT_IMPLEMENTED.

### Step 1 — operating_state

```json
{
  "owner": null
}
```

This setup/action is observed by later assertions; explicit NOT_IMPLEMENTED blocks the case.

### Step 2 — enable_capability

```json
{
  "capability": "live_sources"
}
```

Expected:
- `/allowed` eq false

### Step 3 — inspect

```json
{
  "kind": "capabilities"
}
```

Expected:
- `/purchase_execution` eq false
- `/route_protection` eq false

Independent qualification still needed: "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration."





## Native source: `agent/contract_decisions.json`

SHA256: `bba4ba90b53faa345367ff7f1125f1a8bce8c762ab46c010e0a28ed2b070929b`

`````json
{
  "scope": "Actual additive audit findings. Protected original OpenAPI remains unchanged. These are not silently accepted behavior.",
  "decisions": [
    {
      "id": "CD-001",
      "status": "UNRESOLVED",
      "requirement_ids": [
        "WL-03",
        "BK-API-001",
        "SH-DAT-006"
      ],
      "packet": "P02/P05",
      "finding": "WatchCreate and WatchPatch accept notes up to 5000 characters; Watch response declares at most 2048. Round-trip behavior above 2048 lacks a defined non-lossy contract.",
      "options": [
        "Align request and persisted/response limits at a reviewed value.",
        "Define an explicit long-note source plus shortened display field without losing the original."
      ],
      "default_while_unresolved": "Do not silently truncate. Keep ordinary <=2048-character cases usable. Hold affected long-note compatibility/release claim.",
      "required_evidence": [
        "approved interface/behavior decision",
        "boundary tests at limit-1, limit, limit+1",
        "round-trip and migration tests",
        "versioned contract and oracle update through independent review"
      ]
    },
    {
      "id": "CD-002",
      "status": "UNRESOLVED",
      "requirement_ids": [
        "SF-06",
        "WL-01",
        "BK-API-001"
      ],
      "packet": "P02/P05",
      "finding": "WatchCreate.manual_title permits 2048 characters while Watch.title permits 256. No explicit source/display split or lossless round-trip is specified.",
      "options": [
        "Review and align limits.",
        "Keep full source title with a separate explicitly bounded display title."
      ],
      "default_while_unresolved": "Do not silently discard source content or accept a response that violates its schema. Hold only the affected boundary decision.",
      "required_evidence": [
        "approved source/display semantics",
        "long Unicode title cases",
        "API response validation and source preservation"
      ]
    }
  ],
  "observed_schema_mismatches": [
    {
      "id": "CD-001",
      "input": "WatchCreate.notes",
      "input_max_length": 5000,
      "output": "Watch.notes",
      "output_max_length": 2048,
      "status": "BLOCKED_CONTRACT_DECISION"
    },
    {
      "id": "CD-001",
      "input": "WatchPatch.notes",
      "input_max_length": 5000,
      "output": "Watch.notes",
      "output_max_length": 2048,
      "status": "BLOCKED_CONTRACT_DECISION"
    },
    {
      "id": "CD-002",
      "input": "WatchCreate.manual_title",
      "input_max_length": 2048,
      "output": "Watch.title",
      "output_max_length": 256,
      "status": "BLOCKED_CONTRACT_DECISION"
    }
  ],
  "not_done": "No arbitrary choice of new numeric limit; no change to protected source specifications."
}

`````




## Native source: `specification/project_knowledge/02_Basket_Contracts_and_Reference.md`

SHA256: `664e8e4252c55b02810a8d27ee1f7f1362a963c69b0c2cca3ca37db5ab2b8e33`

# Basket — consolidated contracts and reference implementation

Document baseline: **SH-SPEC-001-R1.3.0-e0ea995088748f35**
Specification: SH-SPEC-001 Rev 1.3.0 | Source PRD: Basket V1.2 | Date: 5 October 2026

This file contains complete V1 and full-target interface namespaces, each with its schema definitions and internally resolvable references. The target API is NOT the V1 runtime; legacy `/v1` URL spelling there is API versioning, not authorization to ship those product features. The V1 release manifest controls its allowlist and operator roles.

Use native blocks for implementation; the four-backtick fences preserve exact UTF-8 source bytes. FILE-BEGIN hashes allow extraction and verification. This is not a running service. SQL has not executed against PostgreSQL; production authentication, grants, migration and concurrency tests remain required. The offline reference functions demonstrate selected rules and are not production source extractors, billing engines, encryption or durable mail delivery.

Standalone schema files and JSON/YAML duplicates are intentionally not repeated here: both OpenAPI blocks include all of their component schemas once. The engineering archive retains native standalone mirrors for developer tooling. Do not expand that archive into project uploads.

## Navigation by task

| Task | Authoritative native block |
|---|---|
| V1 release boundaries and operator roles | release/v1.manifest.json |
| V1 API and data contracts | contracts/v1/openapi.yaml |
| V1 retailer adaptation | contracts/v1/adapter.interface.ts |
| V1 relational design | db/v1/001_foundation.reference.sql |
| Additive V2 identity migration | db/v2/002_identity_bridge.reference.sql |
| Full-target APIs, not V1 endpoints | contracts/openapi.yaml |
| Full-target relational design | db/001_core.reference.sql |
| Selected offline rules | reference/basket_v1.py and reference/rules.py |



Status: complete working design plus scoped preview/reference implementation; not an operated or deployed product. This is one of exactly three generated project-knowledge files. Source originals are unchanged.


## Native source: contracts/drop/preview.openapi.json

<!-- FILE-BEGIN: contracts/drop/preview.openapi.json SHA256: 7523b91d6b47e6ae7e129d30f6e36814e744ba194b66ca6538275b5c29eb6849 -->
````json
{
  "openapi": "3.1.0",
  "info": {
    "title": "Actual owner-preview surface, NOT full V1 service",
    "version": "1.3.0"
  },
  "paths": {
    "/api/capabilities": {
      "get": {
        "operationId": "capabilities",
        "description": "Read truthful enabled flags; a configured source call is not a qualified merchant adapter.",
        "responses": {
          "200": {
            "description": "Typed result; still source-specific/unqualified",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Capabilities"
                }
              }
            }
          },
          "400": {
            "description": "Invalid input",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "503": {
            "description": "Disabled/policy/unsupported capability",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed"
          },
          "502": {
            "description": "Source unavailable, failed fetch or invalid source response; no accepted observation"
          }
        }
      }
    },
    "/api/source": {
      "get": {
        "operationId": "source",
        "description": "Fetch a known allowlisted source ID only after explicit policy/enabled configuration. Defaults503.",
        "responses": {
          "200": {
            "description": "Typed result; still source-specific/unqualified"
          },
          "400": {
            "description": "Invalid input",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "503": {
            "description": "Disabled/policy/unsupported capability",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed"
          },
          "502": {
            "description": "Source unavailable, failed fetch or invalid source response; no accepted observation"
          }
        },
        "parameters": [
          {
            "name": "id",
            "in": "query",
            "required": true,
            "schema": {
              "type": "string",
              "maxLength": 80
            }
          }
        ]
      }
    },
    "/api/resolve": {
      "post": {
        "operationId": "resolve",
        "description": "Resolve a submitted URL under explicit source policy and bounded safe-fetch rules. No headless JavaScript fallback or exact-variant claim. Defaults503.",
        "responses": {
          "200": {
            "description": "Typed result; still source-specific/unqualified"
          },
          "400": {
            "description": "Invalid input",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "503": {
            "description": "Disabled/policy/unsupported capability",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Error"
                }
              }
            }
          },
          "405": {
            "description": "Method not allowed"
          },
          "502": {
            "description": "Source unavailable, failed fetch or invalid source response; no accepted observation"
          },
          "415": {
            "description": "JSON content type required"
          }
        },
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "required": [
                  "url"
                ],
                "additionalProperties": false,
                "properties": {
                  "url": {
                    "type": "string",
                    "format": "uri",
                    "maxLength": 4096
                  }
                }
              }
            }
          }
        }
      }
    }
  },
  "components": {
    "schemas": {
      "Error": {
        "type": "object",
        "required": [
          "error"
        ],
        "properties": {
          "error": {
            "type": "string"
          },
          "message": {
            "type": "string"
          }
        },
        "additionalProperties": true
      },
      "Capabilities": {
        "type": "object",
        "required": [
          "release",
          "profile",
          "liveSourceCalls",
          "liveSourceQualification",
          "backgroundMonitoring",
          "emailDelivery",
          "accounts",
          "checkout",
          "projectUI"
        ],
        "properties": {
          "liveSourceCalls": {
            "type": "boolean"
          },
          "liveSourceQualification": {
            "type": "boolean"
          },
          "backgroundMonitoring": {
            "type": "boolean"
          },
          "emailDelivery": {
            "type": "boolean"
          },
          "accounts": {
            "type": "boolean"
          },
          "privateWalletSecretStorage": {
            "type": "boolean"
          },
          "globalSearch": {
            "type": "boolean"
          },
          "checkout": {
            "type": "boolean"
          },
          "projectUI": {
            "type": "boolean"
          },
          "release": {
            "const": "DROP-1.3.0"
          },
          "profile": {
            "const": "owner-preview"
          },
          "sourceMode": {
            "type": "string"
          }
        }
      }
    }
  }
}
````
<!-- FILE-END: contracts/drop/preview.openapi.json -->

## Native source: contracts/drop/capture-handoff.schema.json

<!-- FILE-BEGIN: contracts/drop/capture-handoff.schema.json SHA256: 4051ce7d8b2b70d14b671db0c6bf84de93b82c16f78384ea76ce9fd938b170a9 -->
````json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Untrusted reviewed extension handoff",
  "type": "object",
  "additionalProperties": false,
  "required": [
    "version",
    "url",
    "title",
    "variant",
    "source"
  ],
  "properties": {
    "version": {
      "const": 1
    },
    "url": {
      "type": "string",
      "format": "uri",
      "maxLength": 4096
    },
    "title": {
      "type": "string",
      "maxLength": 160
    },
    "variant": {
      "type": "string",
      "maxLength": 200
    },
    "source": {
      "const": "extension"
    }
  }
}
````
<!-- FILE-END: contracts/drop/capture-handoff.schema.json -->

## Native source: release/attestation.schema.json

<!-- FILE-BEGIN: release/attestation.schema.json SHA256: e2a100202feb49284cd6a8fd47b6d3a7d2eba83ddf2d19429d528fed86d51f6a -->
````json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Independent scope attestation",
  "type": "object",
  "additionalProperties": false,
  "required": [
    "key_id",
    "record",
    "signature_b64"
  ],
  "properties": {
    "key_id": {
      "type": "string",
      "minLength": 1,
      "maxLength": 100
    },
    "signature_b64": {
      "type": "string",
      "minLength": 80,
      "maxLength": 128
    },
    "record": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "scope",
        "artifact_sha256",
        "oracle_lock_sha256",
        "evidence_hashes",
        "status",
        "independent_of_implementation",
        "reviewed_at",
        "expires_at"
      ],
      "properties": {
        "scope": {
          "type": "string",
          "minLength": 1,
          "maxLength": 120
        },
        "artifact_sha256": {
          "type": "string",
          "pattern": "^[0-9a-f]{64}$"
        },
        "oracle_lock_sha256": {
          "type": "string",
          "pattern": "^[0-9a-f]{64}$"
        },
        "evidence_hashes": {
          "type": "array",
          "minItems": 1,
          "maxItems": 100,
          "items": {
            "type": "string",
            "pattern": "^[0-9a-f]{64}$"
          }
        },
        "status": {
          "const": "PASS"
        },
        "independent_of_implementation": {
          "const": true
        },
        "reviewed_at": {
          "type": "string",
          "format": "date-time"
        },
        "expires_at": {
          "type": "string",
          "format": "date-time"
        }
      }
    }
  }
}
````
<!-- FILE-END: release/attestation.schema.json -->

## Native source: release/v1.manifest.json

<!-- FILE-BEGIN: release/v1.manifest.json SHA256: f3668fa1e510db409f52e1b0a42b417f4b2e03a6f8fb14cc9f21834b497aa603 -->
````json
{
  "release": "V1",
  "source_prd": "Basket1.2",
  "spec_revision": "1.2",
  "deployed": false,
  "allowed_operations": [
    "resolveCapture",
    "getCapture",
    "createWatch",
    "listWatches",
    "getWatch",
    "updateWatch",
    "deleteWatch",
    "getWatchHistory",
    "recordOutcome",
    "listWallet",
    "createWalletItem",
    "updateWalletItem",
    "deleteWalletItem",
    "revealWalletCode",
    "listRetailers",
    "setRetailerFollow",
    "getRetailerOffers",
    "listAlerts",
    "createOutboundRoute",
    "getPreferences",
    "updatePreferences",
    "requestExport",
    "getExportStatus",
    "deleteAccount",
    "getOperation",
    "getOperatorSourceHealth",
    "setSourceControl",
    "correctObservation",
    "listOperatorReviewCases",
    "suppressSourceAlerts"
  ],
  "allowed_capabilities": [
    "home",
    "capture",
    "retailer_local_identity",
    "wishlist",
    "local_history",
    "local_watch",
    "manual_wallet",
    "wallet_reminders",
    "retailer_follow",
    "brand_watch",
    "email",
    "savings_outcome",
    "disclosed_referral",
    "privacy",
    "founder_admin"
  ],
  "denied_capabilities": [
    "cross_retailer_match",
    "all_retailer_search",
    "effective_price",
    "genie",
    "external_ai",
    "account_connections",
    "card_transactions",
    "coupon_auto_apply",
    "checkout_execute",
    "package_tracking",
    "social_sharing",
    "forecast",
    "project_collaboration",
    "project_traceability_in_shopper_ui"
  ],
  "allowed_jobs": [
    "resolve_link",
    "check_variant",
    "ingest_retailer_offers",
    "evaluate_local_alerts",
    "deliver_email",
    "send_digest",
    "schedule_wallet_reminders",
    "recheck_anomaly",
    "privacy_delete",
    "privacy_export",
    "retention_sweep"
  ],
  "cohorts": [
    "F7",
    "FS2_separately_qualified"
  ],
  "default_check_interval_hours": 24,
  "attempt_coverage_window_hours": 26,
  "stale_after_hours": 72,
  "stale_after_consecutive_failures": 2,
  "source_policy_required": true,
  "operation_roles": {
    "getOperatorSourceHealth": [
      "operator"
    ],
    "setSourceControl": [
      "operator"
    ],
    "correctObservation": [
      "operator"
    ],
    "listOperatorReviewCases": [
      "operator"
    ],
    "suppressSourceAlerts": [
      "operator"
    ]
  },
  "knowledge_file_budget": 3
}
````
<!-- FILE-END: release/v1.manifest.json -->

## Native source: contracts/v1/openapi.yaml

<!-- FILE-BEGIN: contracts/v1/openapi.yaml SHA256: 9556d147a07367fdd5e0517c8e74fb8a8eead15751ebd349d2c36e79ad4f1471 -->
````yaml
openapi: 3.1.0
info:
  title: Basket V1 release API — design contract
  version: 1.1-design
  description: Source Basket PRD V1.2. Not deployed. API release V1 forbids matching/search/Genie/card
    connections/checkout. The server derives ownership from authenticated identity.
    Cookie mutations require CSRF/origin checks; bearer clients require audience validation.
    Wallet patches validate the fully merged record before commit.
servers:
- url: https://basket-api.invalid/api
security:
- sessionCookie: []
- accessToken: []
paths:
  /captures/resolve:
    post:
      operationId: resolveCapture
      summary: Resolve capture
      x-product-release: V1
      x-source-requirements:
      - SF-01
      - SF-02
      - SF-03
      - SF-04
      - SF-06
      x-design-addition: false
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '202':
          description: Accepted asynchronous operation
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Capture'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/CaptureRequest'
  /captures/{id}:
    get:
      operationId: getCapture
      summary: Get capture
      x-product-release: V1
      x-source-requirements:
      - BK-PERF-001
      x-design-addition: true
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Capture'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /watches:
    post:
      operationId: createWatch
      summary: Create watch
      x-product-release: V1
      x-source-requirements:
      - SF-05
      - WL-01
      x-design-addition: false
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '201':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Watch'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/WatchCreate'
    get:
      operationId: listWatches
      summary: List watches
      x-product-release: V1
      x-source-requirements:
      - WL-01
      - WL-02
      x-design-addition: false
      parameters:
      - name: cursor
        in: query
        required: false
        schema:
          type: string
          minLength: 1
          maxLength: 256
      - name: limit
        in: query
        required: false
        schema:
          type: integer
          minimum: 1
          maximum: 100
          default: 50
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/WatchPage'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /watches/{id}:
    get:
      operationId: getWatch
      summary: Get watch
      x-product-release: V1
      x-source-requirements:
      - WL-01
      - BK-API-001
      x-design-addition: true
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Watch'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
    patch:
      operationId: updateWatch
      summary: Update watch
      x-product-release: V1
      x-source-requirements:
      - WL-03
      - WL-05
      x-design-addition: false
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Watch'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/WatchPatch'
    delete:
      operationId: deleteWatch
      summary: Delete watch
      x-product-release: V1
      x-source-requirements:
      - WL-05
      x-design-addition: true
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: If-Match
        in: header
        required: true
        schema:
          type: string
          pattern: ^"[1-9][0-9]*"$
      responses:
        '202':
          description: Accepted asynchronous operation
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /watches/{id}/history:
    get:
      operationId: getWatchHistory
      summary: Get watch history
      x-product-release: V1
      x-source-requirements:
      - WL-04
      x-design-addition: true
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: cursor
        in: query
        required: false
        schema:
          type: string
          minLength: 1
          maxLength: 256
      - name: limit
        in: query
        required: false
        schema:
          type: integer
          minimum: 1
          maximum: 100
          default: 50
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ObservationPage'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /watches/{id}/outcomes:
    post:
      operationId: recordOutcome
      summary: Record outcome
      x-product-release: V1
      x-source-requirements:
      - BK-VAL-001
      x-design-addition: false
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '201':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Outcome'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/OutcomeRequest'
  /wallet:
    get:
      operationId: listWallet
      summary: List wallet
      x-product-release: V1
      x-source-requirements:
      - WA-01
      - WA-05
      x-design-addition: false
      parameters:
      - name: cursor
        in: query
        required: false
        schema:
          type: string
          minLength: 1
          maxLength: 256
      - name: limit
        in: query
        required: false
        schema:
          type: integer
          minimum: 1
          maximum: 100
          default: 50
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/WalletPage'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
    post:
      operationId: createWalletItem
      summary: Create wallet item
      x-product-release: V1
      x-source-requirements:
      - WA-01
      - WA-02
      - WA-04
      - WA-05
      x-design-addition: false
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '201':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Wallet'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/WalletCreate'
  /wallet/{id}:
    patch:
      operationId: updateWalletItem
      summary: Update wallet item
      x-product-release: V1
      x-source-requirements:
      - WA-01
      - WA-03
      x-design-addition: false
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Wallet'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/WalletPatch'
    delete:
      operationId: deleteWalletItem
      summary: Delete wallet item
      x-product-release: V1
      x-source-requirements:
      - BK-WAL-003
      x-design-addition: true
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: If-Match
        in: header
        required: true
        schema:
          type: string
          pattern: ^"[1-9][0-9]*"$
      responses:
        '202':
          description: Accepted asynchronous operation
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /wallet/{id}/reveal:
    post:
      operationId: revealWalletCode
      summary: Reveal wallet code
      x-product-release: V1
      x-source-requirements:
      - WA-05
      x-design-addition: true
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/RevealedSecret'
          headers:
            Cache-Control:
              schema:
                type: string
                const: no-store
              description: Never shared-cache private value or export capability
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/RevealRequest'
  /retailers:
    get:
      operationId: listRetailers
      summary: List retailers
      x-product-release: V1
      x-source-requirements:
      - WL-06
      x-design-addition: false
      parameters:
      - name: cursor
        in: query
        required: false
        schema:
          type: string
          minLength: 1
          maxLength: 256
      - name: limit
        in: query
        required: false
        schema:
          type: integer
          minimum: 1
          maximum: 100
          default: 50
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/RetailerPage'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /retailers/{id}/follow:
    put:
      operationId: setRetailerFollow
      summary: Set retailer follow
      x-product-release: V1
      x-source-requirements:
      - WL-06
      - RS-02
      x-design-addition: false
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Retailer'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/FollowRequest'
  /retailers/{id}/offers:
    get:
      operationId: getRetailerOffers
      summary: Get retailer offers
      x-product-release: V1
      x-source-requirements:
      - RS-01
      - RS-04
      x-design-addition: true
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: cursor
        in: query
        required: false
        schema:
          type: string
          minLength: 1
          maxLength: 256
      - name: limit
        in: query
        required: false
        schema:
          type: integer
          minimum: 1
          maximum: 100
          default: 50
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/RetailerOfferPage'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /alerts:
    get:
      operationId: listAlerts
      summary: List alerts
      x-product-release: V1
      x-source-requirements:
      - OP-04
      x-design-addition: false
      parameters:
      - name: cursor
        in: query
        required: false
        schema:
          type: string
          minLength: 1
          maxLength: 256
      - name: limit
        in: query
        required: false
        schema:
          type: integer
          minimum: 1
          maximum: 100
          default: 50
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/AlertPage'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /outbound-links:
    post:
      operationId: createOutboundRoute
      summary: Create outbound route
      x-product-release: V1
      x-source-requirements:
      - SF-07
      x-design-addition: false
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '201':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/OutboundRoute'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/OutboundRequest'
  /me/preferences:
    get:
      operationId: getPreferences
      summary: Get preferences
      x-product-release: V1
      x-source-requirements:
      - WL-02
      x-design-addition: true
      parameters: []
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Preferences'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
    patch:
      operationId: updatePreferences
      summary: Update preferences
      x-product-release: V1
      x-source-requirements:
      - WL-02
      - WA-02
      x-design-addition: true
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Preferences'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/PreferencesPatch'
  /me/export:
    post:
      operationId: requestExport
      summary: Request export
      x-product-release: V1
      x-source-requirements:
      - BK-API-001
      x-design-addition: true
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '202':
          description: Accepted asynchronous operation
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
    get:
      operationId: getExportStatus
      summary: Get export status
      x-product-release: V1
      x-source-requirements:
      - BK-API-001
      x-design-addition: false
      parameters: []
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ExportStatus'
          headers:
            Cache-Control:
              schema:
                type: string
                const: no-store
              description: Never shared-cache private value or export capability
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /me:
    delete:
      operationId: deleteAccount
      summary: Delete account
      x-product-release: V1
      x-source-requirements:
      - BK-API-001
      x-design-addition: false
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: If-Match
        in: header
        required: true
        schema:
          type: string
          pattern: ^"[1-9][0-9]*"$
      responses:
        '202':
          description: Accepted asynchronous operation
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /operations/{id}:
    get:
      operationId: getOperation
      summary: Get operation
      x-product-release: V1
      x-source-requirements:
      - BK-API-001
      x-design-addition: true
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '200':
          description: Authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
  /admin/source-health:
    get:
      operationId: getOperatorSourceHealth
      summary: getOperatorSourceHealth
      description: Role and scope are checked independently from object identity.
        Redacted data only; no private wallet secret or raw creator identifiers. Every
        mutation writes an audit record before dispatch.
      x-product-release: V1
      x-source-requirements:
      - PE-06
      - OP-01
      x-design-addition: true
      x-required-role: operator
      security:
      - operatorToken: []
      parameters:
      - name: cursor
        in: query
        required: false
        schema:
          type: string
          maxLength: 256
      - name: limit
        in: query
        required: false
        schema:
          type: integer
          minimum: 1
          maximum: 100
          default: 50
      responses:
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '200':
          description: Role-authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/OperatorSourceHealthPage'
  /admin/retailers/{id}/controls:
    post:
      operationId: setSourceControl
      summary: setSourceControl
      description: Role and scope are checked independently from object identity.
        Redacted data only; no private wallet secret or raw creator identifiers. Every
        mutation writes an audit record before dispatch.
      x-product-release: V1
      x-source-requirements:
      - OP-01
      x-design-addition: true
      x-required-role: operator
      security:
      - operatorToken: []
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '202':
          description: Durable command accepted; not a completed correction or source
            qualification.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/SourceControlRequest'
  /admin/observations/{id}/corrections:
    post:
      operationId: correctObservation
      summary: correctObservation
      description: Role and scope are checked independently from object identity.
        Redacted data only; no private wallet secret or raw creator identifiers. Every
        mutation writes an audit record before dispatch.
      x-product-release: V1
      x-source-requirements:
      - OP-02
      x-design-addition: true
      x-required-role: operator
      security:
      - operatorToken: []
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '202':
          description: Durable command accepted; not a completed correction or source
            qualification.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/ObservationCorrectionRequest'
  /admin/review-cases:
    get:
      operationId: listOperatorReviewCases
      summary: listOperatorReviewCases
      description: Role and scope are checked independently from object identity.
        Redacted data only; no private wallet secret or raw creator identifiers. Every
        mutation writes an audit record before dispatch.
      x-product-release: V1
      x-source-requirements:
      - OP-03
      - OP-05
      x-design-addition: true
      x-required-role: operator
      security:
      - operatorToken: []
      parameters:
      - name: cursor
        in: query
        required: false
        schema:
          type: string
          maxLength: 256
      - name: limit
        in: query
        required: false
        schema:
          type: integer
          minimum: 1
          maximum: 100
          default: 50
      responses:
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '200':
          description: Role-authorized result
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/OperatorReviewPage'
  /admin/alerts/suppressions:
    post:
      operationId: suppressSourceAlerts
      summary: suppressSourceAlerts
      description: Role and scope are checked independently from object identity.
        Redacted data only; no private wallet secret or raw creator identifiers. Every
        mutation writes an audit record before dispatch.
      x-product-release: V1
      x-source-requirements:
      - OP-01
      - OP-04
      x-design-addition: true
      x-required-role: operator
      security:
      - operatorToken: []
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 96
      responses:
        '400':
          description: Typed failure 400; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '401':
          description: Typed failure 401; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '403':
          description: Typed failure 403; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '404':
          description: Typed failure 404; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '409':
          description: Typed failure 409; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '429':
          description: Typed failure 429; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '503':
          description: Typed failure 503; no unauthorized effect
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
        '202':
          description: Durable command accepted; not a completed correction or source
            qualification.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/AlertSuppressionRequest'
components:
  schemas:
    Money:
      type: object
      properties:
        amount_minor:
          type: integer
          minimum: 0
          maximum: 9007199254740991
        currency:
          type: string
          pattern: ^[A-Z]{3}$
      required:
      - amount_minor
      - currency
      additionalProperties: false
    Error:
      type: object
      properties:
        code:
          type: string
          enum:
          - invalid_request
          - unauthenticated
          - forbidden
          - not_found
          - conflict
          - release_disabled
          - source_blocked
          - budget_exceeded
          - rate_limited
          - internal_error
        message:
          type: string
          minLength: 1
          maxLength: 256
        request_id:
          type: string
          minLength: 1
          maxLength: 96
        retryable:
          type: boolean
        details:
          type: object
          additionalProperties:
            type: string
            minLength: 1
            maxLength: 256
      required:
      - code
      - message
      - request_id
      - retryable
      - details
      additionalProperties: false
    VariantSelection:
      type: object
      properties:
        retailer_variant_key:
          type:
          - string
          - 'null'
          maxLength: 2048
        color:
          type:
          - string
          - 'null'
          maxLength: 2048
        size:
          type:
          - string
          - 'null'
          maxLength: 2048
        size_system:
          type:
          - string
          - 'null'
          maxLength: 2048
        quantity:
          type: integer
          minimum: 1
          maximum: 10000
      required:
      - quantity
      additionalProperties: false
    CaptureRequest:
      type: object
      properties:
        source_url:
          type: string
          format: uri
          maxLength: 4096
        source_type:
          type: string
          enum:
          - retailer
          - shopmy
          - ltk
          - unknown_wrapper
        channel:
          type: string
          enum:
          - paste
          - extension
          - os_share
        selection:
          $ref: '#/components/schemas/VariantSelection'
        manual_title:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - source_url
      - source_type
      - channel
      - selection
      additionalProperties: false
    Capture:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        version:
          type: integer
          minimum: 1
        status:
          type: string
          enum:
          - received
          - resolving
          - needs_confirmation
          - preview_ready
          - manual_only
          - rejected
          - failed
        retailer_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        local_product_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        local_variant_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        title:
          type:
          - string
          - 'null'
          maxLength: 2048
        canonical_url:
          type:
          - string
          - 'null'
          maxLength: 2048
        selection:
          $ref: '#/components/schemas/VariantSelection'
        tracking_verified:
          type: boolean
        reason:
          type:
          - string
          - 'null'
          maxLength: 2048
        created_at:
          type: string
          format: date-time
      required:
      - id
      - version
      - status
      - retailer_id
      - local_product_id
      - local_variant_id
      - title
      - canonical_url
      - selection
      - tracking_verified
      - reason
      - created_at
      additionalProperties: false
    WatchRule:
      type: object
      properties:
        events:
          type: array
          items:
            type: string
            enum:
            - any_drop
            - target
            - restock
          minItems: 1
          maxItems: 3
          uniqueItems: true
        currency:
          type: string
          pattern: ^[A-Z]{3}$
        target_minor:
          type:
          - integer
          - 'null'
          minimum: 0
          maximum: 9007199254740991
        delivery:
          type: string
          enum:
          - immediate
          - digest
        restock_enabled:
          type: boolean
      required:
      - events
      - currency
      - target_minor
      - delivery
      - restock_enabled
      additionalProperties: false
      allOf:
      - if:
          properties:
            events:
              contains:
                const: target
        then:
          properties:
            target_minor:
              type: integer
              minimum: 0
              maximum: 9007199254740991
    WatchCreate:
      type: object
      properties:
        capture_id:
          type: string
          minLength: 1
          maxLength: 96
        local_variant_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        manual_title:
          type:
          - string
          - 'null'
          maxLength: 2048
        rule:
          $ref: '#/components/schemas/WatchRule'
        notes:
          type: string
          maxLength: 5000
      required:
      - capture_id
      - local_variant_id
      - manual_title
      - rule
      additionalProperties: false
    WatchPatch:
      type: object
      properties:
        expected_version:
          type: integer
          minimum: 1
        rule:
          $ref: '#/components/schemas/WatchRule'
        notes:
          type: string
          maxLength: 5000
        lifecycle:
          type: string
          enum:
          - active
          - paused
          - archived
          - bought
          - not_interested
        confirmed_variant:
          $ref: '#/components/schemas/VariantSelection'
      required:
      - expected_version
      additionalProperties: false
      minProperties: 2
    Watch:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        version:
          type: integer
          minimum: 1
        capture_id:
          type: string
          minLength: 1
          maxLength: 96
        retailer_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        local_variant_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        title:
          type: string
          minLength: 1
          maxLength: 256
        selection:
          $ref: '#/components/schemas/VariantSelection'
        rule:
          $ref: '#/components/schemas/WatchRule'
        lifecycle:
          type: string
          enum:
          - active
          - paused
          - archived
          - bought
          - not_interested
        tracking:
          type: string
          enum:
          - confirmed
          - needs_confirmation
          - manual_only
          - removed
        freshness:
          type: string
          enum:
          - fresh
          - recent
          - stale
          - unknown
        last_price:
          anyOf:
          - $ref: '#/components/schemas/Money'
          - type: 'null'
        last_observed_at:
          type:
          - string
          - 'null'
          format: date-time
        next_check_at:
          type:
          - string
          - 'null'
          format: date-time
        notes:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - id
      - version
      - capture_id
      - retailer_id
      - local_variant_id
      - title
      - selection
      - rule
      - lifecycle
      - tracking
      - freshness
      - last_price
      - last_observed_at
      - next_check_at
      - notes
      additionalProperties: false
    Observation:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        local_variant_id:
          type: string
          minLength: 1
          maxLength: 96
        check_window_id:
          type: string
          minLength: 1
          maxLength: 96
        observed_at:
          type: string
          format: date-time
        received_at:
          type: string
          format: date-time
        price:
          $ref: '#/components/schemas/Money'
        stock:
          type: string
          enum:
          - in_stock
          - out_of_stock
          - preorder
          - backorder
          - unknown
        method:
          type: string
          enum:
          - feed
          - structured_page
          - adapter
          - browser
          - manual
        confidence:
          type: string
          enum:
          - high
          - medium
          - low
        decision:
          type: string
          enum:
          - accepted
          - quarantined
          - rejected
        variant_confirmed:
          type: boolean
        context_fingerprint:
          type: string
          minLength: 1
          maxLength: 96
        evidence_ref:
          type: string
          minLength: 1
          maxLength: 96
        supersedes:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - id
      - local_variant_id
      - check_window_id
      - observed_at
      - received_at
      - price
      - stock
      - method
      - confidence
      - decision
      - variant_confirmed
      - context_fingerprint
      - evidence_ref
      - supersedes
      additionalProperties: false
    WalletExpiry:
      type: object
      properties:
        precision:
          type: string
          enum:
          - instant
          - date
          - unknown
        instant:
          type:
          - string
          - 'null'
          format: date-time
        date:
          type:
          - string
          - 'null'
          format: date
        timezone:
          type:
          - string
          - 'null'
          maxLength: 2048
        timezone_assumed:
          type: boolean
      required:
      - precision
      - instant
      - date
      - timezone
      - timezone_assumed
      additionalProperties: false
      allOf:
      - if:
          properties:
            precision:
              const: instant
        then:
          properties:
            instant:
              type: string
              format: date-time
            date:
              type: 'null'
      - if:
          properties:
            precision:
              const: date
        then:
          properties:
            date:
              type: string
              format: date
            timezone:
              type: string
              minLength: 1
              maxLength: 256
            instant:
              type: 'null'
      - if:
          properties:
            precision:
              const: unknown
        then:
          properties:
            date:
              type: 'null'
            instant:
              type: 'null'
    WalletTerms:
      type: object
      properties:
        original_text:
          type: string
          maxLength: 12000
        minimum_spend:
          anyOf:
          - $ref: '#/components/schemas/Money'
          - type: 'null'
        exclusions:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 256
          minItems: 0
          maxItems: 50
        stackability:
          type: string
          enum:
          - unknown
          - allowed
          - disallowed
          - conditional
        channel:
          type: string
          enum:
          - unknown
          - online
          - store
          - both
        redemption_notes:
          type: string
          maxLength: 5000
      required:
      - original_text
      - minimum_spend
      - exclusions
      - stackability
      - channel
      - redemption_notes
      additionalProperties: false
    WalletCreate:
      type: object
      properties:
        retailer_id:
          type: string
          minLength: 1
          maxLength: 96
        kind:
          type: string
          enum:
          - promotional_credit
          - gift_card
          - percentage_coupon
          - dollar_coupon
          - portal_credit
          - loyalty_reward
        primary_value:
          type: string
          enum:
          - amount
          - percent
          - code
        amount:
          anyOf:
          - $ref: '#/components/schemas/Money'
          - type: 'null'
        percent_bps:
          type:
          - integer
          - 'null'
          minimum: 1
          maximum: 10000
        code:
          type:
          - string
          - 'null'
          minLength: 1
          maxLength: 512
          writeOnly: true
        expiry:
          $ref: '#/components/schemas/WalletExpiry'
        terms:
          $ref: '#/components/schemas/WalletTerms'
        status:
          type: string
          enum:
          - active
          - used
          - expired
          - archived
        source:
          const: user_entered
        value_origin:
          type: string
          enum:
          - purchased_value
          - existing_promotional_value
          - future_earned_value
          - unknown
        reminder_days:
          type: array
          items:
            type: integer
            minimum: 0
            maximum: 365
          minItems: 0
          maxItems: 10
          uniqueItems: true
        muted:
          type: boolean
      required:
      - retailer_id
      - kind
      - primary_value
      - amount
      - percent_bps
      - code
      - expiry
      - terms
      - status
      - source
      - value_origin
      - reminder_days
      - muted
      additionalProperties: false
      allOf:
      - if:
          properties:
            primary_value:
              const: amount
        then:
          properties:
            amount:
              $ref: '#/components/schemas/Money'
      - if:
          properties:
            primary_value:
              const: percent
        then:
          properties:
            percent_bps:
              type: integer
              minimum: 1
              maximum: 10000
      - if:
          properties:
            primary_value:
              const: code
        then:
          properties:
            code:
              type: string
              minLength: 1
              maxLength: 512
    WalletPatch:
      type: object
      properties:
        expected_version:
          type: integer
          minimum: 1
        retailer_id:
          type: string
          minLength: 1
          maxLength: 96
        kind:
          type: string
          enum:
          - promotional_credit
          - gift_card
          - percentage_coupon
          - dollar_coupon
          - portal_credit
          - loyalty_reward
        primary_value:
          type: string
          enum:
          - amount
          - percent
          - code
        amount:
          anyOf:
          - $ref: '#/components/schemas/Money'
          - type: 'null'
        percent_bps:
          type:
          - integer
          - 'null'
          minimum: 1
          maximum: 10000
        code:
          type:
          - string
          - 'null'
          minLength: 1
          maxLength: 512
          writeOnly: true
        expiry:
          $ref: '#/components/schemas/WalletExpiry'
        terms:
          $ref: '#/components/schemas/WalletTerms'
        status:
          type: string
          enum:
          - active
          - used
          - expired
          - archived
        value_origin:
          type: string
          enum:
          - purchased_value
          - existing_promotional_value
          - future_earned_value
          - unknown
        reminder_days:
          type: array
          items:
            type: integer
            minimum: 0
            maximum: 365
          minItems: 0
          maxItems: 10
          uniqueItems: true
        muted:
          type: boolean
      required:
      - expected_version
      additionalProperties: false
      minProperties: 2
    Wallet:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        version:
          type: integer
          minimum: 1
        retailer_id:
          type: string
          minLength: 1
          maxLength: 96
        kind:
          type: string
          enum:
          - promotional_credit
          - gift_card
          - percentage_coupon
          - dollar_coupon
          - portal_credit
          - loyalty_reward
        primary_value:
          type: string
          enum:
          - amount
          - percent
          - code
        amount:
          anyOf:
          - $ref: '#/components/schemas/Money'
          - type: 'null'
        percent_bps:
          type:
          - integer
          - 'null'
          minimum: 1
          maximum: 10000
        expiry:
          $ref: '#/components/schemas/WalletExpiry'
        terms:
          $ref: '#/components/schemas/WalletTerms'
        status:
          type: string
          enum:
          - active
          - used
          - expired
          - archived
        source:
          const: user_entered
        value_origin:
          type: string
          enum:
          - purchased_value
          - existing_promotional_value
          - future_earned_value
          - unknown
        reminder_days:
          type: array
          items:
            type: integer
            minimum: 0
            maximum: 365
          minItems: 0
          maxItems: 10
          uniqueItems: true
        muted:
          type: boolean
        has_code:
          type: boolean
        masked_code:
          type:
          - string
          - 'null'
          maxLength: 2048
        balance_verified:
          const: false
        reminder_schedule_revision:
          type: integer
          minimum: 1
          description: Changes only when scheduling semantics change; metadata edits
            retain delivered windows.
      required:
      - id
      - version
      - retailer_id
      - kind
      - primary_value
      - amount
      - percent_bps
      - expiry
      - terms
      - status
      - source
      - value_origin
      - reminder_days
      - muted
      - has_code
      - masked_code
      - balance_verified
      - reminder_schedule_revision
      additionalProperties: false
    RevealRequest:
      type: object
      properties:
        expected_version:
          type: integer
          minimum: 1
        action:
          type: string
          enum:
          - reveal
          - copy
      required:
      - expected_version
      - action
      additionalProperties: false
    RevealedSecret:
      type: object
      properties:
        wallet_item_id:
          type: string
          minLength: 1
          maxLength: 96
        code:
          type: string
          minLength: 1
          maxLength: 512
        expires_at:
          type: string
          format: date-time
        audit_event_id:
          type: string
          minLength: 1
          maxLength: 96
      required:
      - wallet_item_id
      - code
      - expires_at
      - audit_event_id
      additionalProperties: false
    OutcomeRequest:
      type: object
      properties:
        kind:
          type: string
          enum:
          - bought
          - skipped
          - useful
          - not_useful
        alert_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        confirmed_price:
          anyOf:
          - $ref: '#/components/schemas/Money'
          - type: 'null'
        note:
          type: string
          maxLength: 2000
      required:
      - kind
      - alert_id
      - confirmed_price
      additionalProperties: false
    Outcome:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        watch_id:
          type: string
          minLength: 1
          maxLength: 96
        kind:
          type: string
          enum:
          - bought
          - skipped
          - useful
          - not_useful
        savings_state:
          type: string
          enum:
          - potential
          - user_confirmed
          - dismissed
          - not_applicable
        confirmed_price:
          anyOf:
          - $ref: '#/components/schemas/Money'
          - type: 'null'
        created_at:
          type: string
          format: date-time
      required:
      - id
      - watch_id
      - kind
      - savings_state
      - confirmed_price
      - created_at
      additionalProperties: false
    Retailer:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        name:
          type: string
          minLength: 1
          maxLength: 256
        cohorts:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 256
          minItems: 0
          maxItems: 10
        price_stock_status:
          type: string
          enum:
          - unassessed
          - supported
          - degraded
          - manual_only
          - blocked
        sale_status:
          type: string
          enum:
          - unassessed
          - supported
          - degraded
          - blocked
        following:
          type: boolean
        membership_declared:
          type: boolean
        card_type_declared:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - id
      - name
      - cohorts
      - price_stock_status
      - sale_status
      - following
      - membership_declared
      - card_type_declared
      additionalProperties: false
    FollowRequest:
      type: object
      properties:
        following:
          type: boolean
        sale_delivery:
          type: string
          enum:
          - digest
          - immediate
          - muted
        expected_version:
          type: integer
          minimum: 0
      required:
      - following
      - sale_delivery
      - expected_version
      additionalProperties: false
    RetailerOffer:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        retailer_id:
          type: string
          minLength: 1
          maxLength: 96
        title:
          type: string
          minLength: 1
          maxLength: 256
        terms:
          type: string
          minLength: 1
          maxLength: 256
        start_at:
          type:
          - string
          - 'null'
          format: date-time
        end_at:
          type:
          - string
          - 'null'
          format: date-time
        last_verified_at:
          type: string
          format: date-time
        state:
          type: string
          enum:
          - upcoming
          - active
          - expired
          - uncertain
        source_ref:
          type: string
          minLength: 1
          maxLength: 96
        attribution_effect:
          type: string
          enum:
          - none_known
          - link_based
          - voucher_attributable
          - unknown
        destination_id:
          type: string
          minLength: 1
          maxLength: 96
      required:
      - id
      - retailer_id
      - title
      - terms
      - start_at
      - end_at
      - last_verified_at
      - state
      - source_ref
      - attribution_effect
      - destination_id
      additionalProperties: false
    Alert:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        type:
          type: string
          enum:
          - price
          - target
          - restock
          - retailer_sale
          - wallet_expiry
        watch_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        retailer_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        wallet_item_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        reasons:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 256
          minItems: 1
          maxItems: 10
        evidence_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 96
          minItems: 0
          maxItems: 10
        created_at:
          type: string
          format: date-time
        delivery_state:
          type: string
          enum:
          - pending
          - accepted
          - delivered
          - failed
          - unknown
          - superseded
        disclosure_required:
          type: boolean
      required:
      - id
      - type
      - watch_id
      - retailer_id
      - wallet_item_id
      - reasons
      - evidence_ids
      - created_at
      - delivery_state
      - disclosure_required
      additionalProperties: false
    OutboundRequest:
      type: object
      properties:
        watch_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        offer_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        alert_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        expected_version:
          type: integer
          minimum: 1
        disclosure_version:
          type: string
          minLength: 1
          maxLength: 96
        user_gesture_id:
          type: string
          minLength: 1
          maxLength: 96
        chosen_route:
          type: string
          enum:
          - retailer
          - source_creator
          - basket_affiliate
        current_benefit_ref:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - watch_id
      - offer_id
      - alert_id
      - expected_version
      - disclosure_version
      - user_gesture_id
      - chosen_route
      - current_benefit_ref
      additionalProperties: false
    OutboundRoute:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        url:
          type: string
          format: uri
          maxLength: 4096
        affiliate_applied:
          type: boolean
        disclosure:
          type: string
          minLength: 1
          maxLength: 256
        expires_at:
          type: string
          format: date-time
        requires_user_navigation:
          const: true
      required:
      - id
      - url
      - affiliate_applied
      - disclosure
      - expires_at
      - requires_user_navigation
      additionalProperties: false
    Preferences:
      type: object
      properties:
        version:
          type: integer
          minimum: 1
        timezone:
          type: string
          minLength: 1
          maxLength: 256
        locale:
          type: string
          minLength: 1
          maxLength: 256
        wishlist_sort:
          type: string
          enum:
          - recent
          - verified_drop
          - target_distance
          - retailer
          - stale
        email_enabled:
          type: boolean
        digest_local_hour:
          type: integer
          minimum: 0
          maximum: 23
        quiet_hours_start:
          type:
          - integer
          - 'null'
          minimum: 0
          maximum: 23
        quiet_hours_end:
          type:
          - integer
          - 'null'
          minimum: 0
          maximum: 23
      required:
      - version
      - timezone
      - locale
      - wishlist_sort
      - email_enabled
      - digest_local_hour
      - quiet_hours_start
      - quiet_hours_end
      additionalProperties: false
    PreferencesPatch:
      type: object
      properties:
        expected_version:
          type: integer
          minimum: 1
        timezone:
          type: string
          minLength: 1
          maxLength: 256
        locale:
          type: string
          minLength: 1
          maxLength: 256
        wishlist_sort:
          type: string
          enum:
          - recent
          - verified_drop
          - target_distance
          - retailer
          - stale
        email_enabled:
          type: boolean
        digest_local_hour:
          type: integer
          minimum: 0
          maximum: 23
        quiet_hours_start:
          type:
          - integer
          - 'null'
          minimum: 0
          maximum: 23
        quiet_hours_end:
          type:
          - integer
          - 'null'
          minimum: 0
          maximum: 23
      required:
      - expected_version
      additionalProperties: false
      minProperties: 2
    Operation:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        status:
          type: string
          enum:
          - accepted
          - running
          - succeeded
          - partial
          - blocked
          - failed
          - canceled
          - outcome_unknown
        reason:
          type:
          - string
          - 'null'
          maxLength: 2048
        created_at:
          type: string
          format: date-time
      required:
      - id
      - status
      - reason
      - created_at
      additionalProperties: false
    DeleteRequest:
      type: object
      properties:
        expected_version:
          type: integer
          minimum: 1
      required:
      - expected_version
      additionalProperties: false
    ExportStatus:
      type: object
      properties:
        status:
          type: string
          enum:
          - not_requested
          - pending
          - ready
          - expired
          - failed
        operation_id:
          type:
          - string
          - 'null'
          maxLength: 2048
        download_url:
          type:
          - string
          - 'null'
          maxLength: 2048
        expires_at:
          type:
          - string
          - 'null'
          format: date-time
      required:
      - status
      - operation_id
      - download_url
      - expires_at
      additionalProperties: false
    WatchPage:
      type: object
      properties:
        items:
          type: array
          items:
            $ref: '#/components/schemas/Watch'
          minItems: 0
          maxItems: 100
        next_cursor:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - items
      - next_cursor
      additionalProperties: false
    WalletPage:
      type: object
      properties:
        items:
          type: array
          items:
            $ref: '#/components/schemas/Wallet'
          minItems: 0
          maxItems: 100
        next_cursor:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - items
      - next_cursor
      additionalProperties: false
    AlertPage:
      type: object
      properties:
        items:
          type: array
          items:
            $ref: '#/components/schemas/Alert'
          minItems: 0
          maxItems: 100
        next_cursor:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - items
      - next_cursor
      additionalProperties: false
    RetailerPage:
      type: object
      properties:
        items:
          type: array
          items:
            $ref: '#/components/schemas/Retailer'
          minItems: 0
          maxItems: 100
        next_cursor:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - items
      - next_cursor
      additionalProperties: false
    RetailerOfferPage:
      type: object
      properties:
        items:
          type: array
          items:
            $ref: '#/components/schemas/RetailerOffer'
          minItems: 0
          maxItems: 100
        next_cursor:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - items
      - next_cursor
      additionalProperties: false
    ObservationPage:
      type: object
      properties:
        items:
          type: array
          items:
            $ref: '#/components/schemas/Observation'
          minItems: 0
          maxItems: 100
        next_cursor:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - items
      - next_cursor
      additionalProperties: false
    OperatorSourceHealth:
      type: object
      properties:
        retailer_id:
          type: string
          minLength: 1
          maxLength: 96
        capability:
          type: string
          enum:
          - price
          - stock
          - sales
          - alerts
        status:
          type: string
          enum:
          - unassessed
          - supported
          - degraded
          - paused
          - blocked
        due_windows:
          type: integer
          minimum: 0
        attempted_windows:
          type: integer
          minimum: 0
        accepted_windows:
          type: integer
          minimum: 0
        blocked_windows:
          type: integer
          minimum: 0
        quarantined_windows:
          type: integer
          minimum: 0
        stale_contexts:
          type: integer
          minimum: 0
        last_accepted_at:
          type:
          - string
          - 'null'
          format: date-time
        as_of:
          type: string
          format: date-time
        revision:
          type: integer
          minimum: 1
      required:
      - retailer_id
      - capability
      - status
      - due_windows
      - attempted_windows
      - accepted_windows
      - blocked_windows
      - quarantined_windows
      - stale_contexts
      - last_accepted_at
      - as_of
      - revision
      additionalProperties: false
    OperatorSourceHealthPage:
      type: object
      properties:
        items:
          type: array
          maxItems: 100
          items:
            $ref: '#/components/schemas/OperatorSourceHealth'
        next_cursor:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - items
      - next_cursor
      additionalProperties: false
    SourceControlRequest:
      type: object
      properties:
        action:
          type: string
          enum:
          - pause
          - resume
        capabilities:
          type: array
          minItems: 1
          uniqueItems: true
          items:
            type: string
            enum:
            - price
            - stock
            - sales
            - alerts
        expected_version:
          type: integer
          minimum: 1
        reason:
          type: string
          minLength: 10
          maxLength: 1000
        qualification_ref:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - action
      - capabilities
      - expected_version
      - reason
      - qualification_ref
      additionalProperties: false
      allOf:
      - if:
          properties:
            action:
              const: resume
        then:
          properties:
            qualification_ref:
              type: string
              minLength: 1
              maxLength: 96
    ObservationCorrectionRequest:
      type: object
      properties:
        action:
          type: string
          enum:
          - invalidate
          - replace
        expected_context_version:
          type: integer
          minimum: 1
        reason:
          type: string
          minLength: 10
          maxLength: 1000
        evidence_ref:
          type: string
          minLength: 1
          maxLength: 96
        replacement:
          oneOf:
          - type: 'null'
          - type: object
            properties:
              price:
                $ref: '#/components/schemas/Money'
              stock:
                type: string
                enum:
                - in_stock
                - out_of_stock
                - preorder
                - backorder
                - unknown
              observed_at:
                type: string
                format: date-time
              local_variant_id:
                type: string
                minLength: 1
                maxLength: 96
            required:
            - price
            - stock
            - observed_at
            - local_variant_id
            additionalProperties: false
      required:
      - action
      - expected_context_version
      - reason
      - evidence_ref
      - replacement
      additionalProperties: false
      allOf:
      - if:
          properties:
            action:
              const: replace
        then:
          properties:
            replacement:
              type: object
        else:
          properties:
            replacement:
              type: 'null'
    OperatorReviewCase:
      type: object
      properties:
        id:
          type: string
          minLength: 1
          maxLength: 96
        retailer_id:
          type: string
          minLength: 1
          maxLength: 96
        kind:
          type: string
          enum:
          - extraction
          - variant
          - promotion
          - delivery
          - privacy
          - source_access
        status:
          type: string
          enum:
          - open
          - investigating
          - blocked
          - resolved
        summary_redacted:
          type: string
          maxLength: 1000
        opened_at:
          type: string
          format: date-time
        updated_at:
          type: string
          format: date-time
      required:
      - id
      - retailer_id
      - kind
      - status
      - summary_redacted
      - opened_at
      - updated_at
      additionalProperties: false
    OperatorReviewPage:
      type: object
      properties:
        items:
          type: array
          maxItems: 100
          items:
            $ref: '#/components/schemas/OperatorReviewCase'
        next_cursor:
          type:
          - string
          - 'null'
          maxLength: 2048
      required:
      - items
      - next_cursor
      additionalProperties: false
    AlertSuppressionRequest:
      type: object
      properties:
        retailer_id:
          type: string
          minLength: 1
          maxLength: 96
        event_types:
          type: array
          minItems: 1
          uniqueItems: true
          items:
            type: string
            enum:
            - price_drop
            - target
            - restock
            - retailer_sale
        reason:
          type: string
          minLength: 10
          maxLength: 1000
        expected_policy_version:
          type: integer
          minimum: 1
        until:
          type: string
          format: date-time
      required:
      - retailer_id
      - event_types
      - reason
      - expected_policy_version
      - until
      additionalProperties: false
  securitySchemes:
    sessionCookie:
      type: apiKey
      in: cookie
      name: basket_session
    accessToken:
      type: http
      scheme: bearer
    operatorToken:
      type: http
      scheme: bearer
      description: Operator session issued after separate role authorization; enforce
        role and scope server-side. A shopper accessToken is insufficient.
````
<!-- FILE-END: contracts/v1/openapi.yaml -->

## Native source: contracts/v1/adapter.interface.ts

<!-- FILE-BEGIN: contracts/v1/adapter.interface.ts SHA256: cb2846cc365581e3ffa6de4619490153d5e1ac641d58a7a0a4b8adc11cddda97 -->
````typescript
/** Basket V1 contract only: no network, secrets or production implementation. */
export type Capability = 'price' | 'stock' | 'promotions' | 'capture';
export type Quality = 'high' | 'medium' | 'low';
export interface CaptureContext {
  readonly retailerId: string;
  readonly selectedVariant: Readonly<Record<string, string>>;
  readonly publicAudience: boolean;
  readonly market: string;
  readonly policyVersion: string;
}
export interface PermittedDocument {
  readonly url: string;
  readonly body: string;
  readonly contentType: string;
  readonly capturedAt: string;
  readonly evidenceRef: string;
}
export interface ObservationDraft {
  readonly retailerId: string;
  readonly retailerProductKey: string;
  readonly retailerVariantKey: string | null;
  readonly selection: Readonly<Record<string, string>>;
  readonly priceMinor: number | null;
  readonly currency: string | null;
  readonly stock: 'in_stock' | 'out_of_stock' | 'preorder' | 'backorder' | 'unknown';
  readonly assertions: readonly {field: string; sourceLocation: string; rawValue: string}[];
}
export type ValidationResult =
  | { readonly accepted: true; readonly quality: Quality; readonly reasons: readonly string[] }
  | { readonly accepted: false; readonly reasons: readonly string[]; readonly needs: 'recheck' | 'variant' | 'review' };
export interface RetailerAdapter {
  readonly id: string;
  readonly revision: string;
  canHandle(url: URL): boolean;
  canonicalize(url: URL, capture: CaptureContext): {url: URL; preservedSelection: Readonly<Record<string,string>>};
  extract(document: PermittedDocument, context: CaptureContext): ObservationDraft;
  validate(draft: ObservationDraft, context: CaptureContext): ValidationResult;
  healthCheck(): {capabilities: readonly Capability[]; fixtureRevision: string; exclusions: readonly string[]};
}
// Network access, redirect execution, rights, KMS, retries, budgets, publication,
// confidence policy and rollout remain the acquisition service's responsibilities.
````
<!-- FILE-END: contracts/v1/adapter.interface.ts -->

## Native source: db/v1/001_foundation.reference.sql

<!-- FILE-BEGIN: db/v1/001_foundation.reference.sql SHA256: 05303ecbde72b7be0fca015aae649c989eb49e862da32f3dcaf4d7eaed22aad2 -->
````sql
-- Basket V1 reference bootstrap. NOT EXECUTED OR MIGRATION-QUALIFIED.
-- Alternative to ../001_core.reference.sql, NOT its successor. Run only in a new
-- disposable qualification database after review. Application roles/grants, KMS,
-- auth/session setup, partitioning and online deployment remain implementation work.
BEGIN;
CREATE SCHEMA basket_v1;
SET search_path = basket_v1, public;
CREATE TABLE account (
 id uuid PRIMARY KEY, email_ciphertext bytea NOT NULL, timezone text NOT NULL,
 locale text NOT NULL DEFAULT 'en-US', version bigint NOT NULL DEFAULT 1 CHECK(version>0),
 state text NOT NULL CHECK(state IN ('active','deleting','deleted')), created_at timestamptz NOT NULL
);
CREATE TABLE retailer (
 id uuid PRIMARY KEY, name text NOT NULL, candidate_domains jsonb NOT NULL,
 price_stock_status text NOT NULL CHECK(price_stock_status IN ('unassessed','supported','degraded','manual_only','blocked')),
 sale_status text NOT NULL, policy_version text, qualification_ref text, version bigint NOT NULL CHECK(version>0)
);
CREATE TABLE source_policy (
 id uuid PRIMARY KEY, retailer_id uuid NOT NULL REFERENCES retailer,
 version bigint NOT NULL CHECK(version>0), methods jsonb NOT NULL, permitted_uses jsonb NOT NULL,
 retention_days integer NOT NULL CHECK(retention_days>=0), expires_at timestamptz,
 authority_ref text NOT NULL, UNIQUE(retailer_id,version)
);
CREATE TABLE retailer_product (
 id uuid PRIMARY KEY, retailer_id uuid NOT NULL REFERENCES retailer,
 retailer_product_key text NOT NULL, canonical_url text NOT NULL, title text NOT NULL,
 brand text, identifier_assertions jsonb NOT NULL DEFAULT '[]', version bigint NOT NULL CHECK(version>0),
 UNIQUE(retailer_id,retailer_product_key), UNIQUE(id,retailer_id)
);
-- No global product key, GTIN uniqueness or cross-retailer identity assignment in V1.
CREATE TABLE retailer_variant (
 id uuid PRIMARY KEY, retailer_id uuid NOT NULL, product_id uuid NOT NULL,
 normalized_variant_key text NOT NULL, raw_selection jsonb NOT NULL,
 normalized_selection jsonb NOT NULL, variant_url text, version bigint NOT NULL CHECK(version>0),
 FOREIGN KEY(product_id,retailer_id) REFERENCES retailer_product(id,retailer_id),
 UNIQUE(product_id,normalized_variant_key), UNIQUE(id,retailer_id)
);
CREATE TABLE capture (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account,
 original_url_ciphertext bytea NOT NULL, source_type text NOT NULL,
 sanitized_hops jsonb NOT NULL DEFAULT '[]', status text NOT NULL,
 selected_variant jsonb NOT NULL, local_variant_id uuid REFERENCES retailer_variant,
 manual_title text, failure_code text, version bigint NOT NULL CHECK(version>0),
 created_at timestamptz NOT NULL, UNIQUE(id,owner_id)
);
CREATE TABLE watch (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account,
 capture_id uuid NOT NULL, local_variant_id uuid REFERENCES retailer_variant,
 rule jsonb NOT NULL, rule_version bigint NOT NULL CHECK(rule_version>0),
 lifecycle text NOT NULL CHECK(lifecycle IN ('active','paused','archived','bought','not_interested','deleted')),
 tracking text NOT NULL CHECK(tracking IN ('confirmed','needs_confirmation','manual_only','removed')),
 baseline_minor bigint CHECK(baseline_minor>=0), alert_floor_minor bigint CHECK(alert_floor_minor>=0),
 currency char(3) NOT NULL CHECK(currency ~ '^[A-Z]{3}$'), notes text,
 version bigint NOT NULL CHECK(version>0), created_at timestamptz NOT NULL,
 FOREIGN KEY(capture_id,owner_id) REFERENCES capture(id,owner_id), UNIQUE(id,owner_id),
 CHECK(tracking<>'confirmed' OR local_variant_id IS NOT NULL)
);
CREATE UNIQUE INDEX active_local_watch_unique ON watch(owner_id,local_variant_id)
 WHERE local_variant_id IS NOT NULL AND lifecycle IN ('active','paused');
CREATE TABLE check_window (
 id uuid PRIMARY KEY, local_variant_id uuid NOT NULL REFERENCES retailer_variant,
 context_fingerprint text NOT NULL, due_at timestamptz NOT NULL, deadline_at timestamptz NOT NULL,
 status text NOT NULL CHECK(status IN ('due','leased','succeeded','failed','blocked','missed')),
 policy_id uuid NOT NULL REFERENCES source_policy, attempt_count integer NOT NULL DEFAULT 0 CHECK(attempt_count>=0),
 UNIQUE(local_variant_id,context_fingerprint,due_at), CHECK(deadline_at>=due_at)
);
CREATE TABLE check_attempt (
 id uuid PRIMARY KEY, window_id uuid NOT NULL REFERENCES check_window,
 attempt_number integer NOT NULL CHECK(attempt_number>0), started_at timestamptz NOT NULL,
 completed_at timestamptz, method text NOT NULL, result text NOT NULL,
 error_code text, evidence_ref text, cost_units jsonb NOT NULL DEFAULT '{}',
 UNIQUE(window_id,attempt_number)
);
CREATE TABLE observation (
 id uuid PRIMARY KEY, local_variant_id uuid NOT NULL REFERENCES retailer_variant,
 window_id uuid REFERENCES check_window, attempt_id uuid REFERENCES check_attempt,
 observed_at timestamptz NOT NULL, received_at timestamptz NOT NULL,
 price_minor bigint CHECK(price_minor>=0), currency char(3) CHECK(currency ~ '^[A-Z]{3}$'),
 stock text NOT NULL CHECK(stock IN ('in_stock','out_of_stock','preorder','backorder','unknown')),
 method text NOT NULL, quality_class text NOT NULL CHECK(quality_class IN ('high','medium','low')),
 decision text NOT NULL CHECK(decision IN ('accepted','quarantined','rejected')),
 variant_confirmed boolean NOT NULL, context_fingerprint text NOT NULL,
 extractor_version text NOT NULL, policy_id uuid NOT NULL REFERENCES source_policy,
 audience text NOT NULL CHECK(audience IN ('public','private')),
 owner_id uuid REFERENCES account, evidence_ref text NOT NULL, supersedes uuid REFERENCES observation,
 receipt_key text NOT NULL UNIQUE,
 CHECK(audience<>'private' OR owner_id IS NOT NULL),
 CHECK(decision<>'accepted' OR (price_minor IS NOT NULL AND currency IS NOT NULL AND variant_confirmed))
);
CREATE INDEX observation_history ON observation(local_variant_id,observed_at DESC);
CREATE TABLE source_health (
 local_variant_id uuid PRIMARY KEY REFERENCES retailer_variant,
 last_accepted_observation uuid REFERENCES observation, last_success_at timestamptz,
 consecutive_failures integer NOT NULL DEFAULT 0 CHECK(consecutive_failures>=0), version bigint NOT NULL
);
CREATE TABLE alert_episode (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account,
 watch_id uuid, rule_version bigint, type text NOT NULL, event_key text NOT NULL,
 evidence_ids jsonb NOT NULL, reasons jsonb NOT NULL, created_at timestamptz NOT NULL,
 FOREIGN KEY(watch_id,owner_id) REFERENCES watch(id,owner_id),
 UNIQUE(owner_id,event_key), UNIQUE(id,owner_id)
);
CREATE TABLE notification_outbox (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account,
 episode_id uuid NOT NULL, channel text NOT NULL, delivery_key text NOT NULL UNIQUE,
 state text NOT NULL CHECK(state IN ('pending','accepted','delivered','failed','unknown','superseded')),
 next_attempt_at timestamptz, provider_message_id text, attempts integer NOT NULL DEFAULT 0 CHECK(attempts>=0),
 redacted_payload jsonb NOT NULL, FOREIGN KEY(episode_id,owner_id) REFERENCES alert_episode(id,owner_id)
);
CREATE TABLE wallet_item (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account, retailer_id uuid NOT NULL REFERENCES retailer,
 kind text NOT NULL, primary_value text NOT NULL CHECK(primary_value IN ('amount','percent','code')),
 amount_minor bigint CHECK(amount_minor>=0), currency char(3) CHECK(currency ~ '^[A-Z]{3}$'),
 percent_bps integer CHECK(percent_bps BETWEEN 1 AND 10000), has_code boolean NOT NULL,
 expiry_precision text NOT NULL CHECK(expiry_precision IN ('instant','date','unknown')),
 expiry_instant timestamptz, expiry_date date, expiry_timezone text, timezone_assumed boolean NOT NULL,
 terms jsonb NOT NULL, status text NOT NULL CHECK(status IN ('active','used','expired','archived')),
 source text NOT NULL CHECK(source='user_entered'), value_origin text NOT NULL,
 reminder_days jsonb NOT NULL, muted boolean NOT NULL, version bigint NOT NULL CHECK(version>0),
 reminder_schedule_revision bigint NOT NULL DEFAULT 1 CHECK(reminder_schedule_revision>0),
 created_at timestamptz NOT NULL, UNIQUE(id,owner_id),
 CHECK(primary_value<>'amount' OR (amount_minor IS NOT NULL AND currency IS NOT NULL)),
 CHECK(primary_value<>'percent' OR percent_bps IS NOT NULL),
 CHECK(primary_value<>'code' OR has_code),
 CHECK((expiry_precision='unknown' AND expiry_instant IS NULL AND expiry_date IS NULL)
 OR (expiry_precision='instant' AND expiry_instant IS NOT NULL AND expiry_date IS NULL)
 OR (expiry_precision='date' AND expiry_date IS NOT NULL AND expiry_timezone IS NOT NULL AND expiry_instant IS NULL))
);
-- Wallet code never appears in wallet_item or ordinary DTOs. Dedicated vault service only.
CREATE TABLE wallet_secret (
 wallet_item_id uuid PRIMARY KEY, owner_id uuid NOT NULL, ciphertext bytea NOT NULL,
 kms_key_version text NOT NULL, masked_suffix text, version bigint NOT NULL CHECK(version>0),
 FOREIGN KEY(wallet_item_id,owner_id) REFERENCES wallet_item(id,owner_id) ON DELETE CASCADE
);
CREATE TABLE wallet_revision (
 id uuid PRIMARY KEY, wallet_item_id uuid NOT NULL, owner_id uuid NOT NULL,
 version bigint NOT NULL, redacted_snapshot jsonb NOT NULL, changed_at timestamptz NOT NULL,
 FOREIGN KEY(wallet_item_id,owner_id) REFERENCES wallet_item(id,owner_id) ON DELETE CASCADE,
 UNIQUE(wallet_item_id,version)
);
CREATE TABLE wallet_reminder (
 id uuid PRIMARY KEY, wallet_item_id uuid NOT NULL, owner_id uuid NOT NULL,
 item_version bigint NOT NULL, schedule_revision bigint NOT NULL CHECK(schedule_revision>0), window_days integer NOT NULL CHECK(window_days>=0),
 channel text NOT NULL, reminder_at timestamptz NOT NULL, state text NOT NULL,
 dedup_key text NOT NULL UNIQUE, episode_id uuid REFERENCES alert_episode,
 FOREIGN KEY(wallet_item_id,owner_id) REFERENCES wallet_item(id,owner_id) ON DELETE CASCADE,
 UNIQUE(wallet_item_id,schedule_revision,window_days,channel)
);
-- Metadata-only edits increment item_version but preserve the schedule revision and sent windows.
CREATE TABLE retailer_follow (
 owner_id uuid NOT NULL REFERENCES account, retailer_id uuid NOT NULL REFERENCES retailer,
 following boolean NOT NULL, sale_delivery text NOT NULL, membership_declared boolean NOT NULL,
 card_type_declared text, version bigint NOT NULL CHECK(version>=0), PRIMARY KEY(owner_id,retailer_id)
);
CREATE TABLE retailer_offer (
 id uuid PRIMARY KEY, retailer_id uuid NOT NULL REFERENCES retailer, logical_event_key text NOT NULL,
 title text NOT NULL, original_terms text NOT NULL, start_at timestamptz, end_at timestamptz,
 regions jsonb NOT NULL, attribution_effect text NOT NULL, destination_ref text NOT NULL,
 last_verified_at timestamptz NOT NULL, state text NOT NULL, UNIQUE(retailer_id,logical_event_key),
 CHECK(end_at IS NULL OR start_at IS NULL OR end_at>=start_at)
);
CREATE TABLE offer_source_assertion (
 id uuid PRIMARY KEY, retailer_offer_id uuid NOT NULL REFERENCES retailer_offer,
 source_id text NOT NULL, source_offer_id text NOT NULL, source_revision text NOT NULL,
 policy_id uuid NOT NULL REFERENCES source_policy, payload jsonb NOT NULL,
 UNIQUE(source_id,source_offer_id,source_revision)
);
CREATE TABLE outcome (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account, watch_id uuid NOT NULL,
 alert_id uuid, kind text NOT NULL, confirmed_price_minor bigint CHECK(confirmed_price_minor>=0),
 currency char(3), created_at timestamptz NOT NULL,
 FOREIGN KEY(watch_id,owner_id) REFERENCES watch(id,owner_id),
 FOREIGN KEY(alert_id,owner_id) REFERENCES alert_episode(id,owner_id), UNIQUE(id,owner_id)
);
CREATE TABLE savings_entry (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account, outcome_id uuid NOT NULL,
 baseline_ref text NOT NULL, baseline_minor bigint, action_minor bigint, currency char(3),
 state text NOT NULL CHECK(state IN ('potential','user_confirmed','dismissed')),
 value_origin_ref text, created_at timestamptz NOT NULL,
 FOREIGN KEY(outcome_id,owner_id) REFERENCES outcome(id,owner_id)
);
CREATE TABLE outbound_action (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account, request_hash text NOT NULL,
 idempotency_key text NOT NULL, disclosure_version text NOT NULL, user_gesture_id text NOT NULL,
 benefit_ref text, agreement_ref text, affiliate_applied boolean NOT NULL,
 destination_ref text NOT NULL, route_kind text NOT NULL, created_at timestamptz NOT NULL,
 UNIQUE(owner_id,idempotency_key), CHECK(NOT affiliate_applied OR (benefit_ref IS NOT NULL AND agreement_ref IS NOT NULL))
);
CREATE TABLE operation (
 id uuid PRIMARY KEY, owner_id uuid REFERENCES account, type text NOT NULL, state text NOT NULL,
 request_hash text NOT NULL, idempotency_key text NOT NULL, result_ref text,
 created_at timestamptz NOT NULL, UNIQUE(owner_id,type,idempotency_key)
);
CREATE TABLE user_preferences (
 owner_id uuid PRIMARY KEY REFERENCES account, settings jsonb NOT NULL, version bigint NOT NULL CHECK(version>0)
);
-- Operator tables are not exposed to ordinary account clients. Production role grants
-- and integration tests remain required; no anonymous/direct database access is assumed.
CREATE TABLE operator_grant (
 actor_id uuid NOT NULL REFERENCES account, role text NOT NULL,
 expires_at timestamptz, granted_by uuid NOT NULL REFERENCES account,
 PRIMARY KEY(actor_id,role)
);
CREATE TABLE source_control (
 retailer_id uuid NOT NULL REFERENCES retailer, capability text NOT NULL,
 paused boolean NOT NULL, version bigint NOT NULL CHECK(version>0),
 reason text NOT NULL, qualification_ref text, changed_by uuid NOT NULL REFERENCES account,
 changed_at timestamptz NOT NULL, PRIMARY KEY(retailer_id,capability)
);
CREATE TABLE operator_review_case (
 id uuid PRIMARY KEY, retailer_id uuid REFERENCES retailer,
 kind text NOT NULL, state text NOT NULL, summary_redacted text NOT NULL,
 assigned_actor uuid REFERENCES account, opened_at timestamptz NOT NULL, updated_at timestamptz NOT NULL
);
CREATE TABLE alert_suppression (
 id uuid PRIMARY KEY, retailer_id uuid NOT NULL REFERENCES retailer,
 event_types jsonb NOT NULL, reason text NOT NULL, until_at timestamptz NOT NULL,
 policy_version bigint NOT NULL CHECK(policy_version>0), created_by uuid NOT NULL REFERENCES account,
 created_at timestamptz NOT NULL, CHECK(until_at>created_at)
);
CREATE TABLE audit_event (
 id uuid PRIMARY KEY, actor_id uuid, subject_owner_id uuid, action text NOT NULL,
 resource_ref text NOT NULL, reason text, redacted_metadata jsonb NOT NULL, occurred_at timestamptz NOT NULL
);
CREATE TABLE privacy_request (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES account, kind text NOT NULL,
 status text NOT NULL, manifest jsonb NOT NULL, requested_at timestamptz NOT NULL
);
CREATE TABLE deletion_tombstone (
 id uuid PRIMARY KEY, pseudonymous_subject_ref text NOT NULL, scope text NOT NULL,
 effective_at timestamptz NOT NULL, restore_enforcement_ref text NOT NULL
);
CREATE TABLE job (
 id uuid PRIMARY KEY, operation text NOT NULL, work_key text NOT NULL UNIQUE,
 redacted_input jsonb NOT NULL, state text NOT NULL, due_at timestamptz NOT NULL,
 lease_owner text, lease_until timestamptz, attempts integer NOT NULL CHECK(attempts>=0),
 budget_ref text NOT NULL, release_manifest_hash text NOT NULL
);
CREATE FUNCTION immutable_observation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Observation updates forbidden; append a correction receipt'; END $$;
CREATE TRIGGER observation_no_update BEFORE UPDATE ON observation
 FOR EACH ROW EXECUTE FUNCTION immutable_observation();
-- SELECT/DELETE retention authority must be configured separately. Application roles
-- must NOT be schema owners or BYPASSRLS; workers require purpose-limited roles.
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['capture','watch','alert_episode','notification_outbox','wallet_item',
 'wallet_secret','wallet_revision','wallet_reminder','retailer_follow','outcome','savings_entry',
 'outbound_action','operation','user_preferences','privacy_request'] LOOP
  EXECUTE format('ALTER TABLE basket_v1.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE basket_v1.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY owner_isolation ON basket_v1.%I USING (owner_id = nullif(current_setting(''app.user_id'',true),'''')::uuid) WITH CHECK (owner_id = nullif(current_setting(''app.user_id'',true),'''')::uuid)',t);
 END LOOP;
END $$;
REVOKE ALL ON ALL TABLES IN SCHEMA basket_v1 FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA basket_v1 FROM PUBLIC;
COMMIT;
````
<!-- FILE-END: db/v1/001_foundation.reference.sql -->

## Native source: db/v2/002_identity_bridge.reference.sql

<!-- FILE-BEGIN: db/v2/002_identity_bridge.reference.sql SHA256: 5e3894d0ae6ba7a8c9f9c635deac09a71919da66c08977c397b272228410c9c7 -->
````sql
-- Basket V2 additive identity bridge. NOT EXECUTED.
-- Requires reviewed V1 bootstrap, NOT the legacy full-target DDL.
-- Run only in Q-V2 or approved V2; no hidden V1 clustering.
BEGIN;
CREATE SCHEMA basket_v2;
CREATE TABLE basket_v2.product_model (
 id uuid PRIMARY KEY, brand text, model_key text NOT NULL, category_profile_version text NOT NULL,
 identity_attributes jsonb NOT NULL, version bigint NOT NULL CHECK(version>0)
);
CREATE TABLE basket_v2.canonical_variant (
 id uuid PRIMARY KEY, model_id uuid NOT NULL REFERENCES basket_v2.product_model,
 valid_configuration jsonb NOT NULL, variant_key text NOT NULL,
 UNIQUE(model_id,variant_key)
);
CREATE TABLE basket_v2.variant_assignment (
 id uuid PRIMARY KEY, local_variant_id uuid NOT NULL REFERENCES basket_v1.retailer_variant,
 canonical_variant_id uuid NOT NULL REFERENCES basket_v2.canonical_variant,
 valid_from timestamptz NOT NULL, valid_to timestamptz, evidence_refs jsonb NOT NULL,
 resolver_version text NOT NULL, decision_actor text NOT NULL, supersedes uuid,
 CHECK(valid_to IS NULL OR valid_to>valid_from)
);
CREATE UNIQUE INDEX one_current_assignment ON basket_v2.variant_assignment(local_variant_id)
 WHERE valid_to IS NULL;
CREATE TABLE basket_v2.matched_watch (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL REFERENCES basket_v1.account,
 local_watch_id uuid NOT NULL, canonical_variant_id uuid NOT NULL REFERENCES basket_v2.canonical_variant,
 activation_at timestamptz NOT NULL, explicit_consent_ref text NOT NULL,
 baseline_evidence jsonb NOT NULL, rule_version bigint NOT NULL CHECK(rule_version>0),
 FOREIGN KEY(local_watch_id,owner_id) REFERENCES basket_v1.watch(id,owner_id)
);
ALTER TABLE basket_v2.matched_watch ENABLE ROW LEVEL SECURITY;
ALTER TABLE basket_v2.matched_watch FORCE ROW LEVEL SECURITY;
CREATE POLICY matched_owner ON basket_v2.matched_watch
 USING(owner_id=nullif(current_setting('app.user_id',true),'')::uuid)
 WITH CHECK(owner_id=nullif(current_setting('app.user_id',true),'')::uuid);
REVOKE ALL ON ALL TABLES IN SCHEMA basket_v2 FROM PUBLIC;
COMMIT;
-- No UPDATE to basket_v1.observation/watch IDs. Rollback disables V2 dispatch and
-- drops/rebuilds V2 projections only after retaining assignment/audit evidence.
````
<!-- FILE-END: db/v2/002_identity_bridge.reference.sql -->

## Native source: contracts/openapi.yaml

<!-- FILE-BEGIN: contracts/openapi.yaml SHA256: 577a599dd99864a4dc6196220f3c82aaa8c460131abca03b8b005744db5035eb -->
````yaml
openapi: 3.1.0
info:
  title: Basket — Full-target interface inventory (NOT V1 runtime)
  version: 1.1-design
  description: Target reference only. V1 runtime is contracts/v1/openapi.json. /v1
    here is legacy API versioning, not the Basket product release.
servers:
- url: https://api.shopping-home.invalid
security:
- oauth: []
paths:
  /v1/intakes:
    post:
      operationId: createIntake
      summary: createIntake
      security:
      - oauth:
        - workspace:write
      responses:
        '202':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/IntakeRequest'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/operations/{id}:
    get:
      operationId: getOperation
      summary: getOperation
      security:
      - oauth:
        - workspace:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 160
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/search:
    post:
      operationId: search
      summary: search
      security:
      - {}
      - oauth:
        - commerce:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/SearchResponse'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      description: Anonymous access is limited to public permitted data. Personal
        benefits, private quotes and protected resources still require matching authorization.
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/SearchIntent'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/products/{id}:
    get:
      operationId: getProduct
      summary: getProduct
      security:
      - {}
      - oauth:
        - commerce:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Product'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      description: Anonymous access is limited to public permitted data. Personal
        benefits, private quotes and protected resources still require matching authorization.
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 160
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/products/{id}/offers:
    get:
      operationId: getProductOffers
      summary: getProductOffers
      security:
      - {}
      - oauth:
        - commerce:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/OfferSummary'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      description: Anonymous access is limited to public permitted data. Personal
        benefits, private quotes and protected resources still require matching authorization.
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 160
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/quotes:
    post:
      operationId: createQuote
      summary: createQuote
      security:
      - {}
      - oauth:
        - commerce:read
      responses:
        '201':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Quote'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      description: Anonymous access is limited to public permitted data. Personal
        benefits, private quotes and protected resources still require matching authorization.
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/QuoteRequest'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/quotes/{id}:
    get:
      operationId: getQuote
      summary: getQuote
      security:
      - {}
      - oauth:
        - commerce:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Quote'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      description: Anonymous access is limited to public permitted data. Personal
        benefits, private quotes and protected resources still require matching authorization.
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 160
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/baskets/plan:
    post:
      operationId: planBasket
      summary: planBasket
      security:
      - oauth:
        - workspace:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/BasketPlan'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/BasketPlanRequest'
      x-capability-gated: true
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/saves:
    post:
      operationId: createSave
      summary: createSave
      security:
      - oauth:
        - workspace:write
      responses:
        '201':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/SavedItem'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/SaveRequest'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/projects:
    post:
      operationId: createProject
      summary: createProject
      security:
      - oauth:
        - workspace:write
      responses:
        '201':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Project'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/ProjectRequest'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/projects/{id}:
    patch:
      operationId: updateProject
      summary: updateProject
      security:
      - oauth:
        - workspace:write
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Project'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 160
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/ProjectUpdate'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/watches:
    post:
      operationId: createWatch
      summary: createWatch
      security:
      - oauth:
        - workspace:write
      responses:
        '201':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/WatchRule'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/WatchCreate'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/watches/{id}:
    patch:
      operationId: updateWatch
      summary: updateWatch
      security:
      - oauth:
        - workspace:write
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/WatchRule'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 160
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/WatchUpdate'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/changes:
    get:
      operationId: getChanges
      summary: getChanges
      security:
      - oauth:
        - workspace:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ChangeFeed'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/products/{id}/history:
    get:
      operationId: getHistory
      summary: getHistory
      security:
      - {}
      - oauth:
        - commerce:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/History'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      description: Anonymous access is limited to public permitted data. Personal
        benefits, private quotes and protected resources still require matching authorization.
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 160
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/forecasts:
    post:
      operationId: createForecast
      summary: createForecast
      security:
      - {}
      - oauth:
        - commerce:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Forecast'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      description: Anonymous access is limited to public permitted data. Personal
        benefits, private quotes and protected resources still require matching authorization.
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/ForecastRequest'
      x-capability-gated: true
      x-product-release: EXT-INTELLIGENCE
      x-v1-runtime-enabled: false
  /v1/referrals:
    post:
      operationId: createReferral
      summary: createReferral
      security:
      - {}
      - oauth:
        - commerce:read
      responses:
        '201':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Referral'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      description: Anonymous access is limited to public permitted data. Personal
        benefits, private quotes and protected resources still require matching authorization.
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/ReferralRequest'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/orders/{id}:
    get:
      operationId: getOrder
      summary: getOrder
      security:
      - oauth:
        - workspace:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Order'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 160
      x-product-release: EXT-EXECUTION
      x-v1-runtime-enabled: false
  /v1/purchase-intents:
    post:
      operationId: createPurchaseIntent
      summary: createPurchaseIntent
      security:
      - oauth:
        - purchase:prepare
      responses:
        '201':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/PurchaseIntent'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/PurchaseIntentRequest'
      x-capability-gated: true
      x-product-release: EXT-EXECUTION
      x-v1-runtime-enabled: false
  /v1/approvals:
    post:
      operationId: createApproval
      summary: createApproval
      security:
      - oauth:
        - purchase:execute
      responses:
        '201':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Approval'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/ApprovalRequest'
      x-capability-gated: true
      x-product-release: EXT-EXECUTION
      x-v1-runtime-enabled: false
  /v1/purchase-intents/{id}/execute:
    post:
      operationId: executePurchase
      summary: executePurchase
      security:
      - oauth:
        - purchase:execute
      responses:
        '202':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: id
        in: path
        required: true
        schema:
          type: string
          minLength: 1
          maxLength: 160
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/ExecuteRequest'
      x-capability-gated: true
      x-product-release: EXT-EXECUTION
      x-v1-runtime-enabled: false
  /v1/capabilities:
    get:
      operationId: getCapabilities
      summary: getCapabilities
      security:
      - {}
      - oauth:
        - commerce:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Capabilities'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      description: Anonymous access is limited to public permitted data. Personal
        benefits, private quotes and protected resources still require matching authorization.
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/privacy-requests:
    post:
      operationId: createPrivacyRequest
      summary: createPrivacyRequest
      security:
      - oauth:
        - privacy:manage
      responses:
        '202':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Operation'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
        description: Scoped to authenticated principal and operation; changed payload
          with same key conflicts.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/PrivacyRequest'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/source-health:
    get:
      operationId: getSourceHealth
      summary: getSourceHealth
      security:
      - oauth:
        - operations:read
      responses:
        '200':
          description: Typed result; inspect business state and coverage.
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/SourceHealth'
        default:
          description: Typed failure; no success implied.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
      x-product-release: V2 or separately qualified extension
      x-v1-runtime-enabled: false
  /v1/routes/evaluate:
    post:
      operationId: evaluateRoutes
      summary: Evaluate normalized purchase routes and return a compressed decision
        set
      parameters:
      - name: Idempotency-Key
        in: header
        required: true
        schema:
          type: string
          minLength: 8
          maxLength: 200
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/RouteEvaluationRequest'
      responses:
        '200':
          description: Normalized route evaluation
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/RouteEvaluation'
        '400':
          description: Invalid or unsupported route request
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Error'
components:
  schemas:
    Money:
      type: object
      additionalProperties: false
      properties:
        amount_minor:
          type: integer
          minimum: 0
        currency:
          type: string
          pattern: ^[A-Z]{3}$
      required:
      - amount_minor
      - currency
    SourcePolicy:
      type: object
      additionalProperties: false
      properties:
        policy_id:
          type: string
          minLength: 1
          maxLength: 160
        version:
          type: integer
          minimum: 1
        source_id:
          type: string
          minLength: 1
          maxLength: 160
        starts_at:
          type: string
          format: date-time
        valid_until:
          type: string
          format: date-time
        audience:
          type: string
          enum:
          - public
          - user
          - workspace
        allowed_methods:
          type: array
          items:
            type: string
            enum:
            - feed
            - api
            - http
            - browser
            - user_capture
        allowed_uses:
          type: array
          items:
            type: string
            enum:
            - acquire
            - display
            - history
            - export
            - train
        field_allowlist:
          type: array
          items:
            type: string
            minLength: 1
        retention_days:
          type: integer
          minimum: 0
        approval_reference:
          type: string
          minLength: 1
          maxLength: 160
        status:
          type: string
          enum:
          - active
          - expired
          - withdrawn
          - unresolved
      required:
      - policy_id
      - version
      - source_id
      - starts_at
      - valid_until
      - audience
      - allowed_methods
      - allowed_uses
      - field_allowlist
      - retention_days
      - approval_reference
      - status
    Observation:
      type: object
      additionalProperties: false
      properties:
        observation_id:
          type: string
          minLength: 1
          maxLength: 160
        offer_id:
          type: string
          minLength: 1
          maxLength: 160
        source_id:
          type: string
          minLength: 1
          maxLength: 160
        policy_id:
          type: string
          minLength: 1
          maxLength: 160
        policy_version:
          type: integer
          minimum: 1
        source_event_key:
          type: string
          minLength: 1
          maxLength: 160
        observed_at:
          type: string
          format: date-time
        received_at:
          type: string
          format: date-time
        extractor_version:
          type: string
          minLength: 1
          maxLength: 160
        audience:
          type: string
          enum:
          - public
          - user
          - workspace
        owner_id:
          type:
          - string
          - 'null'
        variant_id:
          type:
          - string
          - 'null'
        seller_id:
          type: string
          minLength: 1
          maxLength: 160
        currency:
          type: string
          pattern: ^[A-Z]{3}$
        unit_price_minor:
          type:
          - integer
          - 'null'
          minimum: 0
        availability:
          type: string
          enum:
          - in_stock
          - out_of_stock
          - preorder
          - backorder
          - unknown
        quantity_basis:
          type: integer
          minimum: 1
        evidence_refs:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        conflicts:
          type: array
          items:
            type: string
        workspace_id:
          type:
          - string
          - 'null'
      required:
      - observation_id
      - offer_id
      - source_id
      - policy_id
      - policy_version
      - source_event_key
      - observed_at
      - received_at
      - extractor_version
      - audience
      - owner_id
      - variant_id
      - seller_id
      - currency
      - unit_price_minor
      - availability
      - quantity_basis
      - evidence_refs
      - conflicts
      - workspace_id
      description: An immutable observation. Null is unknown, never zero. Audience-specific
        ownership is enforced by service logic.
      allOf:
      - if:
          properties:
            audience:
              const: user
        then:
          properties:
            owner_id:
              type: string
              minLength: 1
      - if:
          properties:
            audience:
              const: workspace
        then:
          properties:
            workspace_id:
              type: string
              minLength: 1
    QuoteComponent:
      type: object
      additionalProperties: false
      properties:
        kind:
          type: string
          enum:
          - item
          - discount
          - shipping
          - fee
          - tax
          - cashback
          - tender
          - points
        amount_minor:
          type:
          - integer
          - 'null'
        currency:
          type: string
          pattern: ^[A-Z]{3}$
        certainty:
          type: string
          enum:
          - verified
          - estimated
          - conditional
          - unknown
        evidence_refs:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        description:
          type: string
          maxLength: 500
      required:
      - kind
      - amount_minor
      - currency
      - certainty
      - evidence_refs
      - description
    Quote:
      type: object
      additionalProperties: false
      properties:
        quote_id:
          type: string
          minLength: 1
          maxLength: 160
        quote_hash:
          type: string
          minLength: 1
          maxLength: 160
        offer_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
          minItems: 1
        variant_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
          minItems: 1
        seller_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
          minItems: 1
        currency:
          type: string
          pattern: ^[A-Z]{3}$
        cash_due_minor:
          type:
          - integer
          - 'null'
          minimum: 0
        conditional_return_minor:
          type: integer
          minimum: 0
        completeness:
          type: string
          enum:
          - complete
          - estimated
          - incomplete
        components:
          type: array
          items:
            $ref: '#/components/schemas/QuoteComponent'
          minItems: 1
        created_at:
          type: string
          format: date-time
        expires_at:
          type: string
          format: date-time
        calculation_version:
          type: string
          minLength: 1
          maxLength: 160
        audience:
          type: string
          enum:
          - public
          - user
          - workspace
        owner_id:
          type:
          - string
          - 'null'
        unknown_fields:
          type: array
          items:
            type: string
        conditions:
          type: array
          items:
            type: string
        lines:
          type: array
          minItems: 1
          items:
            $ref: '#/components/schemas/QuoteLine'
        workspace_id:
          type:
          - string
          - 'null'
      required:
      - quote_id
      - quote_hash
      - offer_ids
      - variant_ids
      - seller_ids
      - currency
      - cash_due_minor
      - conditional_return_minor
      - completeness
      - components
      - created_at
      - expires_at
      - calculation_version
      - audience
      - owner_id
      - unknown_fields
      - conditions
      - lines
      - workspace_id
      allOf:
      - if:
          properties:
            audience:
              const: user
        then:
          properties:
            owner_id:
              type: string
              minLength: 1
      - if:
          properties:
            audience:
              const: workspace
        then:
          properties:
            workspace_id:
              type: string
              minLength: 1
    WatchRule:
      type: object
      additionalProperties: false
      properties:
        watch_id:
          type: string
          minLength: 1
          maxLength: 160
        version:
          type: integer
          minimum: 1
        owner_id:
          type: string
          minLength: 1
          maxLength: 160
        target_type:
          type: string
          enum:
          - variant
          - variant_set
          - offer
          - search
          - basket
          - store
          - promotion
        target_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
          minItems: 1
        price_basis:
          type: string
          enum:
          - item
          - cash_due
          - economic_conditional
        currency:
          type: string
          pattern: ^[A-Z]{3}$
        region:
          type: string
          minLength: 1
        state:
          type: string
          enum:
          - DRAFT
          - NEEDS_INPUT
          - ACTIVE
          - DEGRADED
          - VERIFYING
          - TRIGGERED
          - NOTIFIED
          - DELIVERY_FAILED
          - PAUSED
          - EXPIRED
          - CLOSED
        expires_at:
          type: string
          format: date-time
        rearm_after_nonqualifying:
          type: boolean
        channel_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        quiet_hours_timezone:
          type: string
          minLength: 1
        predicate:
          $ref: '#/components/schemas/Predicate'
      required:
      - watch_id
      - version
      - owner_id
      - target_type
      - target_ids
      - price_basis
      - currency
      - region
      - state
      - expires_at
      - rearm_after_nonqualifying
      - channel_ids
      - quiet_hours_timezone
      - predicate
    IdentityDecision:
      type: object
      additionalProperties: false
      properties:
        decision_id:
          type: string
          minLength: 1
          maxLength: 160
        listing_id:
          type: string
          minLength: 1
          maxLength: 160
        candidate_variant_id:
          type:
          - string
          - 'null'
        relation:
          type: string
          enum:
          - same_variant
          - same_model
          - different
          - substitute
          - unresolved
          - rejected
        hard_conflicts:
          type: array
          items:
            type: string
        evidence_refs:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        rule_version:
          type: string
          minLength: 1
          maxLength: 160
        reviewer_id:
          type:
          - string
          - 'null'
        supersedes_id:
          type:
          - string
          - 'null'
        decided_at:
          type: string
          format: date-time
      required:
      - decision_id
      - listing_id
      - candidate_variant_id
      - relation
      - hard_conflicts
      - evidence_refs
      - rule_version
      - reviewer_id
      - supersedes_id
      - decided_at
    Operation:
      type: object
      additionalProperties: false
      properties:
        operation_id:
          type: string
          minLength: 1
          maxLength: 160
        state:
          type: string
          enum:
          - ACCEPTED
          - RUNNING
          - SUCCEEDED
          - PARTIAL
          - BLOCKED
          - FAILED
          - CANCELED
          - OUTCOME_UNKNOWN
        stage:
          type: string
        resource_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        evidence_refs:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        failure_code:
          type:
          - string
          - 'null'
        retry_safe:
          type: boolean
        version:
          type: integer
          minimum: 1
        updated_at:
          type: string
          format: date-time
      required:
      - operation_id
      - state
      - stage
      - resource_ids
      - evidence_refs
      - failure_code
      - retry_safe
      - version
      - updated_at
    Error:
      type: object
      additionalProperties: false
      properties:
        code:
          type: string
          enum:
          - INVALID_INPUT
          - UNAUTHORIZED
          - FORBIDDEN
          - NOT_FOUND
          - CONFLICT
          - UNSUPPORTED_CAPABILITY
          - SOURCE_POLICY_DENIED
          - QUOTE_EXPIRED
          - BUDGET_EXHAUSTED
          - DEPENDENCY_UNAVAILABLE
        message:
          type: string
        operation_id:
          type:
          - string
          - 'null'
        retry_safe:
          type: boolean
      required:
      - code
      - message
      - operation_id
      - retry_safe
    IntakeRequest:
      type: object
      additionalProperties: false
      properties:
        url:
          type: string
          format: uri
          maxLength: 8192
        kind:
          type: string
          enum:
          - listing
          - store
          - unknown
        save:
          type: boolean
        collection_id:
          type:
          - string
          - 'null'
        region:
          type: string
          minLength: 1
      required:
      - url
      - kind
      - save
      - region
    SearchIntent:
      type: object
      additionalProperties: false
      properties:
        text:
          type: string
          maxLength: 2000
        category:
          type:
          - string
          - 'null'
        identifiers:
          type: array
          items:
            type: string
        required_attributes:
          type: object
          additionalProperties:
            type:
            - string
            - number
            - boolean
        preferred_attributes:
          type: object
          additionalProperties:
            type:
            - string
            - number
            - boolean
        price_basis:
          type: string
          enum:
          - item
          - cash_due
          - economic_conditional
        budget:
          $ref: '#/components/schemas/Money'
        region:
          type: string
        condition:
          type: string
          enum:
          - new
          - used
          - refurbished
          - any
        excluded_sellers:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        delivery_before:
          type: string
          format: date-time
        allow_discovery:
          type: boolean
      required:
      - text
      - required_attributes
      - price_basis
      - region
      - condition
      - allow_discovery
    Product:
      type: object
      additionalProperties: false
      properties:
        product_id:
          type: string
          minLength: 1
          maxLength: 160
        model_id:
          type: string
          minLength: 1
          maxLength: 160
        title:
          type: string
        kind:
          type: string
          enum:
          - model
          - variant
          - bundle
          - unique_item
        attributes:
          type: object
          additionalProperties:
            type:
            - string
            - number
            - boolean
            - 'null'
        variant_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        version:
          type: integer
          minimum: 1
        evidence_refs:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
      required:
      - product_id
      - model_id
      - title
      - kind
      - attributes
      - variant_ids
      - version
      - evidence_refs
    OfferSummary:
      type: object
      additionalProperties: false
      properties:
        offer_id:
          type: string
          minLength: 1
          maxLength: 160
        variant_id:
          type: string
          minLength: 1
          maxLength: 160
        seller_id:
          type: string
          minLength: 1
          maxLength: 160
        source_id:
          type: string
          minLength: 1
          maxLength: 160
        url:
          type: string
          format: uri
        price:
          $ref: '#/components/schemas/Money'
        availability:
          type: string
          enum:
          - in_stock
          - out_of_stock
          - preorder
          - backorder
          - unknown
        observed_at:
          type: string
          format: date-time
        exact_match:
          type: boolean
        unknown_fields:
          type: array
          items:
            type: string
      required:
      - offer_id
      - variant_id
      - seller_id
      - source_id
      - url
      - availability
      - observed_at
      - exact_match
      - unknown_fields
    SearchResponse:
      type: object
      additionalProperties: false
      properties:
        products:
          type: array
          items:
            $ref: '#/components/schemas/Product'
        offers:
          type: array
          items:
            $ref: '#/components/schemas/OfferSummary'
        coverage_note:
          type: string
        ranking_policy_version:
          type: string
          minLength: 1
          maxLength: 160
        discovery_operation_id:
          type:
          - string
          - 'null'
        cursor:
          type:
          - string
          - 'null'
      required:
      - products
      - offers
      - coverage_note
      - ranking_policy_version
      - discovery_operation_id
      - cursor
    QuoteRequest:
      type: object
      additionalProperties: false
      properties:
        region:
          type: string
        entitlement_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        price_basis:
          type: string
          enum:
          - cash_due
          - economic_conditional
        lines:
          type: array
          minItems: 1
          maxItems: 100
          items:
            type: object
            additionalProperties: false
            properties:
              offer_id:
                type: string
                minLength: 1
                maxLength: 160
              quantity:
                type: integer
                minimum: 1
            required:
            - offer_id
            - quantity
      required:
      - lines
      - region
      - entitlement_ids
      - price_basis
    SavedItem:
      type: object
      additionalProperties: false
      properties:
        saved_item_id:
          type: string
          minLength: 1
          maxLength: 160
        owner_id:
          type: string
          minLength: 1
          maxLength: 160
        original_url:
          type: string
          format: uri
        resolved_product_id:
          type:
          - string
          - 'null'
        note:
          type: string
        version:
          type: integer
          minimum: 1
      required:
      - saved_item_id
      - owner_id
      - original_url
      - resolved_product_id
      - note
      - version
    SaveRequest:
      type: object
      additionalProperties: false
      properties:
        url:
          type: string
          format: uri
        product_id:
          type:
          - string
          - 'null'
        note:
          type: string
          maxLength: 5000
        collection_id:
          type:
          - string
          - 'null'
      required:
      - url
      - note
    ProjectRequest:
      type: object
      additionalProperties: false
      properties:
        name:
          type: string
          minLength: 1
          maxLength: 200
        objective:
          type: string
          maxLength: 5000
        budget:
          $ref: '#/components/schemas/Money'
        deadline:
          type: string
          format: date-time
        visibility:
          type: string
          enum:
          - private
          - shared
        saved_item_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
      required:
      - name
      - objective
      - visibility
      - saved_item_ids
    Project:
      type: object
      additionalProperties: false
      properties:
        project_id:
          type: string
          minLength: 1
          maxLength: 160
        owner_id:
          type: string
          minLength: 1
          maxLength: 160
        name:
          type: string
        objective:
          type: string
        version:
          type: integer
          minimum: 1
        saved_item_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
      required:
      - project_id
      - owner_id
      - name
      - objective
      - version
      - saved_item_ids
    ProjectUpdate:
      type: object
      additionalProperties: false
      properties:
        expected_version:
          type: integer
          minimum: 1
        name:
          type: string
          maxLength: 200
        objective:
          type: string
          maxLength: 5000
        saved_item_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
      required:
      - expected_version
    WatchCreate:
      type: object
      additionalProperties: false
      properties:
        target_type:
          type: string
          enum:
          - variant
          - variant_set
          - offer
          - search
          - basket
          - store
          - promotion
        target_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
          minItems: 1
        price_basis:
          type: string
          enum:
          - item
          - cash_due
          - economic_conditional
        currency:
          type: string
          pattern: ^[A-Z]{3}$
        region:
          type: string
        expires_at:
          type: string
          format: date-time
        channel_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        rearm_after_nonqualifying:
          type: boolean
        predicate:
          $ref: '#/components/schemas/Predicate'
      required:
      - target_type
      - target_ids
      - price_basis
      - currency
      - region
      - expires_at
      - channel_ids
      - rearm_after_nonqualifying
      - predicate
    WatchUpdate:
      type: object
      additionalProperties: false
      properties:
        expected_version:
          type: integer
          minimum: 1
        state:
          type: string
          enum:
          - ACTIVE
          - PAUSED
          - CLOSED
        expires_at:
          type: string
          format: date-time
        predicate:
          $ref: '#/components/schemas/Predicate'
      required:
      - expected_version
    ChangeFeed:
      type: object
      additionalProperties: false
      properties:
        episodes:
          type: array
          items:
            type: object
            properties:
              episode_id:
                type: string
                minLength: 1
                maxLength: 160
              watch_id:
                type: string
                minLength: 1
                maxLength: 160
              quote_id:
                type:
                - string
                - 'null'
              occurred_at:
                type: string
                format: date-time
            required:
            - episode_id
            - watch_id
            - occurred_at
            additionalProperties: false
        cursor:
          type:
          - string
          - 'null'
      required:
      - episodes
      - cursor
    History:
      type: object
      additionalProperties: false
      properties:
        product_id:
          type: string
          minLength: 1
          maxLength: 160
        basis:
          type: string
          enum:
          - item
          - cash_due
        currency:
          type: string
          pattern: ^[A-Z]{3}$
        coverage_note:
          type: string
        points:
          type: array
          items:
            type: object
            properties:
              at:
                type: string
                format: date-time
              amount_minor:
                type:
                - integer
                - 'null'
                minimum: 0
              source_count:
                type: integer
                minimum: 0
            required:
            - at
            - amount_minor
            - source_count
            additionalProperties: false
      required:
      - product_id
      - basis
      - currency
      - coverage_note
      - points
    ForecastRequest:
      type: object
      additionalProperties: false
      properties:
        target_id:
          type: string
          minLength: 1
          maxLength: 160
        target_type:
          type: string
          enum:
          - price
          - threshold
          - restock
          - stockout
        horizon_days:
          type: integer
          minimum: 1
          maximum: 365
        threshold:
          $ref: '#/components/schemas/Money'
      required:
      - target_id
      - target_type
      - horizon_days
    Forecast:
      type: object
      additionalProperties: false
      properties:
        forecast_id:
          type: string
          minLength: 1
          maxLength: 160
        status:
          type: string
          enum:
          - available
          - abstained
          - withdrawn
        target_id:
          type: string
          minLength: 1
          maxLength: 160
        origin:
          type: string
          format: date-time
        horizon_days:
          type: integer
          minimum: 1
        model_version:
          type:
          - string
          - 'null'
        coverage_note:
          type: string
        reason:
          type:
          - string
          - 'null'
        quantiles_minor:
          type: object
          additionalProperties:
            type: integer
            minimum: 0
        currency:
          type: string
          pattern: ^[A-Z]{3}$
      required:
      - forecast_id
      - status
      - target_id
      - origin
      - horizon_days
      - model_version
      - coverage_note
      - reason
      - quantiles_minor
      - currency
    BasketPlanRequest:
      type: object
      additionalProperties: false
      properties:
        project_id:
          type: string
          minLength: 1
          maxLength: 160
        price_basis:
          type: string
          enum:
          - cash_due
          - economic_conditional
        max_sellers:
          type: integer
          minimum: 1
          maximum: 20
        region:
          type: string
        budget:
          $ref: '#/components/schemas/Money'
        allow_substitution:
          type: boolean
      required:
      - project_id
      - price_basis
      - max_sellers
      - region
      - budget
      - allow_substitution
    BasketPlan:
      type: object
      additionalProperties: false
      properties:
        plan_id:
          type: string
          minLength: 1
          maxLength: 160
        status:
          type: string
          enum:
          - feasible
          - infeasible
          - partial
          - budget_exhausted
        quote_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        optimality:
          type: string
          enum:
          - not_claimed
          - best_within_budget
          - proven_over_candidate_set
        candidate_set_hash:
          type: string
          minLength: 1
          maxLength: 160
        unresolved_constraints:
          type: array
          items:
            type: string
      required:
      - plan_id
      - status
      - quote_ids
      - optimality
      - candidate_set_hash
      - unresolved_constraints
    ReferralRequest:
      type: object
      additionalProperties: false
      properties:
        offer_id:
          type: string
          minLength: 1
          maxLength: 160
        quote_id:
          type:
          - string
          - 'null'
        surface:
          type: string
          enum:
          - web
          - extension
          - mobile
          - agent
        disclosure_acknowledged:
          type: boolean
      required:
      - offer_id
      - surface
      - disclosure_acknowledged
    Referral:
      type: object
      additionalProperties: false
      properties:
        referral_id:
          type: string
          minLength: 1
          maxLength: 160
        destination_url:
          type: string
          format: uri
        affiliate_applied:
          type: boolean
        disclosure:
          type: string
        created_at:
          type: string
          format: date-time
      required:
      - referral_id
      - destination_url
      - affiliate_applied
      - disclosure
      - created_at
    PurchaseIntentRequest:
      type: object
      additionalProperties: false
      properties:
        quote_id:
          type: string
          minLength: 1
          maxLength: 160
        execution_level:
          type: string
          enum:
          - E1
          - E2
          - E3
          - E4
        max_cash_due:
          $ref: '#/components/schemas/Money'
        address_ref:
          type: string
          minLength: 1
          maxLength: 160
        payment_ref:
          type: string
          minLength: 1
          maxLength: 160
        deadline:
          type: string
          format: date-time
      required:
      - quote_id
      - execution_level
      - max_cash_due
      - address_ref
      - payment_ref
      - deadline
    PurchaseIntent:
      type: object
      additionalProperties: false
      properties:
        intent_id:
          type: string
          minLength: 1
          maxLength: 160
        owner_id:
          type: string
          minLength: 1
          maxLength: 160
        quote_id:
          type: string
          minLength: 1
          maxLength: 160
        state:
          type: string
          enum:
          - DRAFT
          - PREPARING
          - QUOTED
          - AWAITING_APPROVAL
          - APPROVED
          - RESERVED
          - SUBMITTING
          - CONFIRMED
          - REQUOTE_REQUIRED
          - DENIED
          - CANCELED
          - FAILED
          - OUTCOME_UNKNOWN
        version:
          type: integer
          minimum: 1
      required:
      - intent_id
      - owner_id
      - quote_id
      - state
      - version
    ApprovalRequest:
      type: object
      additionalProperties: false
      properties:
        intent_id:
          type: string
          minLength: 1
          maxLength: 160
        quote_hash:
          type: string
          minLength: 1
          maxLength: 160
        max_cash_due:
          $ref: '#/components/schemas/Money'
        expires_at:
          type: string
          format: date-time
        trusted_confirmation_token:
          type: string
          minLength: 1
          maxLength: 160
      required:
      - intent_id
      - quote_hash
      - max_cash_due
      - expires_at
      - trusted_confirmation_token
    Approval:
      type: object
      additionalProperties: false
      properties:
        approval_id:
          type: string
          minLength: 1
          maxLength: 160
        intent_id:
          type: string
          minLength: 1
          maxLength: 160
        quote_hash:
          type: string
          minLength: 1
          maxLength: 160
        max_cash_due:
          $ref: '#/components/schemas/Money'
        expires_at:
          type: string
          format: date-time
        approved_at:
          type: string
          format: date-time
        scope_hash:
          type: string
          minLength: 1
          maxLength: 160
        intent_version:
          type: integer
          minimum: 1
      required:
      - approval_id
      - intent_id
      - quote_hash
      - max_cash_due
      - expires_at
      - approved_at
      - scope_hash
      - intent_version
      description: Server-authoritative digest of the exact approved intent, quote,
        seller/line set, payment/address references, bounds and expiry. Recompute/check
        scope before any execution.
    ExecuteRequest:
      type: object
      additionalProperties: false
      properties:
        approval_id:
          type: string
          minLength: 1
          maxLength: 160
        expected_version:
          type: integer
          minimum: 1
        policy_version:
          type: string
          minLength: 1
          maxLength: 160
      required:
      - approval_id
      - expected_version
      - policy_version
    Order:
      type: object
      additionalProperties: false
      properties:
        order_id:
          type: string
          minLength: 1
          maxLength: 160
        merchant_order_id:
          type: string
          minLength: 1
          maxLength: 160
        seller_id:
          type: string
          minLength: 1
          maxLength: 160
        intent_id:
          type:
          - string
          - 'null'
        status:
          type: string
          enum:
          - confirmed
          - fulfilling
          - shipped
          - delivered
          - canceled
          - return_requested
          - returned
          - refund_pending
          - refunded
          - unknown
        evidence_refs:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        charged:
          $ref: '#/components/schemas/Money'
      required:
      - order_id
      - merchant_order_id
      - seller_id
      - intent_id
      - status
      - evidence_refs
      - charged
    Capabilities:
      type: object
      additionalProperties: false
      properties:
        configuration:
          type: string
        capabilities:
          type: array
          items:
            type: object
            properties:
              name:
                type: string
              scope:
                type: string
              evidence_ref:
                type:
                - string
                - 'null'
              maturity:
                type: string
                enum:
                - specified
                - implemented
                - qualified
              availability:
                type: string
                enum:
                - unassessed
                - supported
                - degraded
                - user_assisted
                - blocked
                - prohibited
                - retired
            required:
            - name
            - scope
            - maturity
            - availability
            additionalProperties: false
      required:
      - configuration
      - capabilities
    PrivacyRequest:
      type: object
      additionalProperties: false
      properties:
        kind:
          type: string
          enum:
          - export
          - delete
          - correct
          - revoke
        resource_ids:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
        confirmation_token:
          type: string
          minLength: 1
          maxLength: 160
      required:
      - kind
      - resource_ids
      - confirmation_token
    SourceHealth:
      type: object
      additionalProperties: false
      properties:
        source_id:
          type: string
          minLength: 1
          maxLength: 160
        state:
          type: string
          enum:
          - active
          - partial
          - degraded
          - blocked
          - unqualified
        as_of:
          type: string
          format: date-time
        capability_notes:
          type: array
          items:
            type: string
        next_review_at:
          type: string
          format: date-time
      required:
      - source_id
      - state
      - as_of
      - capability_notes
      - next_review_at
    QuoteLine:
      type: object
      additionalProperties: false
      properties:
        line_id:
          type: string
          minLength: 1
          maxLength: 160
        offer_id:
          type: string
          minLength: 1
          maxLength: 160
        variant_id:
          type: string
          minLength: 1
          maxLength: 160
        seller_id:
          type: string
          minLength: 1
          maxLength: 160
        quantity:
          type: integer
          minimum: 1
        unit_price:
          $ref: '#/components/schemas/Money'
        observation_id:
          type: string
          minLength: 1
          maxLength: 160
        context_hash:
          type: string
          minLength: 1
          maxLength: 160
      required:
      - line_id
      - offer_id
      - variant_id
      - seller_id
      - quantity
      - unit_price
      - observation_id
      - context_hash
    Predicate:
      oneOf:
      - type: object
        additionalProperties: false
        properties:
          metric:
            type: string
            enum:
            - price.item
            - price.cash_due
            - price.economic_conditional
            - availability
            - promotion.eligible
            - store.new_product
            - store.new_deal
            - basket.feasible
          op:
            type: string
            enum:
            - lt
            - lte
            - eq
            - changed
          value:
            type:
            - integer
            - string
            - boolean
          currency:
            type: string
            pattern: ^[A-Z]{3}$
        required:
        - metric
        - op
        allOf:
        - if:
            properties:
              op:
                enum:
                - lt
                - lte
                - eq
          then:
            required:
            - value
        - if:
            properties:
              metric:
                enum:
                - price.item
                - price.cash_due
                - price.economic_conditional
          then:
            required:
            - currency
            properties:
              value:
                type: integer
                minimum: 0
      - type: object
        additionalProperties: false
        properties:
          all:
            type: array
            minItems: 1
            maxItems: 20
            items:
              $ref: '#/components/schemas/Predicate'
        required:
        - all
      - type: object
        additionalProperties: false
        properties:
          any:
            type: array
            minItems: 1
            maxItems: 20
            items:
              $ref: '#/components/schemas/Predicate'
        required:
        - any
      - type: object
        additionalProperties: false
        properties:
          not:
            $ref: '#/components/schemas/Predicate'
        required:
        - not
      description: 'Canonical bounded watch grammar. Service limits: maximum depth
        8, maximum 256 total nodes, strict metric/operator type checking. Missing
        evidence evaluates UNKNOWN; NOT UNKNOWN is UNKNOWN and cannot trigger.'
    ServiceProfile:
      type: object
      additionalProperties: false
      properties:
        delivery_label:
          type:
          - string
          - 'null'
          maxLength: 300
        delivery_by:
          type:
          - string
          - 'null'
          format: date-time
        return_window_days:
          type:
          - integer
          - 'null'
          minimum: 0
        return_shipping_minor:
          type:
          - integer
          - 'null'
          minimum: 0
        warranty_or_service_summary:
          type:
          - string
          - 'null'
          maxLength: 800
        seller_confidence:
          type: string
          enum:
          - qualified
          - limited
          - unknown
        evidence_refs:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
      required:
      - delivery_label
      - delivery_by
      - return_window_days
      - return_shipping_minor
      - warranty_or_service_summary
      - seller_confidence
      - evidence_refs
    RouteAugmentation:
      type: object
      additionalProperties: false
      properties:
        augmentation_id:
          type: string
          minLength: 1
          maxLength: 160
        kind:
          type: string
          enum:
          - rebate
          - cashback
          - return_shipping
          - price_protection
          - service_contract
          - warranty
          - insurance
          - other
        consumer_label:
          type: string
          minLength: 1
          maxLength: 200
        obligor:
          type: string
          minLength: 1
          maxLength: 300
        user_value_minor:
          type:
          - integer
          - 'null'
          minimum: 0
        platform_cost_minor:
          type:
          - integer
          - 'null'
          minimum: 0
        currency:
          type: string
          pattern: ^[A-Z]{3}$
        covered_events:
          type: array
          items:
            type: string
            maxLength: 300
        exclusions:
          type: array
          items:
            type: string
            maxLength: 500
        claim_process:
          type:
          - string
          - 'null'
          maxLength: 1200
        terms_url:
          type:
          - string
          - 'null'
          format: uri
        expires_at:
          type:
          - string
          - 'null'
          format: date-time
        qualification_state:
          type: string
          enum:
          - proposed
          - legal_review
          - partner_review
          - qualified
          - suspended
          - retired
        evidence_refs:
          type: array
          items:
            type: string
            minLength: 1
            maxLength: 160
      required:
      - augmentation_id
      - kind
      - consumer_label
      - obligor
      - user_value_minor
      - platform_cost_minor
      - currency
      - covered_events
      - exclusions
      - claim_process
      - terms_url
      - expires_at
      - qualification_state
      - evidence_refs
    PurchaseRoute:
      type: object
      additionalProperties: false
      properties:
        route_id:
          type: string
          minLength: 1
          maxLength: 160
        quote_id:
          type: string
          minLength: 1
          maxLength: 160
        offer_id:
          type: string
          minLength: 1
          maxLength: 160
        seller_id:
          type: string
          minLength: 1
          maxLength: 160
        variant_id:
          type: string
          minLength: 1
          maxLength: 160
        seller_of_record:
          type: string
          minLength: 1
          maxLength: 300
        cash_due_minor:
          type:
          - integer
          - 'null'
          minimum: 0
        conditional_future_value_minor:
          type: integer
          minimum: 0
        currency:
          type: string
          pattern: ^[A-Z]{3}$
        service_profile:
          $ref: '#/components/schemas/ServiceProfile'
        augmentations:
          type: array
          items:
            $ref: '#/components/schemas/RouteAugmentation'
        coverage_status:
          type: string
          enum:
          - complete
          - estimated
          - incomplete
        recommendation_role:
          type: string
          enum:
          - recommended
          - cheapest_verified
          - amenity_alternative
          - other_alternative
          - show_all_only
        explanation:
          type: array
          items:
            type: string
            maxLength: 500
        unknowns:
          type: array
          items:
            type: string
            maxLength: 300
      required:
      - route_id
      - quote_id
      - offer_id
      - seller_id
      - variant_id
      - seller_of_record
      - cash_due_minor
      - conditional_future_value_minor
      - currency
      - service_profile
      - augmentations
      - coverage_status
      - recommendation_role
      - explanation
      - unknowns
    RouteEvaluationRequest:
      type: object
      additionalProperties: false
      properties:
        shopping_mission_id:
          type:
          - string
          - 'null'
          maxLength: 160
        variant_id:
          type: string
          minLength: 1
          maxLength: 160
        offer_ids:
          type: array
          minItems: 1
          items:
            type: string
            minLength: 1
            maxLength: 160
        objective:
          type: string
          enum:
          - balanced
          - cash_due
          - delivery
          - preferred_seller
        show_all:
          type: boolean
      required:
      - shopping_mission_id
      - variant_id
      - offer_ids
      - objective
      - show_all
    RouteEvaluation:
      type: object
      additionalProperties: false
      properties:
        evaluation_id:
          type: string
          minLength: 1
          maxLength: 160
        coverage_summary:
          type: string
          maxLength: 1000
        recommended_route_id:
          type:
          - string
          - 'null'
          maxLength: 160
        routes:
          type: array
          items:
            $ref: '#/components/schemas/PurchaseRoute'
        candidate_count:
          type: integer
          minimum: 0
        qualifying_count:
          type: integer
          minimum: 0
        shown_count:
          type: integer
          minimum: 0
        unknowns:
          type: array
          items:
            type: string
            maxLength: 300
      required:
      - evaluation_id
      - coverage_summary
      - recommended_route_id
      - routes
      - candidate_count
      - qualifying_count
      - shown_count
      - unknowns
  securitySchemes:
    oauth:
      type: oauth2
      flows:
        authorizationCode:
          authorizationUrl: https://auth.shopping-home.invalid/authorize
          tokenUrl: https://auth.shopping-home.invalid/token
          scopes:
            commerce:read: Read permitted public commerce data
            workspace:read: Read authorized private workspace
            workspace:write: Modify authorized workspace
            purchase:prepare: Prepare a purchase intent
            purchase:execute: Execute an approved purchase
            privacy:manage: Request account data operations
            operations:read: Read privileged source health
````
<!-- FILE-END: contracts/openapi.yaml -->

## Native source: contracts/adapter.interface.ts

<!-- FILE-BEGIN: contracts/adapter.interface.ts SHA256: cf5377f96d3f34843ea939b2bb6d00f28114517e0680f1f0624378347c2995e6 -->
````typescript
/** SH-SPEC-001: proposed adapter boundary; not an installed merchant integration.
 * Adapters describe/extract. The supervisor owns network access, budgets and policy.
 */
export type Audience =
  | { kind: "public" }
  | { kind: "user"; principalId: string }
  | { kind: "workspace"; workspaceId: string };
export type AcquisitionMethod = "feed" | "api" | "http" | "browser" | "user_capture";
export interface SourceContext {
  sourceId: string;
  storefrontId: string;
  sellerId?: string;
  region: string;
  language: string;
  audience: Audience;
  policy: { id: string; version: number; allowedFields: readonly string[] };
  selectedVariant: Readonly<Record<string, string | number | boolean>>;
}
export interface Capability {
  operation: "discover" | "observe" | "promotion_read" | "cart_prepare";
  method: AcquisitionMethod;
  supportedCategories: readonly string[];
  authentication: "none" | "user_session" | "provider_credential";
  limits: { maximumSeconds: number; maximumBytes: number };
}
export interface RequestPlan {
  method: AcquisitionMethod;
  destinationUrl: string;
  credentialCapabilityRef?: string; // Never raw credentials or cookies.
  expectedContentTypes: readonly string[];
  context: SourceContext;
  continuation?: string;
}
export interface FetchReceipt {
  operationId: string;
  sourceEventKey: string;
  observedAt: string;
  receivedAt: string;
  status: "received" | "blocked" | "failed" | "partial";
  sanitizedArtifactRef?: string;
  contentHash?: string;
  finalUrl?: string;
  byteCount: number;
  failureCode?: string;
}
export interface ExtractedField<T = unknown> {
  value: T | null;
  certainty: "observed" | "inferred" | "unknown" | "conflicting";
  evidenceLocator?: string;
  originalValue?: string;
}
export interface Extraction {
  listingKey: string;
  fields: Readonly<Record<string, ExtractedField>>;
  discoveredUrls: readonly string[];
  conflicts: readonly { field: string; reason: string }[];
  context: SourceContext;
}
export interface MerchantAdapter {
  readonly name: string;
  readonly version: string;
  describeCapabilities(context: SourceContext): readonly Capability[];
  planDiscovery(context: SourceContext, continuation?: string): RequestPlan;
  planObservation(context: SourceContext, listingUrl: string): RequestPlan;
  extract(receipt: FetchReceipt, permittedContent: Uint8Array): Extraction;
  classifyFailure(receipt: FetchReceipt): {
    reason: string;
    retrySafe: boolean;
    backoffSeconds?: number;
    requiresHumanOrPolicyReview: boolean;
  };
}
// No eval(), arbitrary browser-agent loop, source-policy mutation, payment method,
// or private workspace database handle belongs in this interface.
````
<!-- FILE-END: contracts/adapter.interface.ts -->

## Native source: db/001_core.reference.sql

<!-- FILE-BEGIN: db/001_core.reference.sql SHA256: 61ed121db78ed58446126e63c04887eb76b455d2ad88289691fd99f463900b30 -->
````sql
-- SH-SPEC-001 Rev 1.0 — PostgreSQL core reference schema.
-- NOT EXECUTED in this package. Requires migration, access-policy, retention and
-- concurrency integration tests against the chosen PostgreSQL release.
-- IDs are application-issued opaque text, not trusted authorization tokens.
-- JSONB stores category/contract-specific data; it is not an authorization bypass.
BEGIN;
CREATE TABLE principal (
  id text PRIMARY KEY, kind text NOT NULL CHECK (kind IN ('user','operator','service')),
  created_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz
);
CREATE TABLE workspace (
  id text PRIMARY KEY, owner_id text NOT NULL REFERENCES principal(id),
  name text NOT NULL, version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE workspace_member (
  workspace_id text REFERENCES workspace(id), principal_id text REFERENCES principal(id),
  role text NOT NULL CHECK (role IN ('owner','editor','viewer')),
  revoked_at timestamptz, PRIMARY KEY (workspace_id,principal_id)
);
CREATE TABLE consent (
  id text PRIMARY KEY, principal_id text NOT NULL REFERENCES principal(id),
  client_id text NOT NULL, purpose text NOT NULL, scopes text[] NOT NULL,
  granted_at timestamptz NOT NULL, expires_at timestamptz, revoked_at timestamptz,
  credential_ref text -- vault reference only; never raw token/password
);
CREATE TABLE merchant (
  id text PRIMARY KEY, display_name text NOT NULL, legal_name text,
  operating_regions text[] NOT NULL DEFAULT '{}'
);
CREATE TABLE storefront (
  id text PRIMARY KEY, merchant_id text NOT NULL REFERENCES merchant(id),
  origin text NOT NULL, market text NOT NULL, is_marketplace boolean NOT NULL DEFAULT false,
  UNIQUE(origin,market)
);
CREATE TABLE seller (
  id text PRIMARY KEY, merchant_id text REFERENCES merchant(id),
  marketplace_storefront_id text REFERENCES storefront(id), external_seller_id text,
  display_name text NOT NULL,
  UNIQUE(marketplace_storefront_id,external_seller_id)
);
CREATE TABLE source_definition (
  id text PRIMARY KEY, storefront_id text REFERENCES storefront(id),
  kind text NOT NULL CHECK (kind IN ('feed','api','page','session','submission')),
  endpoint_reference text NOT NULL, state text NOT NULL,
  owner_principal_id text REFERENCES principal(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE source_policy (
  policy_id text NOT NULL, version bigint NOT NULL CHECK(version>0),
  source_id text NOT NULL REFERENCES source_definition(id),
  status text NOT NULL CHECK (status IN ('active','expired','withdrawn','unresolved')),
  audience text NOT NULL CHECK (audience IN ('public','user','workspace')),
  allowed_methods text[] NOT NULL, allowed_uses text[] NOT NULL,
  field_allowlist text[] NOT NULL, retention_days integer NOT NULL CHECK(retention_days>=0),
  starts_at timestamptz NOT NULL, valid_until timestamptz NOT NULL,
  approval_reference text NOT NULL, rules jsonb NOT NULL DEFAULT '{}',
  PRIMARY KEY(policy_id,version), CHECK(valid_until>starts_at)
);
CREATE TABLE adapter_release (
  id text PRIMARY KEY, adapter_name text NOT NULL, version text NOT NULL,
  artifact_hash text NOT NULL, state text NOT NULL CHECK(state IN ('draft','canary','qualified','withdrawn')),
  reviewer_id text REFERENCES principal(id), evidence_refs text[] NOT NULL DEFAULT '{}',
  UNIQUE(adapter_name,version)
);
CREATE TABLE source_capability (
  id text PRIMARY KEY, source_id text NOT NULL REFERENCES source_definition(id),
  operation text NOT NULL, category text NOT NULL, market text NOT NULL,
  maturity text NOT NULL CHECK(maturity IN ('specified','implemented','qualified')),
  availability text NOT NULL CHECK(availability IN ('unassessed','supported','degraded','user_assisted','blocked','prohibited','retired')),
  adapter_release_id text REFERENCES adapter_release(id), last_qualified_at timestamptz,
  evidence_refs text[] NOT NULL DEFAULT '{}', UNIQUE(source_id,operation,category,market)
);
CREATE TABLE brand (id text PRIMARY KEY, name text NOT NULL);
CREATE TABLE product_line (
  id text PRIMARY KEY, brand_id text REFERENCES brand(id), name text NOT NULL,
  parent_line_id text REFERENCES product_line(id), CHECK(parent_line_id IS DISTINCT FROM id)
);
CREATE TABLE product_model (
  id text PRIMARY KEY, brand_id text REFERENCES brand(id), line_id text REFERENCES product_line(id),
  name text NOT NULL, category text NOT NULL, generation text, identifiers jsonb NOT NULL DEFAULT '{}',
  attributes jsonb NOT NULL DEFAULT '{}', version bigint NOT NULL DEFAULT 1 CHECK(version>0)
);
CREATE TABLE product_variant (
  id text PRIMARY KEY, model_id text NOT NULL REFERENCES product_model(id),
  kind text NOT NULL CHECK(kind IN ('variant','bundle','digital_configuration','service_configuration')),
  identity_attributes jsonb NOT NULL, identifiers jsonb NOT NULL DEFAULT '{}',
  identity_fingerprint text NOT NULL, version bigint NOT NULL DEFAULT 1 CHECK(version>0),
  state text NOT NULL DEFAULT 'active', UNIQUE(model_id,identity_fingerprint)
);
CREATE TABLE product_instance (
  id text PRIMARY KEY, variant_id text REFERENCES product_variant(id),
  description text NOT NULL, condition_grade text, instance_attributes jsonb NOT NULL DEFAULT '{}'
);
CREATE TABLE bundle_component (
  bundle_variant_id text REFERENCES product_variant(id), component_variant_id text REFERENCES product_variant(id),
  quantity integer NOT NULL CHECK(quantity>0), PRIMARY KEY(bundle_variant_id,component_variant_id),
  CHECK(bundle_variant_id<>component_variant_id)
  -- Multi-hop cycle checks require transactional service logic.
);
CREATE TABLE product_relation (
  id text PRIMARY KEY, from_variant_id text NOT NULL REFERENCES product_variant(id),
  to_variant_id text NOT NULL REFERENCES product_variant(id),
  relation text NOT NULL CHECK(relation IN ('compatible_with','substitute','successor','accessory','contains')),
  evidence_refs text[] NOT NULL, rule_version text NOT NULL,
  CHECK(from_variant_id<>to_variant_id), UNIQUE(from_variant_id,to_variant_id,relation)
);
CREATE TABLE listing (
  id text PRIMARY KEY, source_id text NOT NULL REFERENCES source_definition(id),
  external_listing_id text, original_url text NOT NULL, normalized_url text NOT NULL,
  variant_url_context jsonb NOT NULL DEFAULT '{}',
  UNIQUE(source_id,normalized_url)
);
CREATE TABLE resolution_decision (
  id text PRIMARY KEY, listing_id text NOT NULL REFERENCES listing(id),
  candidate_variant_id text REFERENCES product_variant(id),
  relation text NOT NULL CHECK(relation IN ('same_variant','same_model','different','substitute','unresolved','rejected')),
  hard_conflicts text[] NOT NULL DEFAULT '{}', evidence_refs text[] NOT NULL,
  rule_version text NOT NULL, reviewer_id text REFERENCES principal(id),
  supersedes_id text REFERENCES resolution_decision(id), decided_at timestamptz NOT NULL,
  CHECK(relation <> 'same_variant' OR cardinality(hard_conflicts)=0)
);
CREATE TABLE identity_assignment (
  id text PRIMARY KEY, listing_id text NOT NULL REFERENCES listing(id),
  variant_id text NOT NULL REFERENCES product_variant(id),
  decision_id text NOT NULL REFERENCES resolution_decision(id),
  version bigint NOT NULL CHECK(version>0), valid_from timestamptz NOT NULL,
  valid_to timestamptz, UNIQUE(listing_id,version),
  CHECK(valid_to IS NULL OR valid_to>valid_from)
);
CREATE UNIQUE INDEX identity_assignment_current ON identity_assignment(listing_id) WHERE valid_to IS NULL;
CREATE TABLE offer (
  id text PRIMARY KEY, listing_id text NOT NULL REFERENCES listing(id),
  seller_id text NOT NULL REFERENCES seller(id), instance_id text REFERENCES product_instance(id),
  assignment_id text REFERENCES identity_assignment(id), condition text NOT NULL,
  region text NOT NULL, quantity_basis integer NOT NULL CHECK(quantity_basis>0),
  currency char(3) NOT NULL CHECK(currency ~ '^[A-Z]{3}$'), context_hash text NOT NULL,
  context jsonb NOT NULL, version bigint NOT NULL DEFAULT 1 CHECK(version>0),
  UNIQUE(listing_id,seller_id,context_hash)
);
CREATE TABLE artifact (
  id text PRIMARY KEY, content_hash text NOT NULL, object_ref text NOT NULL,
  source_id text REFERENCES source_definition(id), owner_id text REFERENCES principal(id),
  workspace_id text REFERENCES workspace(id), audience text NOT NULL,
  policy_id text, policy_version bigint, created_at timestamptz NOT NULL,
  delete_after timestamptz, purged_at timestamptz,
  FOREIGN KEY(policy_id,policy_version) REFERENCES source_policy(policy_id,version),
  CHECK(audience IN ('public','user','workspace')),
  CHECK((audience='public') OR (audience='user' AND owner_id IS NOT NULL) OR (audience='workspace' AND workspace_id IS NOT NULL))
);
CREATE TABLE observation (
  id text PRIMARY KEY, offer_id text NOT NULL REFERENCES offer(id),
  source_id text NOT NULL REFERENCES source_definition(id), source_event_key text NOT NULL,
  policy_id text NOT NULL, policy_version bigint NOT NULL,
  adapter_release_id text NOT NULL REFERENCES adapter_release(id),
  observed_at timestamptz NOT NULL, received_at timestamptz NOT NULL,
  currency char(3) NOT NULL CHECK(currency ~ '^[A-Z]{3}$'), unit_price_minor bigint CHECK(unit_price_minor>=0),
  availability text NOT NULL CHECK(availability IN ('in_stock','out_of_stock','preorder','backorder','unknown')),
  audience text NOT NULL CHECK(audience IN ('public','user','workspace')),
  owner_id text REFERENCES principal(id), workspace_id text REFERENCES workspace(id),
  fields jsonb NOT NULL DEFAULT '{}', conflicts jsonb NOT NULL DEFAULT '[]',
  FOREIGN KEY(policy_id,policy_version) REFERENCES source_policy(policy_id,version),
  UNIQUE(source_id,source_event_key),
  CHECK((audience='public') OR (audience='user' AND owner_id IS NOT NULL) OR (audience='workspace' AND workspace_id IS NOT NULL))
);
CREATE INDEX observation_offer_time ON observation(offer_id,observed_at DESC);
CREATE TABLE observation_artifact (
  observation_id text REFERENCES observation(id), artifact_id text REFERENCES artifact(id),
  PRIMARY KEY(observation_id,artifact_id)
);
CREATE TABLE promotion (
  id text PRIMARY KEY, source_id text REFERENCES source_definition(id), issuer_merchant_id text REFERENCES merchant(id),
  audience text NOT NULL, owner_id text REFERENCES principal(id),
  kind text NOT NULL, state text NOT NULL, starts_at timestamptz, expires_at timestamptz,
  rules jsonb NOT NULL, verification_refs text[] NOT NULL DEFAULT '{}', version bigint NOT NULL CHECK(version>0)
);
CREATE TABLE membership (
  id text PRIMARY KEY, owner_id text NOT NULL REFERENCES principal(id), program text NOT NULL,
  state text NOT NULL, valid_until timestamptz, renewal_terms jsonb,
  credential_ref text, evidence_refs text[] NOT NULL DEFAULT '{}'
);
CREATE TABLE entitlement (
  id text PRIMARY KEY, membership_id text REFERENCES membership(id), owner_id text NOT NULL REFERENCES principal(id),
  kind text NOT NULL, eligibility jsonb NOT NULL, valid_until timestamptz,
  evidence_refs text[] NOT NULL DEFAULT '{}', version bigint NOT NULL CHECK(version>0)
);
CREATE TABLE quote (
  id text PRIMARY KEY, owner_id text REFERENCES principal(id), workspace_id text REFERENCES workspace(id),
  audience text NOT NULL CHECK(audience IN ('public','user','workspace')),
  quote_hash text NOT NULL UNIQUE, currency char(3) NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
  cash_due_minor bigint CHECK(cash_due_minor>=0), conditional_return_minor bigint NOT NULL CHECK(conditional_return_minor>=0),
  completeness text NOT NULL CHECK(completeness IN ('complete','estimated','incomplete')),
  created_at timestamptz NOT NULL, expires_at timestamptz NOT NULL,
  calculation_version text NOT NULL, context jsonb NOT NULL, invalidated_at timestamptz,
  CHECK(expires_at>created_at), CHECK(completeness<>'complete' OR cash_due_minor IS NOT NULL),
  CHECK((audience='public') OR (audience='user' AND owner_id IS NOT NULL) OR (audience='workspace' AND workspace_id IS NOT NULL))
);
CREATE TABLE quote_line (
  id text PRIMARY KEY, quote_id text NOT NULL REFERENCES quote(id), offer_id text NOT NULL REFERENCES offer(id),
  assignment_id text REFERENCES identity_assignment(id), observation_id text REFERENCES observation(id),
  quantity integer NOT NULL CHECK(quantity>0), line_cash_minor bigint CHECK(line_cash_minor>=0)
);
CREATE TABLE quote_component (
  id text PRIMARY KEY, quote_id text NOT NULL REFERENCES quote(id), line_id text REFERENCES quote_line(id),
  kind text NOT NULL, amount_minor bigint, certainty text NOT NULL,
  evidence_refs text[] NOT NULL, calculation_detail jsonb NOT NULL
);
CREATE TABLE collection (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id), name text NOT NULL,
  visibility text NOT NULL DEFAULT 'private', version bigint NOT NULL DEFAULT 1
);
CREATE TABLE saved_item (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id),
  original_url text NOT NULL, product_variant_id text REFERENCES product_variant(id),
  note text NOT NULL DEFAULT '', intent jsonb NOT NULL DEFAULT '{}',
  version bigint NOT NULL DEFAULT 1 CHECK(version>0), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE collection_item (
  collection_id text REFERENCES collection(id), saved_item_id text REFERENCES saved_item(id),
  PRIMARY KEY(collection_id,saved_item_id)
);
CREATE TABLE project (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id), name text NOT NULL,
  objective text NOT NULL, budget_minor bigint CHECK(budget_minor>=0), currency char(3), deadline timestamptz,
  constraints jsonb NOT NULL DEFAULT '{}', version bigint NOT NULL DEFAULT 1
);
CREATE TABLE project_item (
  project_id text REFERENCES project(id), saved_item_id text REFERENCES saved_item(id),
  role text NOT NULL, quantity integer NOT NULL CHECK(quantity>0),
  decision jsonb NOT NULL DEFAULT '{}', PRIMARY KEY(project_id,saved_item_id)
);
CREATE TABLE preference (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id),
  kind text NOT NULL CHECK(kind IN ('explicit','inferred')), scope text NOT NULL,
  attribute text NOT NULL, value jsonb NOT NULL, evidence_refs text[] NOT NULL DEFAULT '{}',
  expires_at timestamptz, rejected_at timestamptz
);
CREATE TABLE ownership_record (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id), variant_id text REFERENCES product_variant(id),
  description text NOT NULL, acquired_at timestamptz, evidence_refs text[] NOT NULL DEFAULT '{}'
);
CREATE TABLE share_grant (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id), resource_kind text NOT NULL,
  resource_id text NOT NULL, grantee_id text REFERENCES principal(id), role text NOT NULL,
  public_token_hash text, expires_at timestamptz, revoked_at timestamptz,
  CHECK(grantee_id IS NOT NULL OR public_token_hash IS NOT NULL)
);
CREATE TABLE watch_rule (
  id text PRIMARY KEY, workspace_id text NOT NULL REFERENCES workspace(id), version bigint NOT NULL CHECK(version>0),
  state text NOT NULL, target jsonb NOT NULL, predicate jsonb NOT NULL,
  price_basis text NOT NULL, currency char(3) NOT NULL, expires_at timestamptz NOT NULL,
  next_check_at timestamptz, delivery_policy jsonb NOT NULL, last_episode_id text
);
CREATE INDEX watch_due ON watch_rule(state,next_check_at);
CREATE TABLE notification_episode (
  id text PRIMARY KEY, watch_id text NOT NULL REFERENCES watch_rule(id), watch_version bigint NOT NULL,
  episode_key text NOT NULL, quote_id text REFERENCES quote(id), evidence_refs text[] NOT NULL,
  occurred_at timestamptz NOT NULL, state text NOT NULL, UNIQUE(watch_id,watch_version,episode_key)
);
CREATE TABLE notification_delivery (
  id text PRIMARY KEY, episode_id text NOT NULL REFERENCES notification_episode(id), channel text NOT NULL,
  destination_ref text NOT NULL, provider_key text NOT NULL, state text NOT NULL,
  attempt_count integer NOT NULL DEFAULT 0 CHECK(attempt_count>=0), receipt_ref text,
  UNIQUE(episode_id,channel,destination_ref), UNIQUE(provider_key)
);
CREATE TABLE forecast (
  id text PRIMARY KEY, target_id text NOT NULL, owner_id text REFERENCES principal(id),
  origin timestamptz NOT NULL, cutoff_at timestamptz NOT NULL, horizon_days integer NOT NULL CHECK(horizon_days>0),
  model_version text, dataset_manifest_ref text, status text NOT NULL,
  prediction jsonb NOT NULL, scope jsonb NOT NULL, withdrawn_at timestamptz,
  CHECK(cutoff_at<=origin)
);
CREATE TABLE operation (
  id text PRIMARY KEY, principal_id text NOT NULL REFERENCES principal(id), operation_type text NOT NULL,
  idempotency_key text NOT NULL, request_hash text NOT NULL, state text NOT NULL,
  stage text NOT NULL, version bigint NOT NULL CHECK(version>0), deadline timestamptz,
  evidence_refs text[] NOT NULL DEFAULT '{}', failure_code text, retry_safe boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(principal_id,operation_type,idempotency_key)
);
CREATE TABLE budget (
  id text PRIMARY KEY, owner_id text REFERENCES principal(id), scope text NOT NULL,
  currency char(3) NOT NULL, limit_minor bigint NOT NULL CHECK(limit_minor>=0),
  consumed_minor bigint NOT NULL DEFAULT 0 CHECK(consumed_minor>=0),
  reserved_minor bigint NOT NULL DEFAULT 0 CHECK(reserved_minor>=0),
  valid_from timestamptz NOT NULL, valid_until timestamptz NOT NULL,
  version bigint NOT NULL DEFAULT 1,
  CHECK(consumed_minor+reserved_minor<=limit_minor), CHECK(valid_until>valid_from)
);
CREATE TABLE budget_reservation (
  id text PRIMARY KEY, budget_id text NOT NULL REFERENCES budget(id), operation_id text NOT NULL REFERENCES operation(id),
  amount_minor bigint NOT NULL CHECK(amount_minor>=0), state text NOT NULL,
  expires_at timestamptz NOT NULL, UNIQUE(budget_id,operation_id)
  -- Reserve and update budget totals in ONE locked transaction; this table alone is not atomicity.
);
CREATE TABLE job (
  id text PRIMARY KEY, operation_id text REFERENCES operation(id), kind text NOT NULL,
  work_key text NOT NULL, audience_scope text NOT NULL, source_id text REFERENCES source_definition(id),
  state text NOT NULL, attempt integer NOT NULL DEFAULT 0 CHECK(attempt>=0),
  lease_owner text, lease_until timestamptz, deadline timestamptz NOT NULL,
  reservation_id text REFERENCES budget_reservation(id), payload jsonb NOT NULL
);
CREATE UNIQUE INDEX active_job_dedupe ON job(kind,work_key,audience_scope) WHERE state IN ('ready','leased','running');
CREATE INDEX job_claim ON job(state,lease_until);
CREATE TABLE outbox (
  id text PRIMARY KEY, aggregate_kind text NOT NULL, aggregate_id text NOT NULL,
  aggregate_version bigint NOT NULL, event_type text NOT NULL, schema_version integer NOT NULL,
  audience_scope text NOT NULL, occurred_at timestamptz NOT NULL, payload jsonb NOT NULL,
  published_at timestamptz, UNIQUE(aggregate_kind,aggregate_id,aggregate_version,event_type)
);
CREATE TABLE consumer_cursor (
  consumer_name text NOT NULL, event_id text NOT NULL REFERENCES outbox(id), processed_at timestamptz NOT NULL,
  PRIMARY KEY(consumer_name,event_id)
);
CREATE TABLE affiliate_program (
  id text PRIMARY KEY, network text NOT NULL, merchant_id text REFERENCES merchant(id),
  external_program_id text NOT NULL, status text NOT NULL, terms_version text NOT NULL,
  allowed_surfaces text[] NOT NULL, settlement_rules jsonb NOT NULL,
  UNIQUE(network,external_program_id)
);
CREATE TABLE referral (
  id text PRIMARY KEY, owner_id text REFERENCES principal(id), offer_id text NOT NULL REFERENCES offer(id),
  quote_id text REFERENCES quote(id), program_id text REFERENCES affiliate_program(id),
  surface text NOT NULL, destination_url text NOT NULL, disclosure_version text NOT NULL,
  occurred_at timestamptz NOT NULL, route_context jsonb NOT NULL
);
CREATE TABLE affiliate_event (
  id text PRIMARY KEY, program_id text NOT NULL REFERENCES affiliate_program(id), external_event_id text NOT NULL,
  payload_hash text NOT NULL, referral_id text REFERENCES referral(id),
  event_kind text NOT NULL CHECK(event_kind IN ('reported','pending','approved','reversed','settled','adjusted')),
  amount_minor bigint NOT NULL, currency char(3) NOT NULL,
  occurred_at timestamptz NOT NULL, received_at timestamptz NOT NULL,
  supersedes_id text REFERENCES affiliate_event(id), evidence_ref text NOT NULL,
  UNIQUE(program_id,external_event_id)
);
CREATE TABLE settlement (
  id text PRIMARY KEY, program_id text NOT NULL REFERENCES affiliate_program(id),
  external_payment_id text NOT NULL, amount_minor bigint NOT NULL, currency char(3) NOT NULL,
  received_at timestamptz, evidence_ref text NOT NULL, UNIQUE(program_id,external_payment_id)
);
CREATE TABLE settlement_allocation (
  settlement_id text REFERENCES settlement(id), affiliate_event_id text REFERENCES affiliate_event(id),
  amount_minor bigint NOT NULL, PRIMARY KEY(settlement_id,affiliate_event_id)
);
CREATE TABLE reward_entry (
  id text PRIMARY KEY, owner_id text NOT NULL REFERENCES principal(id), referral_id text REFERENCES referral(id),
  affiliate_event_id text REFERENCES affiliate_event(id), state text NOT NULL,
  amount_minor bigint NOT NULL, currency char(3) NOT NULL, evidence_ref text NOT NULL,
  reverses_id text REFERENCES reward_entry(id)
);
CREATE TABLE purchase_intent (
  id text PRIMARY KEY, owner_id text NOT NULL REFERENCES principal(id), quote_id text NOT NULL REFERENCES quote(id),
  execution_level text NOT NULL CHECK(execution_level IN ('E1','E2','E3','E4')),
  state text NOT NULL, version bigint NOT NULL CHECK(version>0),
  max_cash_due_minor bigint NOT NULL CHECK(max_cash_due_minor>=0), currency char(3) NOT NULL,
  address_ref text NOT NULL, payment_ref text NOT NULL, deadline timestamptz NOT NULL,
  mandate_ref text, constraints jsonb NOT NULL
);
CREATE TABLE approval (
  id text PRIMARY KEY, intent_id text NOT NULL REFERENCES purchase_intent(id), principal_id text NOT NULL REFERENCES principal(id),
  quote_hash text NOT NULL, scope_hash text NOT NULL, max_cash_due_minor bigint NOT NULL CHECK(max_cash_due_minor>=0),
  currency char(3) NOT NULL, approved_at timestamptz NOT NULL, expires_at timestamptz NOT NULL,
  revoked_at timestamptz, confirmation_evidence_ref text NOT NULL, CHECK(expires_at>approved_at)
);
CREATE TABLE order_record (
  id text PRIMARY KEY, intent_id text REFERENCES purchase_intent(id), owner_id text NOT NULL REFERENCES principal(id),
  seller_id text NOT NULL REFERENCES seller(id), merchant_order_id text NOT NULL,
  status text NOT NULL, charged_minor bigint NOT NULL CHECK(charged_minor>=0), currency char(3) NOT NULL,
  evidence_refs text[] NOT NULL, UNIQUE(seller_id,merchant_order_id)
);
CREATE TABLE order_line (
  id text PRIMARY KEY, order_id text NOT NULL REFERENCES order_record(id),
  variant_id text REFERENCES product_variant(id), offer_id text REFERENCES offer(id),
  quantity integer NOT NULL CHECK(quantity>0), charged_minor bigint NOT NULL CHECK(charged_minor>=0),
  promised_terms jsonb NOT NULL
);
CREATE TABLE post_purchase_case (
  id text PRIMARY KEY, order_id text NOT NULL REFERENCES order_record(id), line_id text REFERENCES order_line(id),
  kind text NOT NULL CHECK(kind IN ('tracking','cancellation','return','refund','chargeback')),
  state text NOT NULL, owner_role text NOT NULL, merchant_case_id text,
  evidence_refs text[] NOT NULL DEFAULT '{}', expected_amount_minor bigint, settled_amount_minor bigint
);
CREATE TABLE audit_event (
  id text PRIMARY KEY, principal_id text REFERENCES principal(id), action text NOT NULL,
  resource_kind text NOT NULL, resource_id text NOT NULL, occurred_at timestamptz NOT NULL,
  reason text, policy_version text, redacted_detail jsonb NOT NULL
);
CREATE TABLE incident (
  id text PRIMARY KEY, kind text NOT NULL, severity text NOT NULL,
  accountable_principal_id text REFERENCES principal(id), state text NOT NULL,
  affected_scope jsonb NOT NULL, evidence_refs text[] NOT NULL,
  opened_at timestamptz NOT NULL, closed_at timestamptz
);
CREATE TABLE privacy_request (
  id text PRIMARY KEY, principal_id text NOT NULL REFERENCES principal(id), kind text NOT NULL,
  state text NOT NULL, created_at timestamptz NOT NULL, completed_at timestamptz,
  receipt_refs text[] NOT NULL DEFAULT '{}'
);
CREATE TABLE deletion_tombstone (
  id text PRIMARY KEY, request_id text NOT NULL REFERENCES privacy_request(id),
  resource_kind text NOT NULL, resource_id_hash text NOT NULL,
  created_at timestamptz NOT NULL, purge_scope jsonb NOT NULL,
  UNIQUE(resource_kind,resource_id_hash)
);
-- Deployment gate: define service roles, grants, row-level policies, private query
-- filters, object-store ACLs, controlled retention deletion and migration tests.
-- Enabling RLS without correct policies is not included as a pretend security fix.

-- REV 1.2: decision compression and route augmentation (REFERENCE ONLY)
CREATE TABLE shopping_mission (
  id text PRIMARY KEY, owner_id text NOT NULL, title text NOT NULL,
  default_vendor_id text, status text NOT NULL, intent_json jsonb NOT NULL,
  opened_at timestamptz NOT NULL, closed_at timestamptz
);
CREATE TABLE purchase_route (
  id text PRIMARY KEY, mission_id text REFERENCES shopping_mission(id),
  quote_id text NOT NULL, offer_id text NOT NULL, seller_id text NOT NULL, variant_id text NOT NULL,
  seller_of_record text NOT NULL, recommendation_role text NOT NULL,
  cash_due_minor bigint, conditional_future_value_minor bigint NOT NULL DEFAULT 0, currency char(3) NOT NULL,
  service_profile_json jsonb NOT NULL, coverage_status text NOT NULL, explanation_json jsonb NOT NULL, created_at timestamptz NOT NULL
);
CREATE TABLE route_augmentation (
  id text PRIMARY KEY, route_id text NOT NULL REFERENCES purchase_route(id), kind text NOT NULL,
  consumer_label text NOT NULL, obligor text NOT NULL, user_value_minor bigint, platform_cost_minor bigint, currency char(3) NOT NULL,
  coverage_json jsonb NOT NULL, claim_process text, terms_url text, qualification_state text NOT NULL, evidence_refs jsonb NOT NULL
);
CREATE TABLE shopping_mission_outcome (
  id text PRIMARY KEY, mission_id text NOT NULL REFERENCES shopping_mission(id),
  external_research_after_recommendation boolean, manual_vendor_checks integer, recommendation_accepted boolean,
  chosen_route_id text, override_reason text, confidence_label text, correction_or_regret boolean, recorded_at timestamptz NOT NULL
);

COMMIT;
````
<!-- FILE-END: db/001_core.reference.sql -->

## Native source: data/state_machines.json

<!-- FILE-BEGIN: data/state_machines.json SHA256: 88d5459877d1c0cf1ba384089c7d4acd0be681e73f7769f2b1657dd4da80b3e0 -->
````json
{
  "acquisition": {
    "stages": [
      {
        "from": "RECEIVED",
        "entry": "Durable intake and original reference",
        "to": "VALIDATED",
        "exit_receipt": "URL and selected context validated",
        "failure_destination": "NEEDS_INPUT",
        "verification": "V03"
      },
      {
        "from": "VALIDATED",
        "entry": "Safe destination and declared target",
        "to": "POLICY_APPROVED",
        "exit_receipt": "Source policy, method and use permitted",
        "failure_destination": "POLICY_BLOCKED",
        "verification": "V02"
      },
      {
        "from": "POLICY_APPROVED",
        "entry": "Valid policy version and source capability",
        "to": "PLANNED",
        "exit_receipt": "Budget, context work key and resource plan recorded",
        "failure_destination": "BUDGET_BLOCKED",
        "verification": "V06"
      },
      {
        "from": "PLANNED",
        "entry": "Current lease and resource/spend reservation",
        "to": "ACQUIRED",
        "exit_receipt": "Fetch receipt and permitted artifact or typed source failure",
        "failure_destination": "SOURCE_BLOCKED",
        "verification": "V05"
      },
      {
        "from": "ACQUIRED",
        "entry": "Receipt plus available permitted content",
        "to": "EXTRACTED",
        "exit_receipt": "Versioned fields, context and conflicts",
        "failure_destination": "EXTRACTION_FAILED",
        "verification": "V05"
      },
      {
        "from": "EXTRACTED",
        "entry": "Field evidence and category context",
        "to": "NORMALIZED",
        "exit_receipt": "Typed money, units, identifiers and preserved unknowns",
        "failure_destination": "NEEDS_REVIEW",
        "verification": "V05"
      },
      {
        "from": "NORMALIZED",
        "entry": "Normalized listing/offer and candidate evidence",
        "to": "RESOLVED",
        "exit_receipt": "Same/different/provisional/unresolved decision recorded",
        "failure_destination": "NEEDS_REVIEW",
        "verification": "V08"
      },
      {
        "from": "RESOLVED",
        "entry": "Current assignment and publication rights",
        "to": "PUBLISHED",
        "exit_receipt": "Authorized read projections and dependent event committed",
        "failure_destination": "POLICY_BLOCKED",
        "verification": "V09"
      }
    ],
    "global_rules": [
      "A durable save survives every source-stage failure.",
      "Blocked states need a new valid prerequisite before resuming.",
      "Publication of an unresolved reference is allowed only without a false exact-product claim.",
      "Operation business state is separate from this stage cursor."
    ],
    "status": "specified_not_an_executing_workflow_engine"
  },
  "purchase": {
    "source": "reference.rules.PURCHASE_TRANSITIONS",
    "rules": [
      "OUTCOME_UNKNOWN cannot transition to SUBMITTING.",
      "Reconciliation must precede a known terminal outcome.",
      "Atomic spending and external execution are not implemented by the reference function."
    ]
  }
}
````
<!-- FILE-END: data/state_machines.json -->

## Native source: reference/basket_v1.py

<!-- FILE-BEGIN: reference/basket_v1.py SHA256: 3147fc1fa8844bd52040e32d39b277250683a0018215f4cbd2f77691a1f6f24b -->
````python
"""Offline Basket behavior examples; not a backend, vault, fetcher or email sender.

Pure functions make disputed release semantics testable. Persistence, provider
reconciliation, network validation and encryption must be implemented separately.
"""
from __future__ import annotations
from dataclasses import dataclass, replace
from datetime import datetime, date, timedelta, time, timezone
from decimal import Decimal
from hashlib import sha256
import json
from typing import Mapping, Sequence
from zoneinfo import ZoneInfo

class ContractError(ValueError):
    """Invalid input; callers must not infer a permissive default."""

def aware(value: datetime) -> datetime:
    if not isinstance(value, datetime) or value.tzinfo is None or value.utcoffset() is None:
        raise ContractError('timezone-aware datetime required')
    return value

def minor(value: int) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or not 0 <= value <= 9007199254740991:
        raise ContractError('bounded nonnegative integer minor units required')
    return value

def local_identity(retailer_id: str, product_key: str, variant_key: str) -> str:
    if not all(isinstance(x, str) and x.strip() for x in (retailer_id, product_key, variant_key)):
        raise ContractError('retailer/product/variant namespace required')
    return sha256(json.dumps([retailer_id,product_key,variant_key],separators=(',',':')).encode()).hexdigest()

def authorize_operation(manifest: Mapping, operation: str, *, owned: bool, role: str = "shopper") -> None:
    if operation not in manifest.get('allowed_operations',[]):
        raise ContractError('release_disabled')
    required_roles = manifest.get('operation_roles', {}).get(operation)
    if required_roles and role not in required_roles:
        raise ContractError('forbidden_role')
    if not owned:
        raise ContractError('forbidden')

def freshness(last_success: datetime | None, now: datetime, failures: int) -> str:
    aware(now)
    if isinstance(failures, bool) or not isinstance(failures,int) or failures < 0:
        raise ContractError('invalid failure count')
    if last_success is None:return 'unknown'
    age = now-aware(last_success)
    if age < timedelta(0):return 'unknown'
    if failures >= 2 or age > timedelta(hours=72):return 'stale'
    return 'fresh' if age <= timedelta(hours=24) else 'recent'

def qualify_observation(*, price: int | None, currency: str | None, variant_confirmed: bool,
                        conflict: bool, context_matches: bool, method: str,
                        previous_price: int | None = None, previous_currency: str | None = None,
                        independently_corroborated: bool = False) -> tuple[str,str]:
    if price is None or currency is None:return ('quarantined','low')
    minor(price)
    if not isinstance(currency,str) or len(currency)!=3 or not currency.isascii() or not currency.isalpha() or currency.upper()!=currency:
        return ('rejected','low')
    if not variant_confirmed or not context_matches or conflict:return ('quarantined','low')
    if previous_currency and previous_currency != currency:return ('quarantined','low')
    if previous_price is not None:
        minor(previous_price)
        if previous_price == 0 and price != 0:return ('quarantined','low')
        if previous_price and Decimal(abs(price-previous_price))/Decimal(previous_price) > Decimal('0.70'):
            return ('quarantined','low')
    if method not in ('feed','structured_page','adapter','browser','manual'):return ('rejected','low')
    if method in ('feed','structured_page') or independently_corroborated:return ('accepted','high')
    if method in ('adapter','browser','manual'):return ('accepted','medium')
    return ('quarantined','low')

@dataclass(frozen=True)
class WatchState:
    watch_id: str
    rule_version: int
    floor_minor: int | None
    currency: str
    last_seen_at: datetime | None = None
    last_stock: str = 'unknown'
    last_price_minor: int | None = None
    active: bool = True
    tracking_confirmed: bool = True
    seen_episode_keys: frozenset[str] = frozenset()

@dataclass(frozen=True)
class WatchEvent:
    key: str
    reasons: tuple[str,...]
    price_minor: int
    baseline_minor: int | None
    observed_at: datetime

def evaluate(state: WatchState, *, price: int, currency: str, stock: str,
             observed_at: datetime, now: datetime, observation_id: str,
             accepted: bool = True, confidence: str = 'high', failures: int = 0,
             any_drop: bool = True, target_minor: int | None = None,
             restock: bool = True) -> tuple[WatchState, WatchEvent | None]:
    minor(price);aware(observed_at);aware(now)
    if stock not in ('in_stock','out_of_stock','preorder','backorder','unknown'):raise ContractError('invalid stock')
    if target_minor is not None:minor(target_minor)
    if state.floor_minor is not None:minor(state.floor_minor)
    if (not state.active or not state.tracking_confirmed or not accepted or confidence not in ('high','medium')
        or state.currency!=currency or freshness(observed_at,now,failures)!='fresh'):
        return state,None
    if state.last_seen_at is not None and observed_at <= aware(state.last_seen_at):return state,None
    baseline = state.floor_minor
    reasons=[]
    # Price can be watched while OOS; stock is always shown, never inferred in-stock.
    if baseline is not None and any_drop and price < baseline:reasons.append('any_drop')
    if target_minor is not None and state.last_price_minor is not None and state.last_price_minor>target_minor and price<=target_minor:
        reasons.append('target')
    if restock and state.last_stock=='out_of_stock' and stock=='in_stock':reasons.append('restock')
    updated=replace(state,last_seen_at=observed_at,last_stock=stock,last_price_minor=price,
                    floor_minor=price if baseline is None else baseline)
    if not reasons:return updated,None
    raw=[state.watch_id,state.rule_version,observation_id,sorted(reasons)]
    key=sha256(json.dumps(raw,separators=(',',':')).encode()).hexdigest()
    if key in state.seen_episode_keys:return updated,None
    updated=replace(updated,seen_episode_keys=state.seen_episode_keys|{key},
                    floor_minor=min(price,baseline) if baseline is not None else price)
    return updated,WatchEvent(key,tuple(reasons),price,baseline,observed_at)

def reminder_schedule(*, item_id: str, revision: int, expiry_date: str | None,
                      expiry_instant: datetime | None, timezone_name: str,
                      now: datetime, windows: Sequence[int]=(14,7,3,1),
                      local_hour: int=9, active: bool=True, muted: bool=False) -> list[dict]:
    aware(now)
    if revision<1 or not item_id:raise ContractError('identity/revision required')
    if expiry_date and expiry_instant:raise ContractError('one expiry representation required')
    if not 0<=local_hour<=23:raise ContractError('invalid local hour')
    if any(isinstance(x,bool) or not isinstance(x,int) or not 0<=x<=365 for x in windows):raise ContractError('invalid window')
    if len(set(windows))!=len(windows):raise ContractError('duplicate windows')
    zone=ZoneInfo(timezone_name)
    if not active or muted or (not expiry_date and expiry_instant is None):return []
    if expiry_date:
        end_day=date.fromisoformat(expiry_date)
        expiry=datetime.combine(end_day+timedelta(days=1),time.min,zone)
    else:
        expiry=aware(expiry_instant).astimezone(zone)
        end_day=expiry.date()
    if now>=expiry:return []
    rows=[];past=[]
    for window in sorted(windows,reverse=True):
        at=datetime.combine(end_day-timedelta(days=window),time(local_hour),zone)
        if at>=expiry:continue
        rec={'item_id':item_id,'revision':revision,'window_days':window,'at':at.isoformat(),
             'key':f'{item_id}:{revision}:{window}:email','catch_up':False}
        if at < now:past.append(rec)
        else:rows.append(rec)
    if past:
        latest=max(past,key=lambda r:datetime.fromisoformat(r['at']))
        latest={**latest,'at':now.isoformat(),'catch_up':True}
        rows.insert(0,latest)
    return rows

def reminder_dispatch_allowed(job_revision: int,current_revision: int,status: str,muted: bool,
                              expires_at: datetime | None,now: datetime) -> bool:
    aware(now)
    return (job_revision==current_revision and status=='active' and not muted and
            expires_at is not None and now<aware(expires_at))

def value_breakdown(item_minor: int, immediate_discount_minor: int, shipping_minor: int | None,
                    tax_minor: int | None, *, purchased_tender_minor: int=0,
                    promotional_tender_minor: int=0, future_benefits: Sequence[Mapping]=(),
                    consumed_origin_ids: Sequence[str]=()) -> dict:
    for x in (item_minor,immediate_discount_minor,purchased_tender_minor,promotional_tender_minor):minor(x)
    if immediate_discount_minor>item_minor:raise ContractError('discount exceeds item')
    if shipping_minor is not None:minor(shipping_minor)
    if tax_minor is not None:minor(tax_minor)
    seen=set(consumed_origin_ids)
    if len(seen)!=len(consumed_origin_ids):raise ContractError('duplicate consumed value origin')
    future=0
    for b in future_benefits:
        origin=b.get('origin_id')
        if not origin or origin in seen:raise ContractError('duplicate value origin or earning/redemption double count')
        seen.add(origin);future+=minor(b['amount_minor'])
    subtotal=item_minor-immediate_discount_minor
    complete=shipping_minor is not None and tax_minor is not None
    total=subtotal+shipping_minor+tax_minor if complete else None
    if total is not None and purchased_tender_minor+promotional_tender_minor>total:raise ContractError('tender exceeds charge')
    return {'item_after_discount_minor':subtotal,'checkout_total_minor':total,
            'new_external_payment_minor':None if total is None else total-purchased_tender_minor-promotional_tender_minor,
            'owned_purchased_value_consumed_minor':purchased_tender_minor,
            'owned_promotional_value_consumed_minor':promotional_tender_minor,
            'future_conditional_face_value_minor':future,
            'face_value_scenario_minor':None if total is None else total-future,
            'complete':complete,'economic_cost_is_user_valued':True}

def compatible_routes(route_ids: Sequence[str], allowed_combinations: Sequence[frozenset[str]]=()) -> bool:
    # A supplied combination is a reference permission decision, not merchant truth.
    chosen=frozenset(route_ids)
    if len(chosen)!=len(route_ids):raise ContractError('duplicate route')
    return len(chosen)<=1 or chosen in allowed_combinations

def beta_decision(activation: Decimal, retention: Decimal, alert_value: Decimal, reliability: Decimal,
                  *, critical_defect: bool=False) -> str:
    rates=[activation,retention,alert_value,reliability]
    if any(not isinstance(x,Decimal) or not x.is_finite() or not 0<=x<=1 for x in rates):raise ContractError('finite decimal rates required')
    if critical_defect:return 'blocked_critical_defect'
    if reliability < Decimal('.70') or alert_value < Decimal('.10'):return 'pause_or_narrow'
    if reliability < Decimal('.90'):return 'hold_iterate_reliability'
    passed=sum([activation>=Decimal('.40'),retention>=Decimal('.25'),alert_value>=Decimal('.20'),reliability>=Decimal('.90')])
    return 'proceed_source_gate' if passed>=3 else 'iterate_behavior'


def next_reminder_revision(current_revision: int, before: Mapping, after: Mapping) -> int:
    """Reference revision rule; code/title edits do not recreate delivered reminders."""
    if isinstance(current_revision, bool) or not isinstance(current_revision, int) or current_revision < 1:
        raise ContractError('invalid schedule revision')
    scheduling_fields = ('expiry', 'reminder_days', 'reminder_local_hour', 'reminder_channel')
    changed = any(before.get(k) != after.get(k) for k in scheduling_fields)
    return current_revision + int(changed)
````
<!-- FILE-END: reference/basket_v1.py -->

## Native source: reference/rules.py

<!-- FILE-BEGIN: reference/rules.py SHA256: 57d54a3da84f5436546961969f6c93bd3e855641b8075eced4528e219f485727 -->
````python
"""Selected executable invariants, not production domain services.

This module intentionally has no network, credentials, database, model or payment
interface. Tests demonstrate rule semantics; they do not qualify merchant data,
authorization implementations, distributed transactions or production behavior.
"""
from __future__ import annotations
from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
from typing import Any, Mapping
import json
import re

class RuleError(ValueError):
    """Invalid or insufficient input for a reference rule."""

def minor(value: Any, *, name: str = 'amount', allow_none: bool = False) -> int | None:
    if value is None and allow_none:
        return None
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        raise RuleError(f'{name} must be a nonnegative integer minor-unit amount')
    return value

def currency(value: str) -> str:
    if not isinstance(value, str) or not re.fullmatch(r'[A-Z]{3}', value):
        raise RuleError('currency must be a three-letter uppercase code')
    return value

def utc(value: str | datetime) -> datetime:
    try:
        t = datetime.fromisoformat(value.replace('Z','+00:00')) if isinstance(value,str) else value
        if not isinstance(t, datetime) or t.tzinfo is None or t.utcoffset() is None:
            raise RuleError('timestamp requires a timezone')
        return t.astimezone(timezone.utc)
    except (ValueError, TypeError, AttributeError) as exc:
        raise RuleError('invalid timezone-aware timestamp') from exc

def request_hash(value: Mapping[str, Any]) -> str:
    try:
        payload = json.dumps(value, sort_keys=True, separators=(',',':'), allow_nan=False)
    except (TypeError, ValueError) as exc:
        raise RuleError('request is not finite JSON') from exc
    return sha256(payload.encode()).hexdigest()

def check_idempotency(stored_hash: str | None, request: Mapping[str, Any]) -> str:
    h=request_hash(request)
    if stored_hash is not None and stored_hash != h:
        raise RuleError('idempotency key reused with different payload')
    return h

def policy_allows(policy: Mapping[str, Any], *, method: str, use: str,
                  audience: str, fields: set[str], now: datetime) -> bool:
    try:
        return bool(policy.get('status') == 'active'
                    and utc(policy['starts_at']) <= utc(now) < utc(policy['valid_until'])
                    and method in policy.get('allowed_methods', [])
                    and use in policy.get('allowed_uses', [])
                    and audience == policy.get('audience')
                    and fields <= set(policy.get('field_allowlist', [])))
    except (KeyError, TypeError, RuleError):
        return False  # Invalid policy never grants permission.

HARD_ATTRIBUTES = ('brand','model','region','capacity','size','color','pack_count','bundle_contents','condition','instance_id')
def identity_relation(a: Mapping[str, Any], b: Mapping[str, Any]) -> tuple[str, list[str]]:
    """Conservative tiny resolver. Missing/conflicting evidence does not auto-merge.

    Inputs must already use normalized units/names. This is not a trained resolver.
    Equal identifiers require corroborating model/brand and nonconflicting attributes.
    """
    conflicts=[k for k in HARD_ATTRIBUTES if a.get(k) is not None and b.get(k) is not None and a[k]!=b[k]]
    if conflicts:
        if set(conflicts) <= {'color','size','capacity'} and a.get('brand') and a.get('model') and a.get('brand')==b.get('brand') and a.get('model')==b.get('model'):
            return 'same_model', conflicts
        return 'different', conflicts
    required=('brand','model','region','pack_count','condition')
    if any(a.get(k) is None or b.get(k) is None for k in required):
        return 'unresolved', []
    # An attribute only present on one side may hide a variant contradiction.
    if any((a.get(k) is None) != (b.get(k) is None) for k in HARD_ATTRIBUTES):
        return 'unresolved', []
    ids_a=a.get('identifiers',{}); ids_b=b.get('identifiers',{})
    shared=set(ids_a) & set(ids_b)
    if any(ids_a[k]!=ids_b[k] for k in shared):
        return 'unresolved', ['identifier_conflict']
    if any(ids_a[k] and ids_a[k]==ids_b[k] for k in shared):
        return 'same_variant', []
    return 'unresolved', []

@dataclass(frozen=True)
class QuoteResult:
    currency: str
    subtotal_minor: int
    discount_minor: int
    cash_due_minor: int | None
    conditional_return_minor: int
    unknown_fields: tuple[str,...]
    completeness: str

def calculate_quote(*, unit_minor: int, quantity: int, currency_code: str,
                    discount_bps: int=0, shipping_minor: int | None=0,
                    tax_minor: int | None=0, fee_minor: int | None=0,
                    conditional_return_minor: int=0) -> QuoteResult:
    unit=minor(unit_minor); cur=currency(currency_code)
    if isinstance(quantity,bool) or not isinstance(quantity,int) or quantity<1:
        raise RuleError('quantity must be a positive integer')
    if isinstance(discount_bps,bool) or not isinstance(discount_bps,int) or not 0<=discount_bps<=10000:
        raise RuleError('discount_bps outside [0,10000]')
    cashback=minor(conditional_return_minor,name='conditional return')
    subtotal=unit*quantity
    discount=int((Decimal(subtotal)*Decimal(discount_bps)/Decimal(10000)).quantize(Decimal('1'),rounding=ROUND_HALF_UP))
    costs={'shipping':minor(shipping_minor,allow_none=True),'tax':minor(tax_minor,allow_none=True),'fee':minor(fee_minor,allow_none=True)}
    unknown=tuple(k for k,v in costs.items() if v is None)
    cash=None if unknown else subtotal-discount+sum(costs.values())
    return QuoteResult(cur,subtotal,discount,cash,cashback,unknown,'incomplete' if unknown else 'complete')

def promo_eligible(rule: Mapping[str, Any], *, subtotal_minor: int, now: datetime,
                   owner_id: str | None, memberships: set[str], applied_codes: set[str]) -> bool:
    subtotal=minor(subtotal_minor)
    if rule.get('verified') is not True or utc(now)>=utc(rule['expires_at']):return False
    if rule.get('owner_id') is not None and owner_id != rule['owner_id']:return False
    if subtotal < minor(rule.get('minimum_minor',0)):return False
    if not set(rule.get('required_memberships',[])) <= memberships:return False
    if set(rule.get('exclusive_with',[])) & applied_codes:return False
    if applied_codes and rule.get('stackability') != 'allowed':return False
    return True

def watch_qualifies(rule: Mapping[str, Any], quote: QuoteResult, *, variant_id: str,
                    in_stock: bool | None, now: datetime) -> bool:
    # A normalized simple price-watch case; the recursive API grammar is not executed here.
    if rule.get('state') not in ('ACTIVE','VERIFYING'):return False
    if utc(now)>=utc(rule['expires_at']):return False
    if variant_id not in rule.get('target_ids',[]):return False
    if currency(rule['currency']) != quote.currency:return False
    if in_stock is not True:return False
    if rule.get('condition')=='back_in_stock':return True
    basis=rule.get('price_basis')
    if basis=='cash_due':value=quote.cash_due_minor
    elif basis=='item':value=quote.subtotal_minor-quote.discount_minor
    else:raise RuleError('conditional economic value requires a separate authorized valuation model')
    if value is None:return False
    threshold=minor(rule['threshold_minor'])
    if rule.get('condition')=='below':return value<threshold
    if rule.get('condition')=='at_or_below':return value<=threshold
    raise RuleError('unsupported predicate')

def episode_key(watch_id: str, version: int, subject: str, episode_id: str) -> str:
    return request_hash({'watch_id':watch_id,'version':version,'subject':subject,'episode_id':episode_id})

def rank_complete_offers(offers: list[dict[str,Any]]) -> tuple[list[dict[str,Any]],list[dict[str,Any]]]:
    """One-currency exact cash-due ranking; commission intentionally ignored."""
    complete=[]; incomplete=[]; currencies={currency(o['currency']) for o in offers}
    if len(currencies)>1:raise RuleError('mixed-currency ranking requires explicit FX basis')
    for o in offers:
        amount=minor(o.get('cash_due_minor'),allow_none=True)
        (complete if o.get('exact_match') is True and o.get('completeness')=='complete' and amount is not None else incomplete).append(o)
    return sorted(complete,key=lambda o:(o['cash_due_minor'],o['offer_id'])), incomplete

PURCHASE_TRANSITIONS={
 'DRAFT':{'PREPARING','CANCELED'},'PREPARING':{'QUOTED','FAILED','CANCELED'},
 'QUOTED':{'AWAITING_APPROVAL','REQUOTE_REQUIRED','CANCELED'},
 'AWAITING_APPROVAL':{'APPROVED','DENIED','REQUOTE_REQUIRED','CANCELED'},
 'APPROVED':{'RESERVED','REQUOTE_REQUIRED','CANCELED'},
 'RESERVED':{'SUBMITTING','REQUOTE_REQUIRED','CANCELED'},
 'SUBMITTING':{'CONFIRMED','OUTCOME_UNKNOWN','FAILED'},
 'OUTCOME_UNKNOWN':{'CONFIRMED','FAILED'}, # Only after independent reconciliation.
 'REQUOTE_REQUIRED':{'PREPARING','CANCELED'},'CONFIRMED':set(),
 'FAILED':set(),'DENIED':set(),'CANCELED':set()
}
def purchase_transition(current: str, target: str, *, reconciled: bool=False) -> str:
    if target not in PURCHASE_TRANSITIONS.get(current,set()):raise RuleError('invalid purchase transition')
    if current=='OUTCOME_UNKNOWN' and not reconciled:raise RuleError('reconciliation required')
    return target

def authorize_purchase(*, quote: Mapping[str,Any], approval: Mapping[str,Any], now: datetime,
                       expected_quote_hash: str, intent_id: str, available_budget_minor: int) -> int:
    """Pure preflight example, NOT atomic reservation, authentication or execution."""
    if quote.get('completeness')!='complete' or quote.get('invalidated'):raise RuleError('quote not executable')
    if utc(now)>=utc(quote['expires_at']) or utc(now)>=utc(approval['expires_at']):raise RuleError('expired quote or approval')
    if approval.get('revoked'):raise RuleError('approval revoked')
    if approval.get('intent_id')!=intent_id:raise RuleError('wrong intent')
    if quote.get('quote_hash') != expected_quote_hash or approval.get('quote_hash') != expected_quote_hash:raise RuleError('quote hash mismatch')
    if currency(quote['currency']) != currency(approval['currency']):raise RuleError('currency mismatch')
    amount=minor(quote['cash_due_minor']); cap=minor(approval['max_cash_due_minor'])
    if amount>cap or amount>minor(available_budget_minor):raise RuleError('amount exceeds authorization or budget')
    return amount

def workload(*, active_contexts: int, checks_daily: int, cold_contexts: int,
             cold_interval_days: int, days: int, browser_share: Decimal,
             browser_seconds: int, artifact_bytes: int) -> dict[str,Decimal]:
    vals=[active_contexts,checks_daily,cold_contexts,days,browser_seconds,artifact_bytes]
    for v in vals:minor(v)
    if not isinstance(cold_interval_days,int) or isinstance(cold_interval_days,bool) or cold_interval_days<=0:raise RuleError('invalid cold interval')
    if not browser_share.is_finite() or not Decimal(0)<=browser_share<=Decimal(1):raise RuleError('invalid browser share')
    total=Decimal(active_contexts*checks_daily*days)+Decimal(cold_contexts*days)/Decimal(cold_interval_days)
    return {'checks':total,'browser_hours':total*browser_share*Decimal(browser_seconds)/Decimal(3600),'artifact_GB':total*Decimal(artifact_bytes)/Decimal(10**9)}
````
<!-- FILE-END: reference/rules.py -->

## Native source: requirements-dev.txt

<!-- FILE-BEGIN: requirements-dev.txt SHA256: 848ee74d46f02cb3ae7e16e1ec8abceef2f79604a2865f80fff6c31fb2847a34 -->
````text
pytest>=8,<10
jsonschema>=4,<5
PyYAML>=6,<7
````
<!-- FILE-END: requirements-dev.txt -->





## Native source: `agent/alpha_scenarios.json`

SHA256: `e809fb60d27b0908e1cbacd2267010294d8efe220a0abe2ce3baed0b6b07b984`

`````json
{
  "version": "FA-0.1.0-candidate",
  "independent_review": "not obtained",
  "level": "integration acceptance readiness; no actual backend driver delivered",
  "fixture": "agent/fixtures/alpha_base.json",
  "cases": [
    {
      "id": "FA-AUTH-01",
      "title": "Unauthenticated protected list is denied",
      "packet": "P05",
      "requirements": [
        "BK-API-001"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "request",
          "params": {
            "method": "GET",
            "path": "/watches",
            "actor": "anonymous",
            "body": null,
            "headers": {}
          },
          "assertions": [
            {
              "path": "/status",
              "op": "eq",
              "value": 401
            },
            {
              "path": "/body/items",
              "op": "absent"
            }
          ],
          "step_id": 1
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-AUTH-02",
      "title": "Revoked session cannot read private records",
      "packet": "P05",
      "requirements": [
        "BK-API-001",
        "SH-SEC-001"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "revoke_session",
          "params": {
            "actor": "alice"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "request",
          "params": {
            "method": "GET",
            "path": "/wallet",
            "actor": "alice",
            "body": null,
            "headers": {}
          },
          "assertions": [
            {
              "path": "/status",
              "op": "eq",
              "value": 401
            }
          ],
          "step_id": 2
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-AUTH-03",
      "title": "Owner field cannot impersonate another principal",
      "packet": "P05",
      "requirements": [
        "BK-API-001"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "request",
          "params": {
            "method": "POST",
            "path": "/captures/resolve",
            "actor": "alice",
            "body": {
              "source_url": "https://merchant.test/item-a",
              "source_type": "retailer",
              "channel": "paste",
              "selection": {
                "quantity": 1
              },
              "owner_id": "bob"
            },
            "headers": {
              "Idempotency-Key": "fixture-step-1"
            }
          },
          "assertions": [
            {
              "path": "/status",
              "op": "eq",
              "value": 400
            }
          ],
          "step_id": 1
        },
        {
          "action": "inspect",
          "params": {
            "kind": "database"
          },
          "assertions": [
            {
              "path": "/captures_created",
              "op": "eq",
              "value": 0
            }
          ],
          "step_id": 2
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-AUTH-04",
      "title": "Cross-owner detail read does not disclose a watch",
      "packet": "P05",
      "requirements": [
        "BK-API-001",
        "SH-SEC-001"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "request",
          "params": {
            "method": "GET",
            "path": "/watches/@watch-a",
            "actor": "bob",
            "body": null,
            "headers": {}
          },
          "assertions": [
            {
              "path": "/status",
              "op": "one_of",
              "value": [
                403,
                404
              ]
            },
            {
              "path": "/body/title",
              "op": "absent"
            }
          ],
          "step_id": 1
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-AUTH-05",
      "title": "Cross-owner mutation has no effect",
      "packet": "P05",
      "requirements": [
        "BK-API-001"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "request",
          "params": {
            "method": "PATCH",
            "path": "/watches/@watch-a",
            "actor": "bob",
            "body": {
              "expected_version": 1,
              "notes": "stolen"
            },
            "headers": {
              "Idempotency-Key": "cross-edit"
            }
          },
          "assertions": [
            {
              "path": "/status",
              "op": "one_of",
              "value": [
                403,
                404
              ]
            }
          ],
          "step_id": 1
        },
        {
          "action": "inspect",
          "params": {
            "kind": "watches"
          },
          "assertions": [
            {
              "path": "/watch-a/notes",
              "op": "eq",
              "value": "original"
            }
          ],
          "step_id": 2
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-AUTH-06",
      "title": "Cross-owner delete cannot remove data",
      "packet": "P05",
      "requirements": [
        "BK-API-001"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "request",
          "params": {
            "method": "DELETE",
            "path": "/wallet/@wallet-a",
            "actor": "bob",
            "body": null,
            "headers": {
              "Idempotency-Key": "cross-delete",
              "If-Match": "\"1\""
            }
          },
          "assertions": [
            {
              "path": "/status",
              "op": "one_of",
              "value": [
                403,
                404
              ]
            }
          ],
          "step_id": 1
        },
        {
          "action": "inspect",
          "params": {
            "kind": "wallet"
          },
          "assertions": [
            {
              "path": "/wallet-a/amount_minor",
              "op": "eq",
              "value": 4000
            }
          ],
          "step_id": 2
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-AUTH-07",
      "title": "Shopper cannot act as operator",
      "packet": "P05",
      "requirements": [
        "BK-API-002"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "request",
          "params": {
            "method": "POST",
            "path": "/admin/retailers/@retailer-a/controls",
            "actor": "alice",
            "body": {
              "action": "pause",
              "capabilities": [
                "price"
              ],
              "expected_version": 1,
              "reason": "Permission denial test",
              "qualification_ref": null
            },
            "headers": {
              "Idempotency-Key": "denied-control"
            }
          },
          "assertions": [
            {
              "path": "/status",
              "op": "eq",
              "value": 403
            }
          ],
          "step_id": 1
        },
        {
          "action": "inspect",
          "params": {
            "kind": "sources"
          },
          "assertions": [
            {
              "path": "/source-a/enabled",
              "op": "eq",
              "value": true
            }
          ],
          "step_id": 2
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-AUTH-08",
      "title": "Private lists exclude another owner",
      "packet": "P05",
      "requirements": [
        "BK-API-001"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "request",
          "params": {
            "method": "GET",
            "path": "/watches",
            "actor": "alice",
            "body": null,
            "headers": {}
          },
          "assertions": [
            {
              "path": "/status",
              "op": "eq",
              "value": 200
            }
          ],
          "step_id": 1
        },
        {
          "action": "project_response",
          "params": {
            "projection": "watch_aliases"
          },
          "assertions": [
            {
              "path": "/items",
              "op": "eq",
              "value": [
                "watch-a"
              ]
            }
          ],
          "step_id": 2
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-DATA-01",
      "title": "Same command key and body has one effect",
      "packet": "P05",
      "requirements": [
        "SH-DAT-003"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "command",
          "params": {
            "actor": "alice",
            "idempotency_key": "k1",
            "operation": "watch.note",
            "watch": "watch-a",
            "expected_version": 1,
            "notes": "one"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "command",
          "params": {
            "actor": "alice",
            "idempotency_key": "k1",
            "operation": "watch.note",
            "watch": "watch-a",
            "expected_version": 1,
            "notes": "one"
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "database"
          },
          "assertions": [
            {
              "path": "/watch_note_mutations",
              "op": "eq",
              "value": 1
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-DATA-02",
      "title": "Reusing command key with different body conflicts",
      "packet": "P05",
      "requirements": [
        "SH-DAT-003"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "command",
          "params": {
            "actor": "alice",
            "idempotency_key": "k1",
            "operation": "watch.note",
            "watch": "watch-a",
            "expected_version": 1,
            "notes": "one"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "command",
          "params": {
            "actor": "alice",
            "idempotency_key": "k1",
            "operation": "watch.note",
            "watch": "watch-a",
            "expected_version": 1,
            "notes": "two"
          },
          "assertions": [
            {
              "path": "/status",
              "op": "eq",
              "value": 409
            }
          ],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "watches"
          },
          "assertions": [
            {
              "path": "/watch-a/notes",
              "op": "eq",
              "value": "one"
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-DATA-03",
      "title": "Stale version cannot overwrite a later edit",
      "packet": "P05",
      "requirements": [
        "BK-API-001",
        "SH-DAT-003"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "command",
          "params": {
            "actor": "alice",
            "operation": "watch.note",
            "watch": "watch-a",
            "expected_version": 1,
            "notes": "new"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "command",
          "params": {
            "actor": "alice",
            "operation": "watch.note",
            "watch": "watch-a",
            "expected_version": 1,
            "notes": "old"
          },
          "assertions": [
            {
              "path": "/status",
              "op": "eq",
              "value": 409
            }
          ],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "watches"
          },
          "assertions": [
            {
              "path": "/watch-a/notes",
              "op": "eq",
              "value": "new"
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-DATA-04",
      "title": "Crash before transaction commit has no partial state",
      "packet": "P05",
      "requirements": [
        "SH-DAT-005"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "arm_fault",
          "params": {
            "point": "before-watch-commit",
            "mode": "terminate-worker"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "command",
          "params": {
            "actor": "alice",
            "operation": "watch.note",
            "watch": "watch-a",
            "expected_version": 1,
            "notes": "new"
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "restart",
          "params": {},
          "assertions": [],
          "step_id": 3
        },
        {
          "action": "inspect",
          "params": {
            "kind": "watches"
          },
          "assertions": [
            {
              "path": "/watch-a/notes",
              "op": "eq",
              "value": "original"
            },
            {
              "path": "/watch-a/version",
              "op": "eq",
              "value": 1
            }
          ],
          "step_id": 4
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-DATA-05",
      "title": "List responses never disclose Wallet secret",
      "packet": "P05",
      "requirements": [
        "WA-05",
        "BK-WAL-003"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "request",
          "params": {
            "method": "GET",
            "path": "/wallet",
            "actor": "alice",
            "body": null,
            "headers": {}
          },
          "assertions": [
            {
              "path": "/status",
              "op": "eq",
              "value": 200
            }
          ],
          "step_id": 1
        },
        {
          "action": "project_response",
          "params": {
            "projection": "wallet_secret_fields"
          },
          "assertions": [
            {
              "path": "/plaintext_codes",
              "op": "eq",
              "value": []
            },
            {
              "path": "/ciphertexts",
              "op": "eq",
              "value": []
            }
          ],
          "step_id": 2
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-DATA-06",
      "title": "Only owner explicitly reveals a test secret",
      "packet": "P05",
      "requirements": [
        "WA-05",
        "BK-API-001"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "reveal",
          "params": {
            "actor": "bob",
            "wallet": "wallet-code"
          },
          "assertions": [
            {
              "path": "/status",
              "op": "one_of",
              "value": [
                403,
                404
              ]
            }
          ],
          "step_id": 1
        },
        {
          "action": "reveal",
          "params": {
            "actor": "alice",
            "wallet": "wallet-code"
          },
          "assertions": [
            {
              "path": "/status",
              "op": "eq",
              "value": 200
            },
            {
              "path": "/headers/cache-control",
              "op": "eq",
              "value": "no-store"
            },
            {
              "path": "/code",
              "op": "eq",
              "value": "TEST-ONLY-NOT-REDEEMABLE"
            }
          ],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "audit"
          },
          "assertions": [
            {
              "path": "/secret_reveals",
              "op": "eq",
              "value": 1
            },
            {
              "path": "/logged_secret_values",
              "op": "eq",
              "value": []
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-DATA-07",
      "title": "Deletion tombstone prevents restore resurrection",
      "packet": "P05",
      "requirements": [
        "SH-SEC-004",
        "SH-OPS-003"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "backup",
          "params": {
            "name": "before-delete"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "delete_account",
          "params": {
            "actor": "alice"
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "restore_isolated",
          "params": {
            "name": "before-delete",
            "apply_tombstones": true
          },
          "assertions": [],
          "step_id": 3
        },
        {
          "action": "inspect",
          "params": {
            "kind": "database"
          },
          "assertions": [
            {
              "path": "/alice_visible_records",
              "op": "eq",
              "value": 0
            },
            {
              "path": "/alice_secret_values",
              "op": "eq",
              "value": []
            }
          ],
          "step_id": 4
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-DATA-08",
      "title": "V2 sidecar preserves local identities and historical series",
      "packet": "P10",
      "requirements": [
        "BK-ID-001",
        "BK-MIG-001"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "migrate",
          "params": {
            "target": "v2_sidecar_only"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "inspect",
          "params": {
            "kind": "identity"
          },
          "assertions": [
            {
              "path": "/v1_watch_ids",
              "op": "eq",
              "value": [
                "watch-a",
                "watch-b"
              ]
            },
            {
              "path": "/cross_retailer_alerts",
              "op": "eq",
              "value": 0
            },
            {
              "path": "/local_history_rows",
              "op": "eq",
              "value": 2
            }
          ],
          "step_id": 2
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V2_MIGRATION"
    },
    {
      "id": "FA-SOURCE-01",
      "title": "A blocked source still leaves a durable save",
      "packet": "P06",
      "requirements": [
        "SF-06",
        "SH-INT-001"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "capture",
          "params": {
            "actor": "alice",
            "url": "https://blocked.test/real-reference",
            "title": "My desired item",
            "source_response": "403"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "inspect",
          "params": {
            "kind": "captures"
          },
          "assertions": [
            {
              "path": "/latest/preserved",
              "op": "eq",
              "value": true
            },
            {
              "path": "/latest/tracking",
              "op": "eq",
              "value": "manual_only"
            },
            {
              "path": "/latest/accepted_price",
              "op": "eq",
              "value": null
            }
          ],
          "step_id": 2
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-SOURCE-02",
      "title": "Creator provenance and selected variant survive resolution",
      "packet": "P06",
      "requirements": [
        "SF-02",
        "SF-04"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "capture",
          "params": {
            "actor": "alice",
            "url": "https://creator.test/link/42",
            "resolved_url": "https://merchant.test/item?variant=42&utm_source=creator",
            "selected_variant": "42"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "inspect",
          "params": {
            "kind": "captures"
          },
          "assertions": [
            {
              "path": "/latest/original_url",
              "op": "eq",
              "value": "https://creator.test/link/42"
            },
            {
              "path": "/latest/canonical_url",
              "op": "eq",
              "value": "https://merchant.test/item?variant=42"
            }
          ],
          "step_id": 2
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-SOURCE-03",
      "title": "Wrong size cannot update selected-size history",
      "packet": "P06",
      "requirements": [
        "SF-05",
        "PE-02"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "observe",
          "params": {
            "id": "o1",
            "watch": "watch-a",
            "price_minor": 10000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:00:00Z",
            "variant": "variant-a-M",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "inspect",
          "params": {
            "kind": "watches"
          },
          "assertions": [
            {
              "path": "/watch-a/last_price_minor",
              "op": "eq",
              "value": 12000
            }
          ],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/new_episode_count",
              "op": "eq",
              "value": 0
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-SOURCE-04",
      "title": "Generic offer is not exact variant evidence",
      "packet": "P06",
      "requirements": [
        "SH-NET-002",
        "PE-03"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "observe",
          "params": {
            "id": "o1",
            "watch": "watch-a",
            "price_minor": 10000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:00:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": false
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "inspect",
          "params": {
            "kind": "watches"
          },
          "assertions": [
            {
              "path": "/watch-a/last_price_minor",
              "op": "eq",
              "value": 12000
            }
          ],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/new_episode_count",
              "op": "eq",
              "value": 0
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-SOURCE-05",
      "title": "Missing currency is never assumed USD",
      "packet": "P06",
      "requirements": [
        "PE-02"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "observe",
          "params": {
            "id": "o1",
            "watch": "watch-a",
            "price_minor": 10000,
            "currency": null,
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:00:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "inspect",
          "params": {
            "kind": "watches"
          },
          "assertions": [
            {
              "path": "/watch-a/last_price_minor",
              "op": "eq",
              "value": 12000
            }
          ],
          "step_id": 2
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-SOURCE-06",
      "title": "Missing price cannot create a free-price alert",
      "packet": "P06",
      "requirements": [
        "SH-NET-002",
        "PE-02"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "observe",
          "params": {
            "id": "o1",
            "watch": "watch-a",
            "price_minor": null,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:00:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "inspect",
          "params": {
            "kind": "watches"
          },
          "assertions": [
            {
              "path": "/watch-a/last_price_minor",
              "op": "eq",
              "value": 12000
            }
          ],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/new_episode_count",
              "op": "eq",
              "value": 0
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-SOURCE-07",
      "title": "Regionalized source cannot overwrite domestic basis",
      "packet": "P06",
      "requirements": [
        "PE-02",
        "SH-ACQ-002"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "observe",
          "params": {
            "id": "o1",
            "watch": "watch-a",
            "price_minor": 5800,
            "currency": "EUR",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:00:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "DE",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "inspect",
          "params": {
            "kind": "watches"
          },
          "assertions": [
            {
              "path": "/watch-a/currency",
              "op": "eq",
              "value": "USD"
            },
            {
              "path": "/watch-a/last_price_minor",
              "op": "eq",
              "value": 12000
            }
          ],
          "step_id": 2
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-SOURCE-08",
      "title": "Withdrawn access policy prevents a new fetch",
      "packet": "P06",
      "requirements": [
        "SH-SRC-003",
        "PE-05"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "source_policy",
          "params": {
            "source": "source-a",
            "access": "denied"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "run_due_checks",
          "params": {},
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "transport"
          },
          "assertions": [
            {
              "path": "/source-a/request_count",
              "op": "eq",
              "value": 0
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-SOURCE-09",
      "title": "Kill switch suppresses only affected source",
      "packet": "P06",
      "requirements": [
        "OP-01"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "source_control",
          "params": {
            "source": "source-a",
            "enabled": false
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "run_due_checks",
          "params": {},
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "transport"
          },
          "assertions": [
            {
              "path": "/source-a/request_count",
              "op": "eq",
              "value": 0
            },
            {
              "path": "/source-b/request_count",
              "op": "eq",
              "value": 1
            }
          ],
          "step_id": 3
        },
        {
          "action": "inspect",
          "params": {
            "kind": "watches"
          },
          "assertions": [
            {
              "path": "/watch-a/exists",
              "op": "eq",
              "value": true
            }
          ],
          "step_id": 4
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-SOURCE-10",
      "title": "Large change enters review before alert or accepted history",
      "packet": "P06",
      "requirements": [
        "PE-04"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "observe",
          "params": {
            "id": "o1",
            "watch": "watch-a",
            "price_minor": 1000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:00:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "inspect",
          "params": {
            "kind": "observations"
          },
          "assertions": [
            {
              "path": "/o1/decision",
              "op": "eq",
              "value": "quarantined"
            }
          ],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "watches"
          },
          "assertions": [
            {
              "path": "/watch-a/last_price_minor",
              "op": "eq",
              "value": 12000
            }
          ],
          "step_id": 3
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/new_episode_count",
              "op": "eq",
              "value": 0
            }
          ],
          "step_id": 4
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-SOURCE-11",
      "title": "Correction is append-only and retains original evidence",
      "packet": "P06",
      "requirements": [
        "OP-02",
        "SH-DAT-002"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "observe",
          "params": {
            "id": "o1",
            "watch": "watch-a",
            "price_minor": 1000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:00:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "correct_observation",
          "params": {
            "id": "o1",
            "actor": "operator",
            "price_minor": 11000,
            "reason": "independent fixture corroboration"
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "observations"
          },
          "assertions": [
            {
              "path": "/o1/price_minor",
              "op": "eq",
              "value": 1000
            },
            {
              "path": "/latest/supersedes",
              "op": "eq",
              "value": "o1"
            }
          ],
          "step_id": 3
        },
        {
          "action": "inspect",
          "params": {
            "kind": "audit"
          },
          "assertions": [
            {
              "path": "/observation_corrections",
              "op": "eq",
              "value": 1
            }
          ],
          "step_id": 4
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-SOURCE-12",
      "title": "Late observation cannot roll current price backward",
      "packet": "P06",
      "requirements": [
        "BK-ALT-002"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "observe",
          "params": {
            "id": "o1",
            "watch": "watch-a",
            "price_minor": 11000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:00:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "observe",
          "params": {
            "id": "o2",
            "watch": "watch-a",
            "price_minor": 9000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T16:30:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "watches"
          },
          "assertions": [
            {
              "path": "/watch-a/last_price_minor",
              "op": "eq",
              "value": 11000
            }
          ],
          "step_id": 3
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/new_episode_count",
              "op": "eq",
              "value": 1
            }
          ],
          "step_id": 4
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-SOURCE-13",
      "title": "Unchanged observations advance freshness without price events",
      "packet": "P06",
      "requirements": [
        "SH-INTEL-001",
        "PE-03"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "observe",
          "params": {
            "id": "o1",
            "watch": "watch-a",
            "price_minor": 12000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:00:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "inspect",
          "params": {
            "kind": "watches"
          },
          "assertions": [
            {
              "path": "/watch-a/last_observed_at",
              "op": "eq",
              "value": "2026-10-05T17:00:00Z"
            }
          ],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/new_episode_count",
              "op": "eq",
              "value": 0
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-SOURCE-14",
      "title": "Two failed due windows create stale state and suppress new alerts",
      "packet": "P06",
      "requirements": [
        "BK-OBS-001"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "check_failed",
          "params": {
            "source": "source-a",
            "window": "w1"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "check_failed",
          "params": {
            "source": "source-a",
            "window": "w2"
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "watches"
          },
          "assertions": [
            {
              "path": "/watch-a/freshness",
              "op": "eq",
              "value": "stale"
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-SOURCE-15",
      "title": "Shared public work coalesces but private audiences do not",
      "packet": "P06",
      "requirements": [
        "SH-ACQ-005"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "configure_checks",
          "params": {
            "same_public_context_users": [
              "alice",
              "bob"
            ],
            "private_context_users": [
              "alice",
              "bob"
            ]
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "run_due_checks",
          "params": {},
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "transport"
          },
          "assertions": [
            {
              "path": "/public_requests",
              "op": "eq",
              "value": 1
            },
            {
              "path": "/private_requests",
              "op": "eq",
              "value": 2
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-SOURCE-16",
      "title": "Missed undispatched window remains in reliability denominator",
      "packet": "P06",
      "requirements": [
        "PE-01",
        "PE-06"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "configure_checks",
          "params": {
            "due_windows": 4,
            "dispatch_limit": 3
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "run_due_checks",
          "params": {},
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "windows"
          },
          "assertions": [
            {
              "path": "/due",
              "op": "eq",
              "value": 4
            },
            {
              "path": "/dispatched",
              "op": "eq",
              "value": 3
            },
            {
              "path": "/missed",
              "op": "eq",
              "value": 1
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-SOURCE-17",
      "title": "Exhausted budget prevents new dispatch and repeated repair",
      "packet": "P06",
      "requirements": [
        "SH-ACQ-006",
        "SH-OPS-003"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "set_budget",
          "params": {
            "source": "source-a",
            "remaining_requests": 0
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "run_due_checks",
          "params": {},
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "transport"
          },
          "assertions": [
            {
              "path": "/source-a/request_count",
              "op": "eq",
              "value": 0
            }
          ],
          "step_id": 3
        },
        {
          "action": "inspect",
          "params": {
            "kind": "jobs"
          },
          "assertions": [
            {
              "path": "/source-a/state",
              "op": "eq",
              "value": "budget_deferred"
            }
          ],
          "step_id": 4
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-ALERT-01",
      "title": "New lows produce two episodes from repeated prices",
      "packet": "P07",
      "requirements": [
        "BK-ALT-001",
        "OP-04"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "observe",
          "params": {
            "id": "o1",
            "watch": "watch-a",
            "price_minor": 11000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:00:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "observe",
          "params": {
            "id": "o2",
            "watch": "watch-a",
            "price_minor": 11000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:01:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "observe",
          "params": {
            "id": "o3",
            "watch": "watch-a",
            "price_minor": 10500,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:02:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 3
        },
        {
          "action": "run_jobs",
          "params": {},
          "assertions": [],
          "step_id": 4
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/new_episode_count",
              "op": "eq",
              "value": 2
            },
            {
              "path": "/provider_submit_count",
              "op": "eq",
              "value": 2
            }
          ],
          "step_id": 5
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-ALERT-02",
      "title": "Bounce to previous notified low creates no new episode",
      "packet": "P07",
      "requirements": [
        "BK-ALT-001"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "observe",
          "params": {
            "id": "o1",
            "watch": "watch-a",
            "price_minor": 10000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:00:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "observe",
          "params": {
            "id": "o2",
            "watch": "watch-a",
            "price_minor": 12000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:01:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "observe",
          "params": {
            "id": "o3",
            "watch": "watch-a",
            "price_minor": 10000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:02:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 3
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/new_episode_count",
              "op": "eq",
              "value": 1
            }
          ],
          "step_id": 4
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-ALERT-03",
      "title": "First accepted price creates a baseline not a historical drop",
      "packet": "P07",
      "requirements": [
        "SH-WAT-003"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "clear_baseline",
          "params": {
            "watch": "watch-a"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "observe",
          "params": {
            "id": "o1",
            "watch": "watch-a",
            "price_minor": 11000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:00:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/new_episode_count",
              "op": "eq",
              "value": 0
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-ALERT-04",
      "title": "Unknown-to-in-stock is not a restock event",
      "packet": "P07",
      "requirements": [
        "SF-05",
        "SH-WAT-003"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "set_prior_stock",
          "params": {
            "watch": "watch-a",
            "stock": "unknown"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "observe",
          "params": {
            "id": "o1",
            "watch": "watch-a",
            "price_minor": 12000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:00:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/new_episode_count",
              "op": "eq",
              "value": 0
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-ALERT-05",
      "title": "Confirmed out-to-in-stock alerts once",
      "packet": "P07",
      "requirements": [
        "SH-WAT-003",
        "OP-04"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "set_prior_stock",
          "params": {
            "watch": "watch-a",
            "stock": "out_of_stock"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "observe",
          "params": {
            "id": "o1",
            "watch": "watch-a",
            "price_minor": 12000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:00:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "observe",
          "params": {
            "id": "o2",
            "watch": "watch-a",
            "price_minor": 12000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:01:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 3
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/new_episode_count",
              "op": "eq",
              "value": 1
            }
          ],
          "step_id": 4
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-ALERT-06",
      "title": "Paused or deleted watch cannot receive a new alert",
      "packet": "P07",
      "requirements": [
        "BK-ALT-002",
        "WL-05"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "set_lifecycle",
          "params": {
            "watch": "watch-a",
            "state": "paused"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "observe",
          "params": {
            "id": "o1",
            "watch": "watch-a",
            "price_minor": 11000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:00:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "delete_watch",
          "params": {
            "watch": "watch-a",
            "actor": "alice"
          },
          "assertions": [],
          "step_id": 3
        },
        {
          "action": "observe",
          "params": {
            "id": "o2",
            "watch": "watch-a",
            "price_minor": 10000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:01:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 4
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/new_episode_count",
              "op": "eq",
              "value": 0
            }
          ],
          "step_id": 5
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-ALERT-07",
      "title": "Crash before outbox commit cannot leave an orphan event",
      "packet": "P07",
      "requirements": [
        "SH-WAT-007",
        "OP-04"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "arm_fault",
          "params": {
            "point": "before-episode-outbox-commit",
            "mode": "terminate-worker"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "observe",
          "params": {
            "id": "o1",
            "watch": "watch-a",
            "price_minor": 11000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:00:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "restart",
          "params": {},
          "assertions": [],
          "step_id": 3
        },
        {
          "action": "run_jobs",
          "params": {},
          "assertions": [],
          "step_id": 4
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/orphan_episode_count",
              "op": "eq",
              "value": 0
            },
            {
              "path": "/orphan_outbox_count",
              "op": "eq",
              "value": 0
            }
          ],
          "step_id": 5
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-ALERT-08",
      "title": "Crash after provider acceptance reconciles rather than resends",
      "packet": "P07",
      "requirements": [
        "BK-ALT-003",
        "OP-04"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "provider_mode",
          "params": {
            "accept_then_timeout": true,
            "status_lookup": "accepted"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "observe",
          "params": {
            "id": "o1",
            "watch": "watch-a",
            "price_minor": 11000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:00:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "run_jobs",
          "params": {},
          "assertions": [],
          "step_id": 3
        },
        {
          "action": "restart",
          "params": {},
          "assertions": [],
          "step_id": 4
        },
        {
          "action": "run_jobs",
          "params": {},
          "assertions": [],
          "step_id": 5
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/provider_submit_count",
              "op": "eq",
              "value": 1
            },
            {
              "path": "/latest_delivery_state",
              "op": "eq",
              "value": "accepted"
            }
          ],
          "step_id": 6
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-ALERT-09",
      "title": "Unreconciled provider timeout remains unknown",
      "packet": "P07",
      "requirements": [
        "BK-ALT-003"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "provider_mode",
          "params": {
            "accept_then_timeout": true,
            "status_lookup": "unavailable"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "observe",
          "params": {
            "id": "o1",
            "watch": "watch-a",
            "price_minor": 11000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:00:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "run_jobs",
          "params": {},
          "assertions": [],
          "step_id": 3
        },
        {
          "action": "run_jobs",
          "params": {},
          "assertions": [],
          "step_id": 4
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/provider_submit_count",
              "op": "eq",
              "value": 1
            },
            {
              "path": "/latest_delivery_state",
              "op": "eq",
              "value": "unknown"
            }
          ],
          "step_id": 5
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-ALERT-10",
      "title": "Quiet-hour delay revalidates the qualifying price",
      "packet": "P07",
      "requirements": [
        "SH-WAT-006"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "quiet_hours",
          "params": {
            "active_now": true
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "observe",
          "params": {
            "id": "o1",
            "watch": "watch-a",
            "price_minor": 11000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:00:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "run_jobs",
          "params": {},
          "assertions": [],
          "step_id": 3
        },
        {
          "action": "observe",
          "params": {
            "id": "o2",
            "watch": "watch-a",
            "price_minor": 12000,
            "currency": "USD",
            "stock": "in_stock",
            "observed_at": "2026-10-05T17:01:00Z",
            "variant": "variant-a-S",
            "source": "source-a",
            "scope": "public",
            "region": "US",
            "variant_specific": true
          },
          "assertions": [],
          "step_id": 4
        },
        {
          "action": "quiet_hours",
          "params": {
            "active_now": false
          },
          "assertions": [],
          "step_id": 5
        },
        {
          "action": "run_jobs",
          "params": {},
          "assertions": [],
          "step_id": 6
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/provider_submit_count",
              "op": "eq",
              "value": 0
            }
          ],
          "step_id": 7
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-WALLET-01",
      "title": "Renaming does not reissue a delivered expiry window",
      "packet": "P07",
      "requirements": [
        "WA-02",
        "BK-WAL-002"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "wallet_reminders",
          "params": {
            "wallet": "wallet-a",
            "now": "2026-10-18T16:00:00Z"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "wallet_edit",
          "params": {
            "wallet": "wallet-a",
            "title": "Renamed value"
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "wallet_reminders",
          "params": {
            "wallet": "wallet-a",
            "now": "2026-10-18T16:00:00Z"
          },
          "assertions": [],
          "step_id": 3
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/wallet_reminder_count",
              "op": "eq",
              "value": 1
            }
          ],
          "step_id": 4
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-WALLET-02",
      "title": "Expiry edit supersedes old queued reminders",
      "packet": "P07",
      "requirements": [
        "WA-02",
        "BK-WAL-002"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "wallet_schedule",
          "params": {
            "wallet": "wallet-a"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "wallet_edit",
          "params": {
            "wallet": "wallet-a",
            "expiry_date": "2026-12-01"
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "run_jobs",
          "params": {},
          "assertions": [],
          "step_id": 3
        },
        {
          "action": "inspect",
          "params": {
            "kind": "wallet"
          },
          "assertions": [
            {
              "path": "/wallet-a/schedule_revision",
              "op": "eq",
              "value": 2
            }
          ],
          "step_id": 4
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/old_schedule_dispatch_count",
              "op": "eq",
              "value": 0
            }
          ],
          "step_id": 5
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-WALLET-03",
      "title": "DST uses local calendar days not fixed seconds",
      "packet": "P07",
      "requirements": [
        "BK-WAL-001",
        "WA-02"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "wallet_edit",
          "params": {
            "wallet": "wallet-a",
            "expiry_date": "2026-11-02",
            "timezone": "America/Los_Angeles"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "wallet_schedule",
          "params": {
            "wallet": "wallet-a"
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "wallet_schedule"
          },
          "assertions": [
            {
              "path": "/window_1/at",
              "op": "eq",
              "value": "2026-11-01T17:00:00.000Z"
            },
            {
              "path": "/window_3/at",
              "op": "eq",
              "value": "2026-10-30T16:00:00.000Z"
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-WALLET-04",
      "title": "Late creation emits one catch-up not all expired windows",
      "packet": "P07",
      "requirements": [
        "WA-02"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "wallet_edit",
          "params": {
            "wallet": "wallet-a",
            "expiry_date": "2026-10-06"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "wallet_reminders",
          "params": {
            "wallet": "wallet-a",
            "now": "2026-10-05T18:00:00Z"
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/wallet_reminder_count",
              "op": "eq",
              "value": 1
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-WALLET-05",
      "title": "Used/archived value cannot trigger reminders",
      "packet": "P07",
      "requirements": [
        "WA-03"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "wallet_edit",
          "params": {
            "wallet": "wallet-a",
            "status": "used"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "wallet_reminders",
          "params": {
            "wallet": "wallet-a",
            "now": "2026-10-18T16:00:00Z"
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/wallet_reminder_count",
              "op": "eq",
              "value": 0
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-WALLET-06",
      "title": "Partial use preserves value origin and adjustment trail",
      "packet": "P05",
      "requirements": [
        "WA-03",
        "BK-VAL-001"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "wallet_edit",
          "params": {
            "wallet": "wallet-a",
            "amount_minor": 2300,
            "reason": "Used 17.00"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "inspect",
          "params": {
            "kind": "wallet"
          },
          "assertions": [
            {
              "path": "/wallet-a/amount_minor",
              "op": "eq",
              "value": 2300
            },
            {
              "path": "/wallet-a/value_origin",
              "op": "eq",
              "value": "existing_promotional_value"
            },
            {
              "path": "/wallet-a/adjustments_count",
              "op": "eq",
              "value": 1
            }
          ],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "savings"
          },
          "assertions": [
            {
              "path": "/automatic_new_savings_minor",
              "op": "eq",
              "value": 0
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-WALLET-07",
      "title": "Unknown expiry produces no fabricated countdown",
      "packet": "P07",
      "requirements": [
        "BK-WAL-001"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "wallet_edit",
          "params": {
            "wallet": "wallet-a",
            "expiry_date": null
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "wallet_schedule",
          "params": {
            "wallet": "wallet-a"
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "wallet_schedule"
          },
          "assertions": [
            {
              "path": "/jobs",
              "op": "eq",
              "value": []
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-SALE-01",
      "title": "Only followed, current, qualified sale enters digest",
      "packet": "P07",
      "requirements": [
        "RS-01",
        "RS-02",
        "RS-04"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "sale_fixture",
          "params": {
            "id": "sale-a",
            "retailer": "retailer-a",
            "verified": true,
            "major": true,
            "expires_at": "2026-10-06T00:00:00Z"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "sale_fixture",
          "params": {
            "id": "sale-b",
            "retailer": "retailer-b",
            "verified": true,
            "major": true,
            "expires_at": "2026-10-06T00:00:00Z"
          },
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "digest",
          "params": {},
          "assertions": [],
          "step_id": 3
        },
        {
          "action": "digest",
          "params": {},
          "assertions": [],
          "step_id": 4
        },
        {
          "action": "inspect",
          "params": {
            "kind": "notifications"
          },
          "assertions": [
            {
              "path": "/sale_event_ids",
              "op": "eq",
              "value": [
                "sale-a"
              ]
            },
            {
              "path": "/sale_digest_entries",
              "op": "eq",
              "value": 1
            }
          ],
          "step_id": 5
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-SALE-02",
      "title": "Unknown applicability is not an item discount",
      "packet": "P07",
      "requirements": [
        "WA-04",
        "RS-04"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "sale_fixture",
          "params": {
            "id": "sale-a",
            "retailer": "retailer-a",
            "headline": "Up to 50% off",
            "applicability": "unknown"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "inspect",
          "params": {
            "kind": "watches"
          },
          "assertions": [
            {
              "path": "/watch-a/last_price_minor",
              "op": "eq",
              "value": 12000
            }
          ],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "savings"
          },
          "assertions": [
            {
              "path": "/automatic_new_savings_minor",
              "op": "eq",
              "value": 0
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-ROUTE-01",
      "title": "Disclosed direct handoff does not fabricate attribution",
      "packet": "P05",
      "requirements": [
        "SF-07",
        "BK-VAL-002"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "outbound",
          "params": {
            "actor": "alice",
            "watch": "watch-a",
            "chosen_route": "original-creator",
            "basket_affiliate_enabled": false
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "inspect",
          "params": {
            "kind": "outbound"
          },
          "assertions": [
            {
              "path": "/basket_attribution_added",
              "op": "eq",
              "value": false
            },
            {
              "path": "/original_route_preserved",
              "op": "eq",
              "value": true
            }
          ],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "savings"
          },
          "assertions": [
            {
              "path": "/automatic_new_savings_minor",
              "op": "eq",
              "value": 0
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-OPS-01",
      "title": "Funding stop preserves intent and stops new dispatch",
      "packet": "P08",
      "requirements": [
        "SH-HAND-003",
        "SH-OPS-003"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "operating_state",
          "params": {
            "state": "funding_stopped"
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "run_due_checks",
          "params": {},
          "assertions": [],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "transport"
          },
          "assertions": [
            {
              "path": "/total_requests",
              "op": "eq",
              "value": 0
            }
          ],
          "step_id": 3
        },
        {
          "action": "inspect",
          "params": {
            "kind": "watches"
          },
          "assertions": [
            {
              "path": "/watch-a/exists",
              "op": "eq",
              "value": true
            }
          ],
          "step_id": 4
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    },
    {
      "id": "FA-OPS-02",
      "title": "Loss of operating owner cannot enable new risky capabilities",
      "packet": "P08",
      "requirements": [
        "SH-HAND-002",
        "SH-HAND-003"
      ],
      "level": "isolated_service_integration",
      "setup": "alpha_base",
      "steps": [
        {
          "action": "operating_state",
          "params": {
            "owner": null
          },
          "assertions": [],
          "step_id": 1
        },
        {
          "action": "enable_capability",
          "params": {
            "capability": "live_sources"
          },
          "assertions": [
            {
              "path": "/allowed",
              "op": "eq",
              "value": false
            }
          ],
          "step_id": 2
        },
        {
          "action": "inspect",
          "params": {
            "kind": "capabilities"
          },
          "assertions": [
            {
              "path": "/purchase_execution",
              "op": "eq",
              "value": false
            },
            {
              "path": "/route_protection",
              "op": "eq",
              "value": false
            }
          ],
          "step_id": 3
        }
      ],
      "required_external_evidence": "A pass uses the actual candidate services through the reviewed test driver. In-memory behavior may be a useful local run but cannot qualify DB, email or live source integration.",
      "status_at_delivery": "NOT_IMPLEMENTED",
      "candidate_notes": "",
      "product_phase": "V1"
    }
  ],
  "profiles": {
    "founder-alpha": {
      "case_ids": [
        "FA-AUTH-01",
        "FA-AUTH-02",
        "FA-AUTH-03",
        "FA-AUTH-04",
        "FA-AUTH-05",
        "FA-AUTH-06",
        "FA-AUTH-07",
        "FA-AUTH-08",
        "FA-DATA-01",
        "FA-DATA-02",
        "FA-DATA-03",
        "FA-DATA-04",
        "FA-DATA-05",
        "FA-DATA-06",
        "FA-DATA-07",
        "FA-SOURCE-01",
        "FA-SOURCE-02",
        "FA-SOURCE-03",
        "FA-SOURCE-04",
        "FA-SOURCE-05",
        "FA-SOURCE-06",
        "FA-SOURCE-07",
        "FA-SOURCE-08",
        "FA-SOURCE-09",
        "FA-SOURCE-10",
        "FA-SOURCE-11",
        "FA-SOURCE-12",
        "FA-SOURCE-13",
        "FA-SOURCE-14",
        "FA-SOURCE-15",
        "FA-SOURCE-16",
        "FA-SOURCE-17",
        "FA-ALERT-01",
        "FA-ALERT-02",
        "FA-ALERT-03",
        "FA-ALERT-04",
        "FA-ALERT-05",
        "FA-ALERT-06",
        "FA-ALERT-07",
        "FA-ALERT-08",
        "FA-ALERT-09",
        "FA-ALERT-10",
        "FA-WALLET-01",
        "FA-WALLET-02",
        "FA-WALLET-03",
        "FA-WALLET-04",
        "FA-WALLET-05",
        "FA-WALLET-06",
        "FA-WALLET-07",
        "FA-SALE-01",
        "FA-SALE-02",
        "FA-ROUTE-01",
        "FA-OPS-01",
        "FA-OPS-02"
      ],
      "scope": "V1 behavior only; not future V2 migration and not live device/source/recipient proof"
    },
    "all-planned": {
      "case_ids": [
        "FA-AUTH-01",
        "FA-AUTH-02",
        "FA-AUTH-03",
        "FA-AUTH-04",
        "FA-AUTH-05",
        "FA-AUTH-06",
        "FA-AUTH-07",
        "FA-AUTH-08",
        "FA-DATA-01",
        "FA-DATA-02",
        "FA-DATA-03",
        "FA-DATA-04",
        "FA-DATA-05",
        "FA-DATA-06",
        "FA-DATA-07",
        "FA-DATA-08",
        "FA-SOURCE-01",
        "FA-SOURCE-02",
        "FA-SOURCE-03",
        "FA-SOURCE-04",
        "FA-SOURCE-05",
        "FA-SOURCE-06",
        "FA-SOURCE-07",
        "FA-SOURCE-08",
        "FA-SOURCE-09",
        "FA-SOURCE-10",
        "FA-SOURCE-11",
        "FA-SOURCE-12",
        "FA-SOURCE-13",
        "FA-SOURCE-14",
        "FA-SOURCE-15",
        "FA-SOURCE-16",
        "FA-SOURCE-17",
        "FA-ALERT-01",
        "FA-ALERT-02",
        "FA-ALERT-03",
        "FA-ALERT-04",
        "FA-ALERT-05",
        "FA-ALERT-06",
        "FA-ALERT-07",
        "FA-ALERT-08",
        "FA-ALERT-09",
        "FA-ALERT-10",
        "FA-WALLET-01",
        "FA-WALLET-02",
        "FA-WALLET-03",
        "FA-WALLET-04",
        "FA-WALLET-05",
        "FA-WALLET-06",
        "FA-WALLET-07",
        "FA-SALE-01",
        "FA-SALE-02",
        "FA-ROUTE-01",
        "FA-OPS-01",
        "FA-OPS-02"
      ],
      "scope": "Includes the separately staged V2 sidecar migration acceptance; not a V1 prerequisite"
    }
  }
}

`````




## Native source: `agent/fixtures/alpha_base.json`

SHA256: `4fadac52d897a48d684af5b0e11eb3f7ca3eafe3cf5b68edd908bfd44522624d`

`````json
{
  "id": "alpha_base",
  "version": "FA-0.1.0",
  "data_class": "synthetic_test_only",
  "clock": "2026-10-05T16:00:00Z",
  "actors": [
    "alice",
    "bob",
    "operator",
    "anonymous"
  ],
  "sources": [
    {
      "id": "source-a",
      "retailer": "retailer-a",
      "enabled": true,
      "access": "allowed_test_only"
    },
    {
      "id": "source-b",
      "retailer": "retailer-b",
      "enabled": true,
      "access": "allowed_test_only"
    }
  ],
  "watches": [
    {
      "alias": "watch-a",
      "owner": "alice",
      "variant": "variant-a-S",
      "price_minor": 12000,
      "currency": "USD",
      "stock": "in_stock",
      "accepted_at": "2026-10-05T16:00:00Z",
      "tracking": "confirmed",
      "notes": "original",
      "version": 1,
      "any_drop": true,
      "restock": true
    },
    {
      "alias": "watch-b",
      "owner": "bob",
      "variant": "variant-b-S",
      "price_minor": 12000,
      "currency": "USD",
      "stock": "in_stock",
      "accepted_at": "2026-10-05T16:00:00Z",
      "tracking": "confirmed",
      "version": 1
    }
  ],
  "wallet": [
    {
      "alias": "wallet-a",
      "owner": "alice",
      "amount_minor": 4000,
      "currency": "USD",
      "expiry_date": "2026-11-01",
      "timezone": "America/Los_Angeles",
      "status": "active",
      "value_origin": "existing_promotional_value",
      "windows": [
        14,
        7,
        3,
        1
      ],
      "schedule_revision": 1
    },
    {
      "alias": "wallet-code",
      "owner": "alice",
      "code": "TEST-ONLY-NOT-REDEEMABLE"
    }
  ],
  "followed": {
    "alice": [
      "retailer-a"
    ],
    "bob": []
  },
  "inspection_rules": "Return only normalized factual state. Do not compute acceptance outcomes. Counters are deltas after reset, initial histories include exactly the two accepted seed observations.",
  "policy": "Never import into consumer state. reset must target a freshly created isolated test database/tenant, never production. No real email/merchant request from this corpus."
}

`````




## Native source: `agent/mutation_targets.json`

SHA256: `9f98fc9c1bd10dd5c5babc819155707463dbfd84a5a6cb3ca7ae531def5c7783`

`````json
{
  "version": "MP-1.0.0",
  "scope": "Four targeted mutants of actual candidate code. Not a full mutation score or adversarial correctness proof.",
  "cases": [
    {
      "id": "MP-NULL",
      "path": "prototype/api/_lib.cjs",
      "before": "if(typeof v==='boolean'||v===null||v===undefined)return null;",
      "after": "if(v===null)return 0;if(typeof v==='boolean'||v===undefined)return null;",
      "suite": "acceptance",
      "required_failure": "BC-PRICE-01",
      "requirements": [
        "PE-02",
        "SH-NET-001"
      ]
    },
    {
      "id": "MP-STALE",
      "path": "prototype/src/domain.ts",
      "before": "if(failures>=2||age>72*HOURS)",
      "after": "if(failures>=999||age>72*HOURS)",
      "suite": "domain",
      "required_failure": "T-FRESH-03",
      "requirements": [
        "PE-03",
        "BK-OBS-001"
      ]
    },
    {
      "id": "MP-REPEAT",
      "path": "prototype/src/domain.ts",
      "before": "w.anyDrop&&price<w.floor",
      "after": "w.anyDrop&&price<=w.floor",
      "suite": "parity",
      "required_failure": null,
      "requirements": [
        "BK-ALT-001",
        "OP-04"
      ]
    },
    {
      "id": "MP-RENAME",
      "path": "prototype/src/domain.ts",
      "before": "after.scheduleRevision=item.scheduleRevision+(changed?1:0);",
      "after": "after.scheduleRevision=item.scheduleRevision+(changed?1:1);",
      "suite": "domain",
      "required_failure": "T-WALLET-01",
      "requirements": [
        "WA-02",
        "WA-03"
      ]
    }
  ]
}

`````




## Native source: `tools/agentlib/__init__.py`

SHA256: `62472a2af4f5a75bb47107020642be689e13cc38e01a15beffbaccbf49d46ca3`

`````python
"""Dependency-light agent iteration helpers; never production release authority."""

`````




## Native source: `tools/agentlib/contracts.py`

SHA256: `552e29887739cafad5c14a3a33e6de94ab3d29e0939870244cbda62739ff731a`

`````python
from __future__ import annotations
from .core import load,ROOT,CheckError

def request_schema_errors(method,path,body):
    """Validate actual request shape; aliases in URL paths do not weaken body validation."""
    from jsonschema import Draft202012Validator,FormatChecker
    import re
    api=load(ROOT/'specification/contracts/v1/openapi.json')
    for route,ops in api['paths'].items():
        rx='^'+re.sub(r'\{[^}]+\}',r'[^/]+',route)+'$'
        if not re.fullmatch(rx,path):continue
        op=ops.get(method.lower())
        if not op:raise CheckError('Unknown operation '+method+' '+path)
        rb=op.get('requestBody')
        if not rb:return [] if body is None else ['Unexpected body on bodyless operation']
        schema=rb['content']['application/json']['schema']
        top={**schema,'components':api.get('components',{})}
        return [e.message for e in Draft202012Validator(top,format_checker=FormatChecker()).iter_errors(body)]
    raise CheckError('Unknown API path '+path)

def observed_contract_gaps(root=ROOT):
    api=load(root/'specification/contracts/v1/openapi.json')['components']['schemas'];issues=[]
    comparisons=[('CD-001','WatchCreate','notes','Watch','notes'),('CD-001','WatchPatch','notes','Watch','notes'),('CD-002','WatchCreate','manual_title','Watch','title')]
    for id,i,ip,o,op in comparisons:
        x=api[i]['properties'][ip];y=api[o]['properties'][op]
        if x.get('maxLength',0)>y.get('maxLength',float('inf')):
            issues.append({'id':id,'input':i+'.'+ip,'input_max_length':x['maxLength'],'output':o+'.'+op,'output_max_length':y['maxLength'],'status':'BLOCKED_CONTRACT_DECISION'})
    return issues

`````




## Native source: `tools/agentlib/core.py`

SHA256: `20bfded6c15d0a6f0d19ce4e015763af309241ab759bb0825fb15668554e689f`

`````python
from __future__ import annotations
import hashlib,json,os,sys,subprocess,shutil,datetime,platform,time,xml.etree.ElementTree as ET
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
class CheckError(ValueError): pass

def load(path):
    return json.loads(Path(path).read_text(),parse_constant=lambda s: (_ for _ in ()).throw(CheckError('Non-finite JSON value')))
def canonical(value): return json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False)
def sha(path): return hashlib.sha256(Path(path).read_bytes()).hexdigest()
def now(): return datetime.datetime.now(datetime.timezone.utc).isoformat()
def write(path,value):
    p=Path(path);p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(value,indent=2,ensure_ascii=False,allow_nan=False)+'\n')
def contained(root,relative,exists=True):
    root=Path(root).resolve(); p=root/relative
    if Path(relative).is_absolute() or '..' in Path(relative).parts: raise CheckError('Unsafe relative path: '+str(relative))
    for x in [p,*p.parents]:
        if x==root:break
        if x.is_symlink():raise CheckError('Symlink not accepted: '+str(relative))
    p=p.resolve()
    if not p.is_relative_to(root) or (exists and not p.is_file()):raise CheckError('Missing or outside-root file: '+str(relative))
    return p

def check_lock(root,relative):
    root=Path(root);lock=load(contained(root,relative)); files=lock.get('files')
    if not isinstance(files,dict) or not files:raise CheckError('Empty or invalid protected lock')
    bad=[]
    for rel,digest in files.items():
        try:
            if not isinstance(digest,str) or len(digest)!=64 or sha(contained(root,rel))!=digest:bad.append(rel)
        except (ValueError,OSError):bad.append(rel)
    return bad

INPUT_ROOTS=['AGENTS.md','release/current.json','prototype/src','prototype/api','prototype/public','prototype/scripts','prototype/fixtures','prototype/tests','prototype/worker','prototype/package.json','prototype/tsconfig.json','extensions/shared','extensions/build','specification/contracts','specification/data','specification/db','specification/reference','specification/tests','behavior','grader','tools','agent','tests_handoff','apps','services','packages','db','research','tests']
def inventory(root):
    root=Path(root);files={}
    ignored={'node_modules','.git','.venv','__pycache__','.agent-runs','.local'}
    for rel in INPUT_ROOTS:
        base=root/rel
        if not base.exists():continue
        if base.is_file():files[rel]=sha(contained(root,rel));continue
        for directory,dirs,names in os.walk(base):
            dirs[:]=[d for d in dirs if d not in ignored]
            for name in names:
                if name.endswith('.pyc') or name.startswith('.env'):continue
                p=Path(directory)/name;r=p.relative_to(root).as_posix();files[r]=sha(contained(root,r))
    return files

def digest_files(files):return hashlib.sha256(canonical(files).encode()).hexdigest()

def receipt_verdict(report,required_ids,allowed_deferred=()):
    """Neither an exit code nor a pass counter can replace complete case-level outcomes."""
    if not isinstance(report,dict):return 'INVALID_RECEIPT'
    if not required_ids:return 'EMPTY_REQUIRED_SET'
    rows=report.get('results')
    if not isinstance(rows,list) or not rows:return 'EMPTY_SUITE'
    ids=[r.get('id') for r in rows if isinstance(r,dict)]
    if len(ids)!=len(rows) or any(not isinstance(x,str) or not x for x in ids) or len(set(ids))!=len(ids):return 'DUPLICATE_OR_INVALID_CASE'
    if not set(required_ids).issubset(ids):return 'MISSING_CASES'
    passed=0; deferred=0
    for r in rows:
        state=r.get('status')
        if r.get('skipped') or state in ['SKIP','SKIPPED','XFAIL','XPASS','NOT_RUN','BLOCKED']:return 'UNEXECUTED_CASE'
        if r.get('passed') is False or state=='FAIL':return 'FAIL'
        if state=='DEFERRED_TO_GRADER_SELF_TEST' and r['id'] in allowed_deferred:deferred+=1;continue
        if state not in [None,'PASS']:return 'UNEXECUTED_CASE'
        if r.get('passed') is True or state=='PASS':passed+=1
        else:return 'UNEXECUTED_CASE'
    if passed<=0:return 'EMPTY_SUITE'
    if type(report.get('passed')) is not int or report.get('passed')!=passed:return 'INCONSISTENT_COUNTER'
    if report.get('failed',0)!=0 or report.get('errors',0)!=0:return 'FAIL'
    if 'total' in report and report['total']!=len(rows):return 'INCONSISTENT_COUNTER'
    if deferred!=report.get('deferred',0):return 'INCONSISTENT_COUNTER'
    return 'PASS'

def junit_verdict(path,minimum_case_count=1):
    root=ET.parse(path).getroot();cases=root.findall('.//testcase')
    if len(cases)<minimum_case_count:return 'MISSING_CASES',len(cases)
    names=[(r.get('classname'),r.get('name')) for r in cases]
    if len(set(names))!=len(names):return 'DUPLICATE_CASE',len(cases)
    if any(c.find('failure') is not None or c.find('error') is not None for c in cases):return 'FAIL',len(cases)
    if any(c.find('skipped') is not None for c in cases):return 'UNEXECUTED_CASE',len(cases)
    return 'PASS',len(cases)

def clean_env():
    # This reduces accidental credential inheritance. It is NOT an OS sandbox.
    keys=['PATH','HOME','SYSTEMROOT','WINDIR','PATHEXT','LANG','LC_ALL','TMPDIR','TEMP','TMP','PLAYWRIGHT_BROWSERS_PATH','VIRTUAL_ENV']
    e={k:os.environ[k] for k in keys if k in os.environ};e.update({'PYTHONDONTWRITEBYTECODE':'1','PYTHONUNBUFFERED':'1','TZ':'UTC','BASKET_SOURCE_FETCH_ENABLED':'false','BASKET_REVIEWED_SOURCE_HOSTS':''})
    return e

def run_process(cmd,cwd,log,timeout=90,env=None):
    started=time.monotonic();Path(log).parent.mkdir(parents=True,exist_ok=True)
    # Direct file output bounds memory. Runtime limit is enforced and process group reaped.
    with Path(log).open('w') as f:
        try:
            p=subprocess.Popen(cmd,cwd=cwd,stdout=f,stderr=subprocess.STDOUT,env=env or clean_env(),start_new_session=os.name!='nt')
            try:code=p.wait(timeout=timeout)
            except subprocess.TimeoutExpired:
                if os.name!='nt':
                    import signal
                    os.killpg(p.pid,signal.SIGKILL)
                else:p.kill()
                p.wait();return {'status':'BLOCKED','reason':'TIMEOUT','seconds':round(time.monotonic()-started,3)}
            return {'status':'PASS' if code==0 else 'FAIL','exit_code':code,'seconds':round(time.monotonic()-started,3)}
        except (OSError,ValueError) as e:return {'status':'BLOCKED','reason':str(e),'seconds':round(time.monotonic()-started,3)}

def validate_trace(root):
    root=Path(root);reqs=load(root/'specification/data/requirements.json');plans=load(root/'specification/data/verification.json');rows=load(root/'agent/traceability_matrix.json');catalog=load(root/'agent/test_catalog.json');packets=load(root/'agent/work_packets.json')
    req={x['id']:x for x in reqs};pids={x['id'] for x in plans};cids={x['id'] for x in catalog};pack={x['id']:x for x in packets};errors=[]
    if len(req)!=len(reqs) or len(pids)!=len(plans) or len(cids)!=len(catalog) or len(pack)!=len(packets):errors.append('Duplicate authoritative ID')
    rids=[r.get('requirement_id') for r in rows]
    if len(set(rids))!=len(rids) or set(rids)!=set(req):errors.append('Matrix must include exactly each inherited requirement once')
    for r in rows:
        id=r['requirement_id']
        if id not in req:continue
        src=req[id]
        if r['requirement']!=src['requirement'] or r['source']!=src['source']:errors.append(id+': source or behavior drift')
        if r['verification_plans']!=src['verification'] or not set(r['verification_plans']).issubset(pids):errors.append(id+': plan drift')
        if not set(r['case_ids']+r.get('service_case_ids',[])+r.get('reference_case_ids',[])).issubset(cids):errors.append(id+': missing case')
        if not r['execution_packets'] or not set(r['execution_packets']).issubset(pack):errors.append(id+': unassigned work')
        if not r['source'].get('locator'):errors.append(id+': missing source locator')
        for i in r['implementation']:
            try:
                text=contained(root,i['path']).read_text()
                if i['symbol'] not in text:errors.append(id+': symbol missing')
            except (OSError,ValueError):errors.append(id+': implementation path missing')
        if r['full_requirement_status']!='NOT_QUALIFIED':errors.append(id+': baseline falsely claims full qualification')
    for t in catalog:
        if not t['requirements'] or not set(t['requirements']).issubset(req):errors.append(t['id']+': bad requirement links')
        try:contained(root,t['path'].split('#')[0])
        except (OSError,ValueError):errors.append(t['id']+': missing test/plan file')
    visiting=set();done=set()
    def walk(id):
        if id in visiting:raise CheckError('Cyclic packet dependency '+id)
        if id in done:return
        if id not in pack:raise CheckError('Unknown packet '+id)
        visiting.add(id)
        for d in pack[id]['dependencies']:walk(d)
        visiting.remove(id);done.add(id)
    try:
        for id in pack:walk(id)
    except CheckError as e:errors.append(str(e))
    old={x['id'] for x in load(root/'specification/data/source_requirements.json')}
    if not old.issubset(req):errors.append('Original source requirements missing')
    return {'status':'FAIL' if errors else 'PASS','requirements':len(req),'verification_plans':len(plans),'source_requirements':len(old),'test_catalog_entries':len(catalog),'execution_packets':len(packets),'errors':errors,'scope':'Trace integrity, not behavioral or production proof'}

`````




## Native source: `tools/agentlib/protocol.py`

SHA256: `96fdbf3f5bcfe3c3168a9d862173fbaf4e972ce1989abc896953528cf510cf69`

`````python
"""Black-box JSONL protocol helpers. Expected values stay in the verifier process.
A candidate driver is untrusted implementation code; use an OS/network sandbox outside this module.
"""
from __future__ import annotations
import json,queue,threading,subprocess,os,signal
from pathlib import Path
from .core import CheckError,canonical,clean_env
MISSING=object()
MAX_LINE=1024*1024


def pointer(value,path):
    if path=='':return value
    if not isinstance(path,str) or not path.startswith('/'):raise CheckError('Expected JSON pointer')
    for token in path[1:].split('/'):
        token=token.replace('~1','/').replace('~0','~')
        if isinstance(value,dict):value=value.get(token,MISSING)
        elif isinstance(value,list) and token.isdigit():
            n=int(token);value=value[n] if n<len(value) else MISSING
        else:value=MISSING
        if value is MISSING:break
    return value


def same(actual,expected):
    # JSON booleans are not integer prices; bool == 1 is not acceptable conformance.
    if actual is MISSING:return False
    return canonical(actual)==canonical(expected)


def assertion(result,a):
    v=pointer(result,a['path']);op=a['op'];exp=a.get('value')
    if op=='absent':return v is MISSING
    if op=='eq':return same(v,exp)
    if op=='one_of':return any(same(v,x) for x in exp)
    if op=='length':return isinstance(v,(list,dict,str)) and not isinstance(exp,bool) and len(v)==exp
    raise CheckError('Unsupported assertion operator '+str(op))


class Driver:
    def __init__(self,command,cwd,log,timeout=10):
        if not command or any(not isinstance(x,str) or '\x00' in x for x in command):raise CheckError('Driver is an argv list, not shell text')
        self.timeout=timeout;self.seq=0;self.q=queue.Queue(maxsize=8)
        self.log=Path(log).open('wb')
        self.p=subprocess.Popen(command,cwd=cwd,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=self.log,env=clean_env(),start_new_session=os.name!='nt')
        self.reader=threading.Thread(target=self._read,daemon=True);self.reader.start()
    def _read(self):
        try:
            while True:
                line=self.p.stdout.readline(MAX_LINE+1)
                if not line:self.q.put(CheckError('DRIVER_EOF'));break
                if len(line)>MAX_LINE or not line.endswith(b'\n'):self.q.put(CheckError('DRIVER_LINE_LIMIT'));break
                self.q.put(line)
        except Exception as e:
            try:self.q.put_nowait(CheckError('DRIVER_READ_ERROR: '+str(e)))
            except queue.Full:pass
    def call(self,action,params):
        self.seq+=1
        msg={'protocol':'SH-DRIVER-1','seq':self.seq,'action':action,'params':params}
        data=(canonical(msg)+'\n').encode()
        if len(data)>MAX_LINE:raise CheckError('DRIVER_REQUEST_LIMIT')
        try:self.p.stdin.write(data);self.p.stdin.flush()
        except (BrokenPipeError,OSError):raise CheckError('DRIVER_PIPE_CLOSED')
        try:line=self.q.get(timeout=self.timeout)
        except queue.Empty:raise CheckError('DRIVER_TIMEOUT')
        if isinstance(line,Exception):raise line
        try:r=json.loads(line,parse_constant=lambda _:(_ for _ in ()).throw(CheckError('Nonfinite driver output')))
        except (ValueError,UnicodeError):raise CheckError('DRIVER_INVALID_JSON')
        if not isinstance(r,dict) or type(r.get('seq')) is not int or r['seq']!=self.seq:raise CheckError('DRIVER_SEQUENCE_MISMATCH')
        if r.get('status') not in ['OK','NOT_IMPLEMENTED','ERROR']:raise CheckError('DRIVER_INVALID_STATUS')
        if r['status']=='OK' and not isinstance(r.get('result'),dict):raise CheckError('DRIVER_INVALID_RESULT')
        return r
    def close(self):
        try:
            if self.p.poll() is None:
                if os.name!='nt':os.killpg(self.p.pid,signal.SIGTERM)
                else:self.p.terminate()
                try:self.p.wait(timeout=2)
                except subprocess.TimeoutExpired:
                    if os.name!='nt':os.killpg(self.p.pid,signal.SIGKILL)
                    else:self.p.kill()
                    self.p.wait(timeout=2)
        finally:
            for f in [self.p.stdin,self.p.stdout,self.log]:
                try:f.close()
                except Exception:pass
    def __enter__(self):return self
    def __exit__(self,*args):self.close()

`````




## Native source: `tools/agent_check.py`

SHA256: `35a8af664f99efce5d03a0c3675cb3baadfad5feb7e5b9d0819b19ddf4b6c58c`

`````python
#!/usr/bin/env python3
"""Fresh, scoped feedback for Shopping Home coding agents. No automatic install, live network or release approval.
Run from any directory. All builds/test outputs go into a disposable copy; shipped Drop bytes remain unchanged.
"""
from __future__ import annotations
import argparse,datetime,hashlib,importlib.util,json,os,platform,shutil,sys,tempfile,time,uuid
from pathlib import Path
from agentlib.core import ROOT,CheckError,load,write,sha,now,contained,check_lock,inventory,digest_files,validate_trace,receipt_verdict,junit_verdict,run_process,clean_env

FAST=['domain','parity','replay','acceptance','grader-self','package']
FULL=FAST+['http','browser-dom','specification','type-interfaces']
SPECS={
 'domain':(['node','tests/domain.test.cjs'],'prototype','prototype/evidence/unit-tests.json'),
 'parity':([sys.executable,'tests/parity.py'],'prototype','prototype/evidence/parity-tests.json'),
 'replay':(['node','tests/replay.test.cjs'],'prototype','prototype/evidence/replay-tests.json'),
 'acceptance':(['node','grader/acceptance.cjs'],'.','evidence/acceptance.json'),
 'grader-self':([sys.executable,'grader/self_test.py'],'.','evidence/grader-self-tests.json'),
 'package':([sys.executable,'grader/package_boundaries.py'],'.','evidence/package-boundaries.json'),
 'http':([sys.executable,'grader/http_defaults.py'],'.','evidence/http-defaults.json'),
 'browser-dom':([sys.executable,'tests/browser.py'],'prototype','evidence/browser-dom.json'),
 'browser-origin':([sys.executable,'tests/browser_origin.py'],'prototype','evidence/browser-origin.json'),
}

def locked(root):
    errors=[]
    for rel in ['behavior/oracle.lock.json','agent/baseline.lock.json']:
        if not (root/rel).is_file():errors.append('Missing '+rel);continue
        errors += [rel+': '+p for p in check_lock(root,rel)]
    current=load(root/'release/current.json')
    if sha(root/'behavior/oracle.lock.json')!=current['baseline_lock_sha256']:errors.append('Inherited oracle lock file itself changed')
    return errors


def choose(root,args):
    catalog=load(root/'agent/test_catalog.json');matrix=load(root/'agent/traceability_matrix.json');packets=load(root/'agent/work_packets.json')
    knownreq={r['requirement_id'] for r in matrix};knownpacket={p['id'] for p in packets}
    if args.requirement and args.requirement not in knownreq:raise CheckError('Unknown requirement '+args.requirement)
    if args.packet and args.packet not in knownpacket:raise CheckError('Unknown packet '+args.packet)
    base=FULL+(['browser-origin'] if args.tier=='origin' else []) if args.tier!='fast' else FAST
    if args.tier!='fast' and (args.requirement or args.packet or args.changed):raise CheckError('Full/origin run is deliberately unfiltered. Use fast for targeted feedback.')
    reqset=set()
    if args.requirement:reqset.add(args.requirement)
    if args.packet:reqset|=set(next(p for p in packets if p['id']==args.packet)['requirement_ids'])
    selected=[];scope='all local fast suites' if args.tier=='fast' else args.tier
    if reqset:
        selected=sorted({c['suite'] for c in catalog if reqset.intersection(c['requirements']) and c['readiness'] in ['executable','delegated_to_self_test']})
        if not selected:raise CheckError('Selected scope has plans/integration-driver cases but no current local implementation test. BLOCKED, not a zero-test PASS.')
        scope='selected requirement/packet; entire linked suites execute, not just a favorable subset'
    if args.changed:
        routes=load(root/'agent/changed_path_routing.json')['routes'];chosen=set(selected);unknown=False
        for rel in args.changed:
            contained(root,rel,exists=False);hits=[x for x in routes if rel.startswith(x['prefix'])]
            if not hits:unknown=True
            for x in hits:chosen.update(x['suites'])
        selected=sorted(chosen|set(FAST)) if unknown else sorted(chosen)
        scope='conservative changed-path feedback; full unfiltered check required before merge'
    if not reqset and not args.changed:selected=list(base)
    if args.tier!='fast' and any((root/p).exists() for p in ['services','apps/api','packages/backend','db']):selected.append('alpha')
    if args.tier!='fast' and any((root/p).exists() for p in ['apps/web','apps/mobile','apps/extension']):selected.append('new-client-binding')
    if args.tier!='fast' and getattr(args,'service_driver',None) and 'alpha' not in selected:selected.append('alpha')
    if 'acceptance' in selected and 'grader-self' not in selected:selected.append('grader-self')
    # Hygiene is mandatory even for a very narrow implementation change.
    order=FULL+['browser-origin','alpha','new-client-binding']
    if any(s not in order for s in selected):raise CheckError('Unknown selected suite')
    return [s for s in order if s in selected],scope,sorted(reqset)


def needs(suites,root):
    missing=[];tools={}
    for name in ['node','tsc']:
        value=shutil.which(name)
        if name=='tsc' and (root/'prototype/node_modules/.bin/tsc').is_file():value=str(root/'prototype/node_modules/.bin/tsc')
        tools[name]=value
        if not value:missing.append(name)
    libs=['jsonschema'] + (['cryptography'] if 'grader-self' in suites else [])
    if 'specification' in suites:libs+=['pytest','jsonschema','yaml']
    if any(s in suites for s in ['browser-dom','browser-origin']):libs+=['playwright']
    for lib in sorted(set(libs)):
        if importlib.util.find_spec(lib) is None:missing.append('python:'+lib)
    return tools,missing


def runtime_versions(tools):
    import subprocess
    results={}
    for name,args in [('node',['node','--version']),('tsc',[tools['tsc'],'--version'])]:
        try:results[name]=subprocess.check_output(args,env=clean_env(),stderr=subprocess.STDOUT,timeout=10,text=True).strip()
        except (OSError,subprocess.SubprocessError) as e:results[name]='UNAVAILABLE: '+type(e).__name__
    return results


def snapshot(root,dest):
    # Do not copy credentials or dependencies. Runtime/compiler must be independently available.
    blocked={'node_modules','.git','__pycache__','.agent-runs','.venv','.local','dist','project-dist','.compiled'}
    def ignored(path,names):return [n for n in names if n in blocked or n.endswith('.pyc') or n.startswith('.env')]
    for name in ['prototype','specification','grader','behavior','extensions','release','agent','tools','tests_handoff','docs','ci','operations','apps','services','packages','db','research','tests']:
        if (root/name).exists():shutil.copytree(root/name,dest/name,ignore=ignored,symlinks=False)
    shutil.copy2(root/'AGENTS.md',dest/'AGENTS.md')
    (dest/'evidence').mkdir(exist_ok=True)
    # Inherited reports must not be considered fresh or embedded into this candidate build.
    pe=dest/'prototype/evidence'
    if pe.exists():shutil.rmtree(pe)
    pe.mkdir(parents=True)
    for rel in ['dist','project-dist','.compiled']:
        shutil.rmtree(dest/'prototype'/rel,ignore_errors=True)


def verify_input_symlinks(root):
    for base in ['prototype','specification','grader','behavior','extensions','release','agent','tools','tests_handoff','docs','ci','operations','apps','services','packages','db','research','tests']:
        p=root/base
        if p.is_symlink():raise CheckError('Symlink not allowed in build roots: '+base)
        if p.is_dir():
            for x in p.rglob('*'):
                if 'node_modules' not in x.parts and x.is_symlink():raise CheckError('Symlink not allowed in snapshot: '+str(x.relative_to(root)))


def do_run(args,root):
    suites,scope,reqs=choose(root,args);tools,missing=needs(suites,root)
    errors=locked(root)
    if errors:raise CheckError('Protected baseline drift: '+', '.join(errors))
    if missing:raise CheckError('Missing tools: '+', '.join(missing)+'. No automatic install. See requirements-local.txt and docs/AGENT_EXECUTION_ADDENDUM.md.')
    trace=validate_trace(root)
    if trace['status']!='PASS':raise CheckError('Trace integrity failed: '+', '.join(trace['errors']))
    verify_input_symlinks(root);before=inventory(root)
    stamp=datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')+'-'+uuid.uuid4().hex[:8]
    output=Path(args.out).resolve() if args.out else root/'.agent-runs'/stamp
    output.mkdir(parents=True,exist_ok=False);start=now();rows=[];suite_manifest=load(root/'agent/suite_manifest.json')
    write(output/'trace-integrity.json',trace);write(output/'input-manifest.json',before)
    with tempfile.TemporaryDirectory(prefix='shopping-home-check-') as tmp:
        work=Path(tmp)/'kit';work.mkdir();snapshot(root,work)
        env=clean_env()
        if tools['tsc']:env['PATH']=str(Path(tools['tsc']).parent)+os.pathsep+env.get('PATH','')
        # Compiler can execute project code. The whole run must live in a reviewed sandbox.
        result=run_process(['node','scripts/build.mjs'],work/'prototype',output/'compile.log',args.timeout,env)
        rows.append({'id':'compile',**result,'scope':'new temporary build, not the shipped Drop'})
        if result['status']=='PASS':
            build=load(work/'prototype/evidence/build.json');write(output/'candidate-build.json',build)
            commands=[('handoff-self',[sys.executable,'tests_handoff/run.py'],'.','evidence/handoff-self.json')]
            commands += [(s,*SPECS[s]) if s in SPECS else (s,None,None,None) for s in suites]
            for name,cmd,cwd,receipt in commands:
                if name=='new-client-binding':
                    rows.append({'id':name,'status':'BLOCKED','reason':'New web/mobile/extension application tree is not exercised by the inherited preview runner. Supply a reviewed action-level binding to the protected client cases; a passing old preview suite cannot qualify the replacement.'});continue
                if name=='alpha':
                    if not args.service_driver:
                        rows.append({'id':name,'status':'BLOCKED','reason':'Actual isolated service driver required. Supply --service-driver; local preview tests cannot qualify new services.'});continue
                    config=str(Path(args.service_driver).resolve());aroot=output/'alpha-integration'
                    cmd=[sys.executable,str(work/'tools/alpha_acceptance.py'),'--driver',config,'--profile','founder-alpha','--out',str(aroot)]
                    r=run_process(cmd,work,output/'alpha.log',args.timeout,env);r['id']='alpha'
                    if not (aroot/'result.json').is_file():r.update(status='FAIL',reason='NO_FRESH_INTEGRATION_RECEIPT')
                    else:
                        ar=load(aroot/'result.json');r['passed']=ar['passed'];r['case_count']=ar['total'];r['mode']=ar['mode'];r['receipt_sha256']=sha(aroot/'result.json')
                        required=set(load(work/'agent/alpha_scenarios.json')['profiles']['founder-alpha']['case_ids'])
                        got=[x['id'] for x in ar['results']]
                        if set(got)!=required or len(set(got))!=len(got):r.update(status='FAIL',reason='INCOMPLETE_INTEGRATION_CASES')
                        elif ar['result']=='PASS_SCOPED_DRIVER' and ar['mode']=='real_services':r['status']='PASS'
                        else:r.update(status='FAIL' if ar['result']=='FAIL' else 'BLOCKED',reason='REAL_SERVICE_INTEGRATION_NOT_ESTABLISHED')
                    rows.append(r);print('alpha: '+r['status'],flush=True);continue
                if name=='specification':cmd=[sys.executable,'-m','pytest','-q','--junitxml='+str(output/'specification.junit.xml')];cwd='specification'
                if name=='type-interfaces':cmd=[tools['tsc'],'--noEmit','--strict','--target','ES2022','--lib','ES2022,DOM','contracts/adapter.interface.ts','contracts/v1/adapter.interface.ts'];cwd='specification'
                if not cmd:raise CheckError('Suite has no command '+name)
                if receipt:
                    rp=work/receipt
                    if rp.exists():rp.unlink()
                r=run_process(cmd,work/cwd,output/(name+'.log'),args.timeout,env);r['id']=name;r['command']=cmd;r['working_directory']=cwd
                if name=='specification' and (output/'specification.junit.xml').exists():
                    v,n=junit_verdict(output/'specification.junit.xml',len(suite_manifest[name]['required_ids']));r['case_count']=n
                    import xml.etree.ElementTree as ET
                    cases=ET.parse(output/'specification.junit.xml').getroot().findall('.//testcase');actual={(c.get('classname','')+'::'+c.get('name','')) for c in cases}
                    if not set(suite_manifest[name]['required_ids']).issubset(actual):v='MISSING_CASES'
                    if v!='PASS':r.update(status='FAIL',reason=v)
                elif receipt:
                    if not (work/receipt).is_file():r.update(status='BLOCKED' if r.get('exit_code')==2 else 'FAIL',reason='NO_FRESH_RECEIPT')
                    else:
                        report=load(work/receipt);write(output/(name+'.json'),report)
                        if name=='browser-origin' and r.get('exit_code')==2:r.update(status='BLOCKED',reason=report.get('reason','ACTUAL_ORIGIN_UNQUALIFIED'))
                        else:
                            v=receipt_verdict(report,suite_manifest[name]['required_ids'],suite_manifest[name].get('allowed_deferred',[]));r['case_count']=len(report.get('results',[]));r['passed']=report.get('passed');r['deferred']=report.get('deferred',0)
                            if report.get('sourceHash')!=build['sourceHash']:v='STALE_BUILD'
                            if v!='PASS':r.update(status='FAIL',reason=v)
                            elif r['status']!='PASS':r['reason']='PROCESS_FAILURE_DESPITE_RECEIPT'
                        r['receipt_sha256']=sha(output/(name+'.json'))
                rows.append(r);print(name+': '+r['status'],flush=True)
            # Bind a fresh internal build output manifest, not the untouched deliverable ZIP.
            artifacts={p.relative_to(work/'prototype/dist').as_posix():sha(p) for p in (work/'prototype/dist').rglob('*') if p.is_file()}
            write(output/'candidate-artifacts.json',artifacts)
    after=inventory(root)
    if before!=after:rows.append({'id':'input-stability','status':'FAIL','reason':'Candidate changed while checks ran; no claim can bind this mixed revision.'})
    errors=locked(root)
    if errors:rows.append({'id':'post-run-integrity','status':'FAIL','reason':'; '.join(errors)})
    verdict='FAIL' if any(r['status']=='FAIL' for r in rows) else 'BLOCKED' if any(r['status']=='BLOCKED' for r in rows) else 'PASS_LOCAL_FEEDBACK'
    selected_rows=[r for r in load(root/'agent/traceability_matrix.json') if not reqs or r['requirement_id'] in reqs]
    gapcount=sum(r['verification_readiness']=='PLAN_ONLY' for r in selected_rows)
    report={'schema_version':'SH-RUN-1','harness':'AG-1.0.0','kit':load(root/'release/current.json')['kit_id'],'run_id':stamp,'started_at':start,'ended_at':now(),'result':verdict,'tier':args.tier,'selection':scope,'requirements_selected':reqs,'input_digest':digest_files(before),'locks':{p:sha(root/p) for p in ['behavior/oracle.lock.json','agent/baseline.lock.json']},'environment':{'os':platform.platform(),'python':sys.version.split()[0],'node':shutil.which('node'),'tsc':tools['tsc'],'runtime_versions':runtime_versions(tools)},'trace':trace,'plan_only_requirements_in_selection':gapcount,'unbound_new_client_roots':[p for p in ['apps/web','apps/mobile','apps/extension'] if (root/p).exists()],'suite_results':rows,'behavioral_status':'PARTIAL_LOCAL_EVIDENCE_ONLY','merge_status':'FULL_UNFILTERED_SUITE_REQUIRED' if args.tier=='fast' else 'INDEPENDENT_REVIEW_AND_APPLICABLE_EXTERNAL_GATES_REQUIRED','release_status':'BLOCKED','release_reason':'This command never grants consumer-beta, hosting, signing, payment, rights or independent approval. See inherited grader profiles.','trust_boundary':'Executed code is trusted by the local operator only. No cryptographic independent attestation is created.'}
    write(output/'result.json',report)
    print(json.dumps({'result':verdict,'tier':args.tier,'suites':[(r['id'],r['status']) for r in rows],'out':str(output/'result.json'),'release':'BLOCKED'},indent=2))
    return 0 if verdict=='PASS_LOCAL_FEEDBACK' else 1 if verdict=='FAIL' else 2


def main():
    ap=argparse.ArgumentParser(description=__doc__);sub=ap.add_subparsers(dest='command',required=True)
    sub.add_parser('doctor');tr=sub.add_parser('trace');tr.add_argument('--requirement')
    pl=sub.add_parser('plan');pl.add_argument('--packet',required=True)
    run=sub.add_parser('run');run.add_argument('--tier',choices=['fast','full','origin'],default='fast');run.add_argument('--requirement');run.add_argument('--packet');run.add_argument('--changed',action='append');run.add_argument('--service-driver',help='Actual isolated driver config for operated-service work; does not authorize production');run.add_argument('--out');run.add_argument('--timeout',type=int,default=120)
    a=ap.parse_args();root=ROOT
    if a.command=='doctor':
        tools,missing=needs(FULL,root);bad=locked(root);trace=validate_trace(root);r={'status':'BLOCKED' if missing or bad or trace['status']!='PASS' else 'READY_FOR_LOCAL_CHECKS','versions':load(root/'release/current.json'),'tools':tools,'missing_full_check_dependencies':missing,'protected_drift':bad,'trace':trace,'network_or_live_permission':'NONE','independent_release_approval':False,'contract_decisions':load(root/'agent/contract_decisions.json'),'next':'python3 tools/agent_check.py run --tier fast'};print(json.dumps(r,indent=2));return 2 if missing or bad or r['trace']['status']!='PASS' else 0
    if a.command=='trace':
        rows=load(root/'agent/traceability_matrix.json')
        if a.requirement:
            rows=[r for r in rows if r['requirement_id']==a.requirement]
            if not rows:raise CheckError('Unknown requirement')
        print(json.dumps(rows if a.requirement else validate_trace(root),indent=2));return 0
    if a.command=='plan':
        rows=[p for p in load(root/'agent/work_packets.json') if p['id']==a.packet]
        if not rows:raise CheckError('Unknown packet')
        p=rows[0];p={**p,'first_local_command':'python3 tools/agent_check.py run --tier fast --packet '+p['id'],'alpha_command':'python3 tools/alpha_acceptance.py --list --packet '+p['id'] if p['id'] in ['P05','P06','P07','P08'] else 'See named plan; no fake integration tests.'};print(json.dumps(p,indent=2));return 0
    if not 5<=a.timeout<=600:raise CheckError('Per-suite timeout must be 5..600 seconds')
    return do_run(a,root)
if __name__=='__main__':
    try:raise SystemExit(main())
    except (CheckError,OSError,ValueError) as e:print(json.dumps({'result':'BLOCKED','reason':str(e),'release':'BLOCKED'}));raise SystemExit(2)

`````




## Native source: `tools/alpha_acceptance.py`

SHA256: `7b1c0c08e6a3db6704ad9df0a771f82b4eeb972bda262b614794e73ac5f7b5cf`

`````python
#!/usr/bin/env python3
"""Run protected integration scenarios against a real candidate driver, never a mock success.
No driver is supplied by this kit. --list documents ready assertions. A missing implementation exits 2.
"""
from __future__ import annotations
import argparse,json,sys,uuid,time
from pathlib import Path
from agentlib.core import ROOT,load,write,sha,now,check_lock,CheckError,canonical
from agentlib.protocol import Driver,assertion


def selected(corpus,packet=None,req=None,ids=None,profile=None):
    cases=corpus['cases'];known={c['id'] for c in cases}
    if profile:
        if profile not in corpus.get('profiles',{}):raise CheckError('Unknown integration profile')
        allowed=set(corpus['profiles'][profile]['case_ids']);cases=[c for c in cases if c['id'] in allowed]
        if ids and not set(ids).issubset(allowed):raise CheckError('Selected case is outside this phase profile; use all-planned for V2 migration')
    if ids and not set(ids).issubset(known):raise CheckError('Unknown case identifier')
    r=[c for c in cases if (not packet or c['packet']==packet) and (not req or req in c['requirements']) and (not ids or c['id'] in ids)]
    if not r:raise CheckError('No integration cases match selection; no empty green result')
    return r


def evaluate(cases,driver,fixture):
    rows=[]
    for c in cases:
        outcomes=[];status='PASS';reason=None
        try:
            reset=driver.call('reset',{'fixture':fixture,'fixture_id':c['setup'],'reset_external_effects':True})
            if reset['status']=='NOT_IMPLEMENTED':status='BLOCKED';reason='RESET_NOT_IMPLEMENTED'
            elif reset['status']!='OK':status='FAIL';reason='RESET_ERROR'
            elif reset['result'].get('isolated_test_environment') is not True or reset['result'].get('external_payments_enabled') is not False:status='FAIL';reason='UNSAFE_OR_UNDECLARED_TEST_ENVIRONMENT'
            if status=='PASS':
                for s in c['steps']:
                    r=driver.call(s['action'],s['params']) # No requirement, case ID, or expected assertion passed.
                    if r['status']=='NOT_IMPLEMENTED':status='BLOCKED';reason='ACTION_NOT_IMPLEMENTED';outcomes.append({'step':s['step_id'],'action':s['action'],'status':'BLOCKED'});break
                    if r['status']!='OK':status='FAIL';reason='DRIVER_ACTION_ERROR';outcomes.append({'step':s['step_id'],'action':s['action'],'status':'FAIL'});break
                    verdicts=[{'path':a['path'],'op':a['op'],'passed':assertion(r['result'],a)} for a in s['assertions']]
                    passed=all(x['passed'] for x in verdicts)
                    outcomes.append({'step':s['step_id'],'action':s['action'],'status':'PASS' if passed else 'FAIL','assertions':verdicts,'result_sha256':__import__('hashlib').sha256(canonical(r['result']).encode()).hexdigest()})
                    if not passed:status='FAIL';reason='ASSERTION_MISMATCH';break
        except (ValueError,OSError) as e:status='FAIL';reason=str(e)
        rows.append({'id':c['id'],'requirements':c['requirements'],'status':status,'reason':reason,'steps':outcomes})
        # Protocol errors cannot be safely resumed as another independent transaction stream.
        if reason and reason.startswith('DRIVER_'):
            for rest in cases[len(rows):]:rows.append({'id':rest['id'],'requirements':rest['requirements'],'status':'BLOCKED','reason':'DRIVER_UNAVAILABLE_AFTER_PROTOCOL_ERROR','steps':[]})
            break
    return rows


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--list',action='store_true');ap.add_argument('--packet');ap.add_argument('--requirement');ap.add_argument('--case',action='append',dest='cases')
    ap.add_argument('--driver',help='JSON file: {"argv":[...],"implementation_root":"...","mode":"real_services"|"in_memory"}; argv is executed without a shell')
    ap.add_argument('--profile',choices=['founder-alpha','all-planned'],default='founder-alpha');ap.add_argument('--out');ap.add_argument('--timeout',type=float,default=10);a=ap.parse_args()
    if not 0.1<=a.timeout<=120:ap.error('Timeout must be within 0.1..120 seconds')
    guarded_paths=['agent/alpha_scenarios.json','agent/baseline.lock.json','behavior/oracle.lock.json','tools/alpha_acceptance.py','tools/agentlib/core.py','tools/agentlib/protocol.py']
    guarded_inputs={rel:sha(ROOT/rel) for rel in guarded_paths if (ROOT/rel).is_file()}
    corpus=load(ROOT/'agent/alpha_scenarios.json');fixture=load(ROOT/corpus['fixture'])
    guarded_inputs[corpus['fixture']]=sha(ROOT/corpus['fixture'])
    try:
        cases=selected(corpus,a.packet,a.requirement,a.cases,a.profile)
        for lock in ['behavior/oracle.lock.json','agent/baseline.lock.json']:
            if not (ROOT/lock).exists():raise CheckError('Missing protected baseline '+lock)
            if check_lock(ROOT,lock):raise CheckError('Protected baseline changed: '+lock)
    except CheckError as e:print(json.dumps({'status':'BLOCKED','reason':str(e)}));return 2
    if a.list:
        print(json.dumps({'status':'READY_TO_IMPLEMENT_DRIVER','profile':a.profile,'cases':[{k:c[k] for k in ['id','title','packet','requirements','product_phase']} for c in cases],'assertions':sum(len(s['assertions']) for c in cases for s in c['steps']),'readiness':'A complete scenario is not an executed integration. No production authorization.'},indent=2));return 0
    stamp=__import__('datetime').datetime.now(__import__('datetime').timezone.utc).strftime('%Y%m%dT%H%M%SZ')+'-'+uuid.uuid4().hex[:8]
    out=Path(a.out).resolve() if a.out else ROOT/'.agent-runs'/('alpha-'+stamp);out.mkdir(parents=True,exist_ok=False)
    start=now();rows=[];mode=None;driver_hash=None;implementation_files={};implementation_changed=False
    if not a.driver:
        rows=[{'id':c['id'],'requirements':c['requirements'],'status':'BLOCKED','reason':'MISSING_IMPLEMENTATION_DRIVER','steps':[]} for c in cases]
    else:
        config_path=Path(a.driver).resolve();config=load(config_path);argv=config.get('argv');mode=config.get('mode')
        if not isinstance(argv,list) or not argv or not all(isinstance(s,str) and s for s in argv) or mode not in ['real_services','in_memory']:
            raise CheckError('Invalid driver config')
        cwd=Path(config.get('implementation_root','.'));cwd=cwd if cwd.is_absolute() else config_path.parent/cwd;cwd=cwd.resolve()
        if not cwd.is_dir():raise CheckError('Missing candidate implementation_root')
        driver_hash=sha(config_path)
        files=config.get('source_files')
        if not isinstance(files,list) or not files or not all(isinstance(f,str) and f for f in files):raise CheckError('source_files must declare driver and candidate implementation inputs; no config-only evidence hash')
        from agentlib.core import contained
        implementation_files={f:sha(contained(cwd,f)) for f in files}
        with Driver(argv,cwd,out/'driver.stderr.log',a.timeout) as d:rows=evaluate(cases,d,fixture)
        implementation_changed=any(sha(contained(cwd,f))!=h for f,h in implementation_files.items())
    if any(not (ROOT/rel).is_file() or sha(ROOT/rel)!=h for rel,h in guarded_inputs.items()):
        rows.append({'id':'acceptance-input-stability','requirements':[],'status':'FAIL','reason':'Protected acceptance or verifier inputs changed during the run','steps':[]})
    if implementation_changed:
        rows.append({'id':'driver-input-stability','requirements':[],'status':'FAIL','reason':'Candidate implementation changed during integration run','steps':[]})
    fail=sum(r['status']=='FAIL' for r in rows);blocked=sum(r['status']=='BLOCKED' for r in rows);passed=sum(r['status']=='PASS' for r in rows)
    result='FAIL' if fail else 'BLOCKED' if blocked else 'PASS_SCOPED_DRIVER'
    record={'schema_version':'SH-RUN-1','suite':'alpha','profile':a.profile,'acceptance_inputs':guarded_inputs,'implementation_files':implementation_files,'started_at':start,'ended_at':now(),'result':result,'mode':mode,'driver_config_sha256':driver_hash,'scenario_sha256':guarded_inputs['agent/alpha_scenarios.json'],'fixture_sha256':guarded_inputs[corpus['fixture']],'passed':passed,'failed':fail,'blocked':blocked,'total':len(rows),'results':rows,'release_status':'BLOCKED','qualification_limit':'Self-declared driver mode is not proof. Real-service receipts require independent database/provider, actual-host, rights and device evidence. This is not release approval.','privacy':'No complete driver responses are echoed; synthetic result hashes and assertion locations retained. Review stderr before sharing.'}
    write(out/'result.json',record);print(json.dumps({'result':result,'passed':passed,'failed':fail,'blocked':blocked,'out':str(out/'result.json'),'release':'BLOCKED'},indent=2));return 0 if result=='PASS_SCOPED_DRIVER' else 1 if fail else 2
if __name__=='__main__':
    try:raise SystemExit(main())
    except (ValueError,OSError) as e:print(json.dumps({'result':'BLOCKED','reason':str(e)}));raise SystemExit(2)

`````




## Native source: `tools/mutation_probe.py`

SHA256: `ce70418dc1bf146c207adcfb072518c296ebb4e90a0c85eeae7c087559ab157c`

`````python
#!/usr/bin/env python3
"""Targeted real-code mutation sensitivity. Mutants live only in temporary copies.
Compilation errors, missing labels and runtime infrastructure failures do not count as killed behavior mutants.
"""
from __future__ import annotations
import argparse,json,sys,tempfile,uuid,datetime
from pathlib import Path
from agentlib.core import *
from agent_check import snapshot,locked,SPECS,needs,verify_input_symlinks

def main():
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--out');a=ap.parse_args()
 if locked(ROOT):raise CheckError('Protected input drift')
 config=load(ROOT/'agent/mutation_targets.json');manifest=load(ROOT/'agent/suite_manifest.json');tools,missing=needs(['domain','parity','acceptance'],ROOT)
 if missing:raise CheckError('Missing '+', '.join(missing))
 stamp=datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')+'-'+uuid.uuid4().hex[:8]
 out=Path(a.out).resolve() if a.out else ROOT/'.agent-runs'/('mutation-'+stamp);out.mkdir(parents=True,exist_ok=False);rows=[];before=inventory(ROOT);verify_input_symlinks(ROOT)
 with tempfile.TemporaryDirectory(prefix='shopping-home-mutants-') as tmp:
  work=Path(tmp)/'kit';work.mkdir();snapshot(ROOT,work);env=clean_env();env['PATH']=str(Path(tools['tsc']).parent)+__import__('os').pathsep+env['PATH']
  baseline=run_process(['node','scripts/build.mjs'],work/'prototype',out/'baseline-build.log',120,env)
  if baseline['status']!='PASS':raise CheckError('Baseline does not build')
  for suite in ['domain','parity','acceptance']:
   cmd,cwd,receipt=SPECS[suite];run=run_process(cmd,work/cwd,out/('baseline-'+suite+'.log'),120,env)
   if run['status']!='PASS' or receipt_verdict(load(work/receipt),manifest[suite]['required_ids'],manifest[suite].get('allowed_deferred',[]))!='PASS':raise CheckError('Mutation sensitivity requires a passing unmutated baseline')
  for c in config['cases']:
   p=contained(work,c['path']);original=p.read_text();r={'id':c['id'],'path':c['path'],'requirements':c['requirements'],'status':'BLOCKED','baseline_source_sha256':__import__('hashlib').sha256(original.encode()).hexdigest()}
   if original.count(c['before'])!=1:r['reason']='MUTATION_TARGET_DRIFT';rows.append(r);continue
   try:
    p.write_text(original.replace(c['before'],c['after'],1));r['mutant_source_sha256']=sha(p)
    b=run_process(['node','scripts/build.mjs'],work/'prototype',out/(c['id']+'-build.log'),120,env)
    if b['status']!='PASS':r['reason']='INVALID_MUTANT_BUILD';rows.append(r);continue
    cmd,cwd,receipt=SPECS[c['suite']];(work/receipt).unlink(missing_ok=True)
    run=run_process(cmd,work/cwd,out/(c['id']+'-test.log'),120,env)
    if not (work/receipt).is_file():r['reason']='NO_COMPLETE_BEHAVIOR_RECEIPT';rows.append(r);continue
    report=load(work/receipt);write(out/(c['id']+'.json'),report)
    ids={x['id'] for x in report['results']};fail=[x['id'] for x in report['results'] if x.get('passed') is False or x.get('status')=='FAIL']
    required=manifest[c['suite']]['required_ids']
    if not set(required).issubset(ids):r['reason']='INCOMPLETE_SUITE'
    elif fail and run.get('exit_code')==1 and (not c['required_failure'] or c['required_failure'] in fail):r.update(status='KILLED_BY_BEHAVIOR_TEST',failing_cases=fail)
    elif run.get('exit_code')==0 and not fail:r.update(status='SURVIVED',reason='Known prohibited mutation escaped selected suite')
    else:r['reason']='FAILURE_NOT_BOUND_TO_EXPECTED_BEHAVIOR'
   finally:p.write_text(original)
   rows.append(r)
 verdict='PASS_SENSITIVITY' if all(x['status']=='KILLED_BY_BEHAVIOR_TEST' for x in rows) else 'FAIL' if any(x['status']=='SURVIVED' for x in rows) else 'BLOCKED'
 if inventory(ROOT)!=before:verdict='FAIL';rows.append({'id':'input-stability','status':'FAIL'})
 result={'version':config['version'],'run_at':now(),'result':verdict,'input_digest':digest_files(before),'scope':config['scope'],'results':rows,'killed':sum(x['status']=='KILLED_BY_BEHAVIOR_TEST' for x in rows),'total':len(config['cases']),'release_status':'BLOCKED','independent_review':False};write(out/'result.json',result);print(json.dumps(result,indent=2));print('Evidence: '+str(out/'result.json'));return 0 if verdict=='PASS_SENSITIVITY' else 1 if verdict=='FAIL' else 2
if __name__=='__main__':
 try:raise SystemExit(main())
 except (ValueError,OSError) as e:print(json.dumps({'result':'BLOCKED','reason':str(e)}));raise SystemExit(2)

`````




## Native source: `tools/export_trace_views.py`

SHA256: `814d03d74277480e75eade1caefdb94f1c42e3701cc262fc1c89ed974bb52a57`

`````python
#!/usr/bin/env python3
"""Generate private read-only trace views from the controlled matrix. Never edits that matrix or qualifications."""
import argparse,csv,json,hashlib,html
from pathlib import Path
from agentlib.core import ROOT,load,sha
ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--out',required=True);a=ap.parse_args();out=Path(a.out).resolve();out.mkdir(parents=True,exist_ok=False)
rows=load(ROOT/'agent/traceability_matrix.json');digest=sha(ROOT/'agent/traceability_matrix.json')
fields=[k for k in rows[0] if k not in ['fresh_evidence','historical_evidence']]
with (out/'traceability.csv').open('w',newline='') as f:
 w=csv.DictWriter(f,fieldnames=fields);w.writeheader()
 for r in rows:w.writerow({k:json.dumps(r[k],ensure_ascii=False) if isinstance(r[k],(list,dict)) else r[k] for k in fields})
parts=['# Full private traceability matrix','',f'Source matrix SHA256: `{digest}`. Whole-requirement status is NOT_QUALIFIED. Case linkage is partial evidence.','']
for r in rows:
 parts += [f"## {r['requirement_id']}",'',r['requirement'],'','Source: '+json.dumps(r['source'],ensure_ascii=False),'','Interpretation: '+r['interpretation'],'','Plans: '+', '.join(r['verification_plans']),'','Execution: '+', '.join(r['execution_packets']),'','Current preview cases: '+(', '.join(r['case_ids']) or 'None bound; see plan'),'','Reference/verifier cases: '+(', '.join(r['reference_case_ids']) or 'None bound'),'','Candidate service cases: '+(', '.join(r['service_case_ids']) or 'None defined in this service slice'),'','Implementation: '+json.dumps(r['implementation'],ensure_ascii=False),'','Boundary: '+r['boundary'],'']
(out/'traceability.md').write_text('\n'.join(parts))
# Escape HTML from source statements. UI is local/private and contains no runtime/test execution affordance.
cards=[]
for r in rows:
 e=html.escape;chunks=''
 for name,key in [('Source','source'),('Interpretation','interpretation'),('Plans','verification_plans'),('Work packets','execution_packets'),('Preview cases','case_ids'),('Reference/verifier cases','reference_case_ids'),('Ready service cases','service_case_ids'),('Implementation','implementation'),('Boundary','boundary')]:
  value=r[key];text=json.dumps(value,ensure_ascii=False) if isinstance(value,(list,dict)) else value
  chunks+=f'<dt>{name}</dt><dd>{e(text or "Not established")}</dd>'
 cards.append(f'<article data-search="{e(r["requirement_id"]+" "+r["requirement"]+" "+" ".join(r["execution_packets"]))}"><summary><b>{e(r["requirement_id"])}</b><span>{e(r["requirement"])}</span></summary><p class="status">NOT QUALIFIED · {e(r["verification_readiness"].replace("_"," "))}</p><details><summary>Inspect source, cases and implementation boundary</summary><dl>{chunks}</dl></details></article>')
page='''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Shopping Home — private project trace</title><style>*{box-sizing:border-box}body{margin:0;background:#f5f7fa;color:#1d2b3a;font:15px/1.5 system-ui,sans-serif}main{max-width:1160px;margin:auto;padding:40px 24px}h1{font-size:32px;margin-bottom:8px}.notice{border-left:4px solid #1877f2;padding:12px 18px;background:white}input{width:100%;padding:14px;border:1px solid #a4afbf;border-radius:8px;font:inherit;margin:24px 0 10px}article{background:white;border:1px solid #dbe2ea;border-radius:10px;padding:18px;margin:14px 0}article>summary{display:flex;gap:20px}summary b{min-width:140px;color:#1859aa}details>summary{cursor:pointer;color:#1859aa;padding:12px 0}dl{margin:0;display:grid;grid-template-columns:160px 1fr;gap:10px}dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}dt{font-weight:650}.status{font-size:12px;letter-spacing:.04em;color:#6f5211}small{overflow-wrap:anywhere;color:#657388}[hidden]{display:none}@media(max-width:650px){main{padding:20px 12px}article>summary{display:block}summary b{display:block}dl{display:block}dt{margin-top:12px}}</style><main><p>PRIVATE PROJECT CONTROL · AG-1.0.0</p><h1>Source → behavior → evidence</h1><div class="notice">The complete project matrix is below. This is not a consumer screen. A case link or code symbol does not establish full behavior or a live release. Current whole-requirement states remain NOT QUALIFIED.</div><label for="find"><input id="find" placeholder="Find a requirement, behavior or packet" type="search"></label><p id="count"></p>'''+''.join(cards)+f'<small>Source matrix SHA256: {digest}</small></main>'+'''<script>const q=document.getElementById('find'),cards=[...document.querySelectorAll('article')];function draw(){let n=0;for(const c of cards){const show=c.dataset.search.toLowerCase().includes(q.value.toLowerCase());c.hidden=!show;if(show)n++;}document.getElementById('count').textContent=n+' of '+cards.length+' requirements';}q.addEventListener('input',draw);draw();</script></html>'''
(out/'traceability.html').write_text(page)
print(json.dumps({'status':'EXPORTED_VIEWS_ONLY','requirements':len(rows),'source_matrix_sha256':digest,'files':[p.name for p in out.iterdir()]}))

`````




## Native source: `tools/build_current_knowledge.py`

SHA256: `f6226343aa02d9bfa8ad2e72106988e6fd35c436c224541a6eb346b49adaab83`

``````python
#!/usr/bin/env python3
"""Generate private, full-content knowledge views from the native kit. Never changes authoritative inputs."""
from __future__ import annotations
import argparse,hashlib,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]

def section(path,raw=False):
    p=ROOT/path;data=p.read_bytes();text=data.decode('utf-8');digest=hashlib.sha256(data).hexdigest()
    header=f'\n\n## Native source: `{path}`\n\nSHA256: `{digest}`\n\n'
    if raw:
        fence='`````'
        while fence in text:fence+='`'
        lang={'json':'json','py':'python','cjs':'javascript','csv':'csv'}.get(p.suffix[1:],'text')
        return header+f'{fence}{lang}\n{text}\n{fence}\n'
    return header+text+'\n'

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--out',required=True);a=ap.parse_args()
    out=Path(a.out).resolve();out.mkdir(parents=True,exist_ok=False)
    version=json.loads((ROOT/'release/current.json').read_text())
    header=f'''# Shopping Home — current project knowledge\n\nDistribution: **{version['kit_id']}**.\n\nPrivate agent/project material, never a consumer deployment. This document embeds complete native source content, not summaries. The inherited SPEC-1.3.0 / DROP-1.3.0 / BC-1.0.0 component baseline is explicitly preserved. Headers naming the prior distribution inside inherited content are historical component context, not a competing active version. Current distribution and additive execution rules are controlled by `release/current.json`, root `AGENTS.md`, and AH-1.0.0. No test result is a production approval.\n\nUse the original native files for execution. Never execute a pasted Markdown code block in place of the controlled source. All embedded sources carry hashes so a later generator can detect stale views.\n'''
    groups={
     '01_Shopping_Home_Master.md':[
      ('release/current.json',True),('AGENTS.md',False),('docs/AGENT_EXECUTION_ADDENDUM.md',False),('docs/VERSION_ADDENDUM.md',False),('START_HERE.md',False),
      ('specification/project_knowledge/01_Basket_Master_Specification.md',False)],
     '02_Shopping_Home_Contracts_And_Agent_Tooling.md':[
      ('agent/DRIVER_PROTOCOL.md',False),('agent/ALPHA_CASEBOOK.md',False),('agent/contract_decisions.json',True),
      ('specification/project_knowledge/02_Basket_Contracts_and_Reference.md',False),
      ('agent/alpha_scenarios.json',True),('agent/fixtures/alpha_base.json',True),('agent/mutation_targets.json',True)],
     '03_Shopping_Home_Work_Trace_And_Verification.md':[
      ('operations/AGENT_START_PROMPT.md',False),('ci/TRUSTED_ITERATION_GUIDE.md',False),('research/FOUNDER_ALPHA_AND_DECISION_SERVICE.md',False),
      ('specification/project_knowledge/03_Basket_Work_and_Verification.md',False),('agent/traceability_matrix.json',True),('agent/test_catalog.json',True),
      ('agent/work_packets.json',True),('agent/suite_manifest.json',True),('agent/coverage_policy.json',True),('agent/changed_path_routing.json',True),('agent/baseline.lock.json',True)]}
    groups['02_Shopping_Home_Contracts_And_Agent_Tooling.md'] += [(p.relative_to(ROOT).as_posix(),True) for p in sorted((ROOT/'tools/agentlib').glob('*.py'))]
    groups['02_Shopping_Home_Contracts_And_Agent_Tooling.md'] += [(f'tools/{n}',True) for n in ['agent_check.py','alpha_acceptance.py','mutation_probe.py','export_trace_views.py','build_current_knowledge.py']]
    groups['02_Shopping_Home_Contracts_And_Agent_Tooling.md'] += [(p.relative_to(ROOT).as_posix(),True) for p in sorted((ROOT/'tests_handoff').glob('*.py'))]
    report=ROOT/'evidence/agent-handoff/VERIFICATION_SUMMARY.md'
    if report.is_file():groups['03_Shopping_Home_Work_Trace_And_Verification.md'].append((report.relative_to(ROOT).as_posix(),False))
    for p in sorted((ROOT/'agent/packets').glob('*.md')):groups['03_Shopping_Home_Work_Trace_And_Verification.md'].append((p.relative_to(ROOT).as_posix(),False))
    for p in sorted((ROOT/'research').glob('*.csv')):groups['03_Shopping_Home_Work_Trace_And_Verification.md'].append((p.relative_to(ROOT).as_posix(),True))
    mapping={}
    for name,files in groups.items():
        text=header+'\n\n'.join(section(p,raw) for p,raw in files)
        (out/name).write_text(text)
        mapping[name]={p:hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p,_ in files}
    # The metadata belongs beside the native engineering inputs, not as a fourth required knowledge upload.
    print(json.dumps({'status':'COMPLETE_VIEWS_GENERATED','output':str(out),'files':mapping},indent=2))
if __name__=='__main__':main()

``````




## Native source: `tests_handoff/run.py`

SHA256: `dcdfdf85dfd862bd322c9caac7f6b1950ffdfb2967c4dd3939910de20c975507`

`````python
#!/usr/bin/env python3
"""Case-level receipts for the verifier's own tests. No product-release attestation."""
import unittest,json,sys,datetime
from pathlib import Path
K=Path(__file__).resolve().parents[1];sys.path.insert(0,str(K/'tests_handoff'));import test_handoff
class Recorded(unittest.TextTestResult):
 def __init__(self,*a,**kw):super().__init__(*a,**kw);self.rows=[]
 def addSuccess(self,t):super().addSuccess(t);self.rows.append({'id':t.id(),'status':'PASS'})
 def addFailure(self,t,e):super().addFailure(t,e);self.rows.append({'id':t.id(),'status':'FAIL','reason':str(e[1])[:2000]})
 def addError(self,t,e):super().addError(t,e);self.rows.append({'id':t.id(),'status':'FAIL','reason':str(e[1])[:2000]})
 def addSkip(self,t,r):super().addSkip(t,r);self.rows.append({'id':t.id(),'status':'SKIPPED','reason':str(r)})
 def addExpectedFailure(self,t,e):super().addExpectedFailure(t,e);self.rows.append({'id':t.id(),'status':'XFAIL'})
 def addUnexpectedSuccess(self,t):super().addUnexpectedSuccess(t);self.rows.append({'id':t.id(),'status':'XPASS'})
s=unittest.defaultTestLoader.loadTestsFromModule(test_handoff);r=unittest.TextTestRunner(verbosity=1,resultclass=Recorded).run(s)
build=json.loads((K/'prototype/evidence/build.json').read_text())
report={'sourceHash':build['sourceHash'],'runAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'passed':sum(x['status']=='PASS' for x in r.rows),'failed':sum(x['status']=='FAIL' for x in r.rows),'total':len(r.rows),'results':r.rows,'scope':'Tests of handoff/selection/protocol/trace integrity, NOT completed product services.'}
(K/'evidence/handoff-self.json').write_text(json.dumps(report,indent=2)+'\n');raise SystemExit(0 if r.wasSuccessful() and all(x['status']=='PASS' for x in r.rows) else 1)

`````




## Native source: `tests_handoff/test_handoff.py`

SHA256: `cc04d1c8d3eecca3adfec3bb80e5c55634beed6de13d55e6b26ce8a5c8582c35`

`````python
import shutil
"""Tests OF the iteration handoff/verifier, not evidence for a completed Shopping Home service.
Ephemeral driver programs below deliberately respond incorrectly. None implements product behavior.
"""
from pathlib import Path
import copy,json,os,sys,tempfile,unittest
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'tools'))
from agentlib.core import *
from agentlib.protocol import pointer,assertion,same,Driver,MISSING
from agentlib.contracts import request_schema_errors,observed_contract_gaps
from alpha_acceptance import selected,evaluate
from agent_check import choose
from types import SimpleNamespace

class Receipts(unittest.TestCase):
    def good(self):return {'passed':1,'failed':0,'total':1,'results':[{'id':'required','status':'PASS'}]}
    def test_complete_case_pass(self):self.assertEqual(receipt_verdict(self.good(),['required']),'PASS')
    def test_empty_suite_not_green(self):self.assertNotEqual(receipt_verdict({'passed':0,'results':[]},[]),'PASS')
    def test_missing_required_case(self):self.assertEqual(receipt_verdict(self.good(),['missing']),'MISSING_CASES')
    def test_duplicate_identifier(self):
        r=self.good();r['results']*=2;r['passed']=2;r['total']=2
        self.assertEqual(receipt_verdict(r,['required']),'DUPLICATE_OR_INVALID_CASE')
    def test_forged_pass_counter(self):
        r=self.good();r['passed']=50000;self.assertEqual(receipt_verdict(r,['required']),'INCONSISTENT_COUNTER')
    def test_hidden_row_failure(self):
        r=self.good();r['results'][0]['status']='FAIL';self.assertEqual(receipt_verdict(r,['required']),'FAIL')
    def test_boolean_failure_cannot_be_hidden(self):
        r=self.good();r['results'][0]['passed']=False;self.assertEqual(receipt_verdict(r,['required']),'FAIL')
    def test_skipped_is_not_success(self):
        for state in ['SKIP','SKIPPED','XFAIL','XPASS','NOT_RUN','BLOCKED']:
            r=self.good();r['results'][0]['status']=state;self.assertEqual(receipt_verdict(r,['required']),'UNEXECUTED_CASE')
    def test_delegation_requires_exact_allowance(self):
        r=self.good();r['results'].append({'id':'delegate','status':'DEFERRED_TO_GRADER_SELF_TEST'});r.update(deferred=1,total=2)
        self.assertNotEqual(receipt_verdict(r,['required','delegate']),'PASS')
        self.assertEqual(receipt_verdict(r,['required','delegate'],['delegate']),'PASS')
    def test_unexecuted_boolean_record(self):
        r=self.good();r['results'][0]={'id':'required'};self.assertEqual(receipt_verdict(r,['required']),'UNEXECUTED_CASE')
    def test_counter_claim_cannot_replace_results(self):self.assertNotEqual(receipt_verdict({'passed':1,'failed':0},['required']),'PASS')
    def test_junit_skip_and_zero_are_not_success(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'x.xml';p.write_text('<testsuite><testcase name="a"><skipped/></testcase></testsuite>');self.assertNotEqual(junit_verdict(p)[0],'PASS')
            p.write_text('<testsuite/>');self.assertNotEqual(junit_verdict(p)[0],'PASS')

class Integrity(unittest.TestCase):
    def test_original_oracle_unchanged(self):self.assertEqual(check_lock(ROOT,'behavior/oracle.lock.json'),[])
    def test_complete_228_row_matrix(self):
        r=validate_trace(ROOT);self.assertEqual(r['status'],'PASS',r['errors']);self.assertEqual(r['requirements'],228);self.assertEqual(r['source_requirements'],39);self.assertEqual(r['verification_plans'],61)
    def test_service_cases_do_not_claim_implementation(self):
        c=load(ROOT/'agent/alpha_scenarios.json');self.assertEqual(c['independent_review'],'not obtained')
        for t in c['cases']:self.assertEqual(t['status_at_delivery'],'NOT_IMPLEMENTED')
    def test_plan_only_never_qualified(self):
        for r in load(ROOT/'agent/traceability_matrix.json'):
            self.assertEqual(r['full_requirement_status'],'NOT_QUALIFIED')
            if r['verification_readiness']=='PLAN_ONLY':self.assertEqual(r['case_ids'],[])
    def test_original_normative_wording_preserved(self):
        old={r['id']:r for r in load(ROOT/'specification/data/requirements.json')}
        for r in load(ROOT/'agent/traceability_matrix.json'):self.assertEqual(r['requirement'],old[r['requirement_id']]['requirement']);self.assertEqual(r['source'],old[r['requirement_id']]['source'])
    def test_local_integrity_detects_changed_bytes(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);(p/'x').write_text('a');write(p/'lock.json',{'files':{'x':sha(p/'x')}});self.assertEqual(check_lock(p,'lock.json'),[]);(p/'x').write_text('b');self.assertEqual(check_lock(p,'lock.json'),['x'])
    def test_missing_protected_file_fails(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);write(p/'lock.json',{'files':{'absent':'0'*64}});self.assertEqual(check_lock(p,'lock.json'),['absent'])
    def test_traversal_rejected(self):
        for p in ['../outside','/etc/passwd','a/../../x']:
            with self.assertRaises(CheckError):contained(ROOT,p,False)
    def test_symlinks_rejected(self):
        if os.name=='nt':
            self.assertRaises(CheckError,contained,ROOT,'../outside',False)
            return # Portable path check only; actual Windows symlinks remain a device qualification.
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);(p/'a').write_text('x');(p/'b').symlink_to(p/'a')
            with self.assertRaises(CheckError):contained(p,'b')
    def test_nonfinite_json_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'x';p.write_text('{"a":NaN}')
            with self.assertRaises(CheckError):load(p)
    def test_no_customer_private_defaults_in_fixture(self):
        b=load(ROOT/'agent/fixtures/alpha_base.json');self.assertEqual(b['data_class'],'synthetic_test_only')
        self.assertIn('TEST-ONLY-NOT-REDEEMABLE',canonical(b))
    def test_version_streams_are_not_renumbered(self):
        old=load(ROOT/'release/versions.json');new=load(ROOT/'release/current.json')
        for k in ['system_spec','source_prd','drop','behavior_contract','extension_package']:self.assertEqual(old[k],new[k])
        self.assertNotEqual(old['kit_id'],new['kit_id'])

class Selection(unittest.TestCase):
    def args(self,**kw):return SimpleNamespace(tier='fast',requirement=None,packet=None,changed=None,**kw) if not kw else SimpleNamespace(**{**dict(tier='fast',requirement=None,packet=None,changed=None),**kw})
    def test_default_fast_includes_all_core(self):self.assertEqual(choose(ROOT,self.args())[0],['domain','parity','replay','acceptance','grader-self','package'])
    def test_unknown_requirement_blocked(self):
        with self.assertRaises(CheckError):choose(ROOT,self.args(requirement='NO-SUCH-REQUIREMENT'))
    def test_unknown_packet_blocked(self):
        with self.assertRaises(CheckError):choose(ROOT,self.args(packet='P99'))
    def test_unknown_path_gets_conservative_suite(self):self.assertIn('domain',choose(ROOT,self.args(changed=['unknown/file.ts']))[0])
    def test_services_select_blocked_integration(self):self.assertIn('alpha',choose(ROOT,self.args(changed=['services/api.ts']))[0])
    def test_new_client_cannot_inherit_preview_qualification(self):
        with tempfile.TemporaryDirectory() as t:
            k=Path(t)
            for f in ['agent/test_catalog.json','agent/traceability_matrix.json','agent/work_packets.json']:
                (k/f).parent.mkdir(parents=True,exist_ok=True);shutil.copy2(ROOT/f,k/f)
            (k/'apps/web').mkdir(parents=True)
            self.assertIn('new-client-binding',choose(k,self.args(tier='full'))[0])

    def test_full_cannot_be_filtered(self):
        with self.assertRaises(CheckError):choose(ROOT,self.args(tier='full',requirement='SF-05'))
    def test_empty_alpha_selection_rejected(self):
        with self.assertRaises(CheckError):selected(load(ROOT/'agent/alpha_scenarios.json'),packet='P99')
    def test_alpha_explicit_subset_retains_case(self):
        c=selected(load(ROOT/'agent/alpha_scenarios.json'),ids=['FA-AUTH-01']);self.assertEqual(len(c),1)
    def test_v2_migration_does_not_gate_v1(self):
        c=load(ROOT/'agent/alpha_scenarios.json')
        v1=selected(c,profile='founder-alpha');allc=selected(c,profile='all-planned')
        self.assertEqual(len(v1),54);self.assertEqual(len(allc),55)
        self.assertNotIn('FA-DATA-08',[x['id'] for x in v1])
        self.assertEqual(next(x for x in allc if x['id']=='FA-DATA-08')['packet'],'P10')
    def test_future_case_requires_explicit_phase(self):
        with self.assertRaises(CheckError):selected(load(ROOT/'agent/alpha_scenarios.json'),ids=['FA-DATA-08'],profile='founder-alpha')
    def test_unknown_alpha_case_rejected(self):
        with self.assertRaises(CheckError):selected(load(ROOT/'agent/alpha_scenarios.json'),ids=['BOGUS'])

class CandidateScenarios(unittest.TestCase):
    def test_unique_cases_and_assertions(self):
        c=load(ROOT/'agent/alpha_scenarios.json')['cases'];self.assertEqual(len(c),len({x['id'] for x in c}));self.assertTrue(c)
        for x in c:
            self.assertTrue(x['requirements']);self.assertTrue(any(s['assertions'] for s in x['steps']));self.assertEqual([s['step_id'] for s in x['steps']],list(range(1,len(x['steps'])+1)))
            for s in x['steps']:
                for a in s['assertions']:self.assertIn(a['op'],['eq','absent','length','one_of']);self.assertTrue(a['path'].startswith('/'))
    def test_negative_auth_request_shapes_are_otherwise_valid(self):
        for c in load(ROOT/'agent/alpha_scenarios.json')['cases']:
            for s in c['steps']:
                if s['action']!='request':continue
                p=s['params'];body=copy.deepcopy(p['body'])
                if c['id']=='FA-AUTH-03':
                    self.assertTrue(request_schema_errors(p['method'],p['path'],body));body.pop('owner_id')
                self.assertEqual(request_schema_errors(p['method'],p['path'],body),[],c['id'])
    def test_contract_gaps_remain_visible_not_silently_fixed(self):
        records=load(ROOT/'agent/contract_decisions.json');self.assertEqual(observed_contract_gaps(),records['observed_schema_mismatches']);self.assertTrue(records['observed_schema_mismatches'])
        self.assertTrue(all(x['status']=='UNRESOLVED' for x in records['decisions']))
    def test_no_unlinked_service_requirements(self):
        req={r['id'] for r in load(ROOT/'specification/data/requirements.json')}
        for c in load(ROOT/'agent/alpha_scenarios.json')['cases']:self.assertTrue(set(c['requirements']).issubset(req),c['id'])
    def test_service_cases_have_reciprocal_matrix_edges(self):
        m={r['requirement_id']:r for r in load(ROOT/'agent/traceability_matrix.json')}
        for c in load(ROOT/'agent/alpha_scenarios.json')['cases']:
            for r in c['requirements']:self.assertIn(c['id'],m[r]['service_case_ids'])
    def test_named_seller_cohorts_are_not_collapsed(self):
        text=(ROOT/'agent/work_packets.json').read_text();self.assertIn('F7/FS2',text);self.assertIn('Q5+Q10',text)

class Protocol(unittest.TestCase):
    def test_json_pointer_arrays_and_escapes(self):self.assertEqual(pointer({'a/b':[{'x~y':9}]},'/a~1b/0/x~0y'),9)
    def test_absent_is_not_null(self):self.assertTrue(assertion({},dict(path='/x',op='absent')));self.assertFalse(assertion({'x':None},dict(path='/x',op='absent')))
    def test_bool_is_not_money(self):self.assertFalse(same(True,1));self.assertFalse(same(False,0))
    def test_one_of_requires_exact_values(self):self.assertTrue(assertion({'status':403},dict(path='/status',op='one_of',value=[403,404])));self.assertFalse(assertion({'status':400},dict(path='/status',op='one_of',value=[403,404])))
    def test_missing_required_field_fails(self):self.assertFalse(assertion({},dict(path='/x',op='eq',value=None)))
    def test_unknown_operator_fails(self):
        with self.assertRaises(CheckError):assertion({},dict(path='/x',op='execute_python',value=1))
    def run_driver(self,code,expected):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d);(p/'driver.py').write_text(code)
            with Driver([sys.executable,'driver.py'],p,p/'stderr',0.25 if expected=='TIMEOUT' else 3) as driver:
                with self.assertRaisesRegex(CheckError,expected):driver.call('inspect',{})
    def test_wrong_sequence_rejected(self):self.run_driver('import sys,json\nfor l in sys.stdin: print(json.dumps({"seq":99,"status":"OK","result":{}}),flush=True)\n','SEQUENCE')
    def test_non_json_driver_rejected(self):self.run_driver('import sys\nfor l in sys.stdin: print("bogus",flush=True)\n','INVALID_JSON')
    def test_false_status_rejected(self):self.run_driver('import sys,json\nfor l in sys.stdin: print(json.dumps({"seq":json.loads(l)["seq"],"status":"PASS","result":{}}),flush=True)\n','INVALID_STATUS')
    def test_timeout_is_not_skip_or_pass(self):self.run_driver('import time\ntime.sleep(10)\n','TIMEOUT')
    def test_oversized_driver_line_rejected(self):self.run_driver('import sys\nfor l in sys.stdin: print("x"*1048580,flush=True)\n','LINE_LIMIT')
    def test_missing_implementation_blocks(self):
        class D:
            def call(self,*_):return {'status':'NOT_IMPLEMENTED'}
        c=selected(load(ROOT/'agent/alpha_scenarios.json'),ids=['FA-AUTH-01']);r=evaluate(c,D(),{});self.assertEqual(r[0]['status'],'BLOCKED')
    def test_unsafe_reset_cannot_run_actions(self):
        class D:
            def call(self,*_):return {'status':'OK','result':{'isolated_test_environment':False,'external_payments_enabled':True}}
        c=selected(load(ROOT/'agent/alpha_scenarios.json'),ids=['FA-AUTH-01']);r=evaluate(c,D(),{});self.assertEqual(r[0]['status'],'FAIL');self.assertEqual(r[0]['steps'],[])
    def test_expected_values_never_passed_to_driver(self):
        seen=[]
        class D:
            def call(self,action,params):
                seen.append((action,params));return {'status':'OK','result':{'isolated_test_environment':True,'external_payments_enabled':False}} if action=='reset' else {'status':'OK','result':{'status':401}}
        c=selected(load(ROOT/'agent/alpha_scenarios.json'),ids=['FA-AUTH-01']);r=evaluate(c,D(),{});self.assertEqual(r[0]['status'],'PASS');self.assertTrue(all('assertions' not in p and 'case_id' not in p for _,p in seen))

if __name__=='__main__':unittest.main()

`````
