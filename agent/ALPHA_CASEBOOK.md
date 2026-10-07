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
