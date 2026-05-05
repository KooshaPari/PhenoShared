# Cross-Project Integration Test Suite Design

**Date:** 2026-05-05
**Status:** DRAFT
**Owner:** QA Platform + Integration Engineers
**Gate:** Gate 10 (Validation Checklist)
**Parent:** `docs/traceability/CROSS_PROJECT_TRACEABILITY.md`
**Spec basis:** `INFRASTRUCTURE_AND_TEST_SPECS.md` §Test Organization

---

## Purpose

This document defines the cross-project integration test suite for validating CIV ↔ Venture platform integration points INT-001 through INT-005. It extends the Venture platform's existing test structure (`tests/`) with dedicated cross-system integration tests and provides the implementation blueprint for the QA Platform + Integration Engineers team.

**Note on existing tests:** The Venture platform already has a test structure:
- `tests/unit/` — Unit tests for schema models, eventbus, ledger
- `tests/integration/` — Integration tests for API workflows
- `tests/e2e/` — End-to-end tests
- `tests/helpers/` — Shared test fixtures
- `tests/conftest.py` — Pytest configuration with `VENTURE_CI_MODE`

This document covers the **cross-project** layer that integrates with the external CIV system.

---

## Test Suite Architecture

```
tests/
├── unit/                          # Venture unit tests (existing)
├── integration/                   # Venture integration tests (existing)
│   └── cross_project/             # NEW: Cross-system integration tests
│       ├── conftest_cross_project.py
│       ├── test_int001_ledger_alignment.py
│       ├── test_int002_fsm_state_sync.py
│       ├── test_int003_institution_compliance.py
│       ├── test_int004_energy_quota.py
│       ├── test_int005_determinism.py
│       └── test_reconciliation.py
├── e2e/                           # E2E tests (existing)
└── helpers/
    ├── mock_civ_client.py         # NEW: Mock CIV system client
    └── replay_fixtures.py         # NEW: Replay harness fixtures
```

---

## Test Fixtures (`conftest_cross_project.py`)

```python
"""Cross-project integration test fixtures."""

import pytest
from venture.api.main import app
from fastapi.testclient import TestClient
from venture.eventbus.schema import EventEnvelopeV1
from venture.ledger.db import LedgerDB
from venture.compliance.db import ComplianceDB


@pytest.fixture
def civ_client():
    """
    Client for interacting with CIV simulation system.
    In CI, this is a mock. In staging/prod, points to actual CIV API.
    """
    import os
    if os.getenv("CI") == "true":
        from tests.helpers.mock_civ_client import MockCivClient
        return MockCivClient()
    else:
        import httpx
        return httpx.Client(base_url=os.getenv("CIV_API_URL", "http://localhost:8001"))


@pytest.fixture
def ledger_db():
    """Fresh in-memory ledger DB for each test."""
    db = LedgerDB(db_url="sqlite:///:memory:")
    db.init()
    yield db
    db.close()


@pytest.fixture
def compliance_db():
    """Fresh in-memory compliance DB for each test."""
    db = ComplianceDB(db_url="sqlite:///:memory:")
    db.init()
    yield db
    db.close()


@pytest.fixture
def venture_client(ledger_db, compliance_db):
    """Venture platform API client with fresh DBs."""
    # Override app dependencies to use test DBs
    app.dependency_overrides[get_ledger_db] = lambda: ledger_db
    app.dependency_overrides[get_compliance_db] = lambda: compliance_db
    client = TestClient(app)
    yield client
    app.dependency_overrides.clear()


@pytest.fixture
def run_id():
    """Deterministic run ID for testing."""
    return "test-run-2026-05-05"


@pytest.fixture
def deterministic_policy_bundle():
    """Policy bundle locked to a specific version for determinism."""
    return "policy-bundle-v1.0.0"
```

---

## INT-001: Ledger Alignment Tests

### Happy-Path

```python
# tests/integration/cross_project/test_int001_ledger_alignment.py

import pytest


class TestLedgerAlignment:
    """INT-001: CIV Economy Ledger ↔ Venture Treasury Ledger alignment."""

    def test_transfer_booked_creates_ledger_entry(
        self, civ_client, venture_client, run_id, deterministic_policy_bundle
    ):
        """
        Happy path: CIV emits economy.transfer_booked.v1 event.
        Expected: Venture creates ledger.entry_created.v1 with correct double-entry.
        """
        # Simulate CIV tick producing a transfer
        civ_event = civ_client.emit_transfer(
            run_id=run_id,
            tick_id=1,
            sender_account="acc_a",
            receiver_account="acc_b",
            amount_joules=100.0,
            policy_bundle_id=deterministic_policy_bundle,
        )

        # Process event through Venture eventbus
        venture_client.post("/events/ingest", json=civ_event)

        # Verify ledger entry created
        resp = venture_client.get(f"/ledger/account/acc_a/history")
        assert resp.status_code == 200
        entries = resp.json()["entries"]
        assert len(entries) == 1
        assert entries[0]["amount_joules"] == -100.0
        assert entries[0]["event_id"] == civ_event["event_id"]

    def test_double_entry_conservation(
        self, civ_client, venture_client, run_id, deterministic_policy_bundle
    ):
        """
        Conservation law: sum of all ledger entries = 0 for any single transfer.
        """
        civ_client.emit_transfer(
            run_id=run_id, tick_id=1,
            sender_account="acc_a", receiver_account="acc_b",
            amount_joules=50.0, policy_bundle_id=deterministic_policy_bundle,
        )
        venture_client.post("/events/ingest", json=civ_event)

        resp = venture_client.get("/ledger/sum")
        assert abs(resp.json()["total_balance"]) < 1e-9  # Float precision

    def test_idempotency_duplicate_transfer(
        self, civ_client, venture_client, run_id, deterministic_policy_bundle
    ):
        """
        Re-sending the same event_id should be idempotent.
        """
        civ_event = civ_client.emit_transfer(...)
        venture_client.post("/events/ingest", json=civ_event)
        resp1 = venture_client.get("/ledger/account/acc_a/history")

        # Replay with same event_id
        venture_client.post("/events/ingest", json=civ_event)
        resp2 = venture_client.get("/ledger/account/acc_a/history")

        assert resp1.json() == resp2.json()  # Same state
```

### Failure-Path

```python
    def test_conservation_violation_opens_compliance_case(
        self, civ_client, venture_client, ledger_db, compliance_db,
        run_id, deterministic_policy_bundle
    ):
        """
        If ledger sum ≠ 0 after processing, open a compliance case.
        """
        # Inject an unbalanced entry (simulating corruption)
        ledger_db.inject_unbalanced_entry(amount_joules=1.0)

        resp = venture_client.get("/compliance/cases/latest")
        assert resp.status_code == 200
        case = resp.json()
        assert case["status"] == "open"
        assert case["severity"] in ("CLASS_1", "CLASS_2")

    def test_missing_required_field_rejected(
        self, venture_client
    ):
        """
        Event missing required field (event_id, tick_id) is rejected.
        """
        bad_event = {
            "event_type": "civ.economy.transfer_booked.v1",
            # missing: event_id, run_id, tick_id
            "payload": {...},
        }
        resp = venture_client.post("/events/ingest", json=bad_event)
        assert resp.status_code == 422  # Validation error
```

---

## INT-002: FSM State Sync Tests

```python
# tests/integration/cross_project/test_int002_fsm_state_sync.py

class TestFSMStateSync:
    """INT-002: CIV Tick Loop ↔ Venture Task Runtime state alignment."""

    def test_tick_to_task_mapping(
        self, civ_client, venture_client, run_id, deterministic_policy_bundle
    ):
        """
        CIV tick_started.v1 → Venture task.started.v1
        task_id must equal tick_id for audit traceability.
        """
        civ_event = civ_client.emit_tick_started(run_id=run_id, tick_id=42)
        venture_client.post("/events/ingest", json=civ_event)

        resp = venture_client.get("/tasks/by-tick/42")
        assert resp.status_code == 200
        task = resp.json()
        assert task["task_id"] == 42
        assert task["status"] == "pending"

    def test_tick_completed_updates_task(
        self, civ_client, venture_client, run_id, deterministic_policy_bundle
    ):
        """
        CIV tick.completed.v1 → Venture task.completed.v1
        State machine advances correctly.
        """
        # Start tick
        civ_client.emit_tick_started(run_id=run_id, tick_id=42)
        # Complete tick
        civ_event = civ_client.emit_tick_completed(run_id=run_id, tick_id=42)
        venture_client.post("/events/ingest", json=civ_event)

        resp = venture_client.get("/tasks/by-tick/42")
        assert resp.json()["status"] == "completed"

    def test_out_of_order_tick_rejected(
        self, civ_client, venture_client, run_id, deterministic_policy_bundle
    ):
        """
        tick.completed before tick.started is rejected.
        """
        resp = civ_client.emit_tick_completed(run_id=run_id, tick_id=1)
        venture_client.post("/events/ingest", json=resp)
        assert resp.status_code == 400  # State machine violation
```

---

## INT-003: Institution Compliance Tests

```python
# tests/integration/cross_project/test_int003_institution_compliance.py

class TestInstitutionCompliance:
    """INT-003: CIV Institutions ↔ Venture Compliance Engine."""

    def test_institution_created_opens_compliance_case(
        self, civ_client, venture_client, compliance_db,
        run_id, deterministic_policy_bundle
    ):
        """
        CIV institution.created.v1 → Venture compliance.case_opened.v1
        """
        civ_event = civ_client.emit_institution_event(
            run_id=run_id, tick_id=1,
            event_type="created", institution_id="inst_gov_001",
            policy_bundle_id=deterministic_policy_bundle,
        )
        venture_client.post("/events/ingest", json=civ_event)

        cases = compliance_db.get_open_cases()
        assert any(c["reference_id"] == "inst_gov_001" for c in cases)

    def test_compliance_case_lifecycle(
        self, civ_client, venture_client, compliance_db,
        run_id, deterministic_policy_bundle
    ):
        """
        Test full compliance case lifecycle: open → investigating → remediated.
        """
        # Open case
        civ_client.emit_institution_event(...)
        assert len(compliance_db.get_open_cases()) == 1

        # Investigate
        venture_client.post("/compliance/cases/1/investigate")
        assert compliance_db.get_case(1)["status"] == "investigating"

        # Remediate
        venture_client.post("/compliance/cases/1/remediate")
        assert compliance_db.get_case(1)["status"] == "remediated"
```

---

## INT-004: Energy Quota Tests

```python
# tests/integration/cross_project/test_int004_energy_quota.py

class TestEnergyQuota:
    """INT-004: CIV Energy System ↔ Venture Budget/Quota conservation."""

    def test_energy_conservation_equation_holds(
        self, civ_client, venture_client, run_id, deterministic_policy_bundle
    ):
        """
        Verify: Supply + Reserves_in - Losses - Consumption - Reserves_out = ΔStock
        """
        civ_event = civ_client.emit_energy_balance(
            run_id=run_id, tick_id=1,
            supply_joules=1000.0,
            reserves_in=100.0,
            losses=50.0,
            consumption=600.0,
            reserves_out=200.0,
            delta_stock=250.0,
            policy_bundle_id=deterministic_policy_bundle,
        )

        conservation_error = (
            civ_event["payload"]["supply_joules"]
            + civ_event["payload"]["reserves_in"]
            - civ_event["payload"]["losses"]
            - civ_event["payload"]["consumption"]
            - civ_event["payload"]["reserves_out"]
            - civ_event["payload"]["delta_stock"]
        )
        assert abs(conservation_error) < 1e-6  # Conservation must hold

    def test_eau_within_0p1_percent(
        self, civ_client, venture_client, run_id, deterministic_policy_bundle
    ):
        """
        EAU (energy accounting unit) must match between CIV and Venture within 0.1%.
        """
        civ_event = civ_client.emit_energy_balance(...)
        venture_client.post("/events/ingest", json=civ_event)

        resp = venture_client.get(f"/quota/consumption?workflow_id={run_id}")
        venture_eau = resp.json()["total_eau"]

        civ_eau = civ_event["payload"]["consumption"] * 0.001
        drift_pct = abs(civ_eau - venture_eau) / max(civ_eau, 1e-9)
        assert drift_pct <= 0.001  # 0.1%

    def test_conservation_violation_opens_compliance_case(
        self, civ_client, venture_client, compliance_db,
        run_id, deterministic_policy_bundle
    ):
        """
        If energy conservation check fails, auto-open compliance case.
        """
        bad_event = civ_client.emit_energy_balance(
            run_id=run_id, tick_id=1,
            # Intentionally violate conservation
            supply_joules=100.0,
            reserves_in=0.0,
            losses=0.0,
            consumption=0.0,
            reserves_out=0.0,
            delta_stock=200.0,  # 100 - 200 = -100 ≠ 0
            policy_bundle_id=deterministic_policy_bundle,
            conservation_check_passed=False,
        )
        venture_client.post("/events/ingest", json=bad_event)

        cases = compliance_db.get_open_cases()
        assert len(cases) >= 1
        assert cases[0]["severity"] == "CLASS_1"
```

---

## INT-005: Determinism Tests

```python
# tests/integration/cross_project/test_int005_determinism.py

class TestDeterminism:
    """INT-005: Artifact Determinism — replay must be byte-identical."""

    @pytest.mark.parametrize("num_runs", [3])
    def test_artifact_build_deterministic(
        self, civ_client, venture_client, run_id, deterministic_policy_bundle, num_runs
    ):
        """
        Running the same tick (same inputs) N times produces identical artifact.
        """
        hashes = []
        for _ in range(num_runs):
            civ_event = civ_client.emit_tick_completed(
                run_id=run_id,
                tick_id=1,
                policy_bundle_id=deterministic_policy_bundle,
                artifact_ir={"type": "SlideSpec", "slides": [...]},
            )
            venture_client.post("/events/ingest", json=civ_event)

            resp = venture_client.get("/artifacts/latest")
            hashes.append(resp.json()["content_hash"])

        # All hashes must be identical
        assert len(set(hashes)) == 1, f"Non-deterministic: {hashes}"

    def test_different_seeds_produce_different_outputs(
        self, civ_client, venture_client, deterministic_policy_bundle
    ):
        """
        Different rng_seeds must produce different artifact hashes.
        """
        hash_a = self._build_artifact(seed="seed-a")
        hash_b = self._build_artifact(seed="seed-b")
        assert hash_a != hash_b

    def test_semantic_equivalence_for_approved_divergence(
        self, civ_client, venture_client, run_id, deterministic_policy_bundle
    ):
        """
        Some non-deterministic providers are allowed (semantic_equivalent).
        Document which providers are exempt from byte-identical requirement.
        """
        # LLM-based providers may produce semantic_equivalent outputs
        # Verify that comparison engine correctly classifies as non-deterministic
        resp = venture_client.get("/artifacts/determinisism-check/latest")
        assert resp.json()["equivalence_class"] in ("byte_identical", "semantic_equivalent")
```

---

## Reconciliation Tests

```python
# tests/integration/cross_project/test_reconciliation.py

class TestReconciliation:
    """Gate 7: Reconciliation procedure validation."""

    def test_daily_reconciliation_finds_no_drift(
        self, civ_client, venture_client, run_id, deterministic_policy_bundle
    ):
        """
        Run reconciliation check. With fresh state, no drift should be found.
        """
        # Setup: emit events that produce matched ledger entries
        civ_client.emit_transfer(...)

        # Run reconciliation
        resp = venture_client.post("/ops/reconcile", json={"run_id": run_id})
        assert resp.status_code == 200
        report = resp.json()

        assert report["drift_joules"] <= 1.0
        assert report["status"] in ("PASS", "WARN")

    def test_drift_above_threshold_opens_compliance_case(
        self, venture_client, ledger_db, run_id
    ):
        """
        If drift > 1 Joule, reconciliation must open a compliance case.
        """
        # Inject artificial drift
        ledger_db.inject_drift(drift_joules=5.0, account_id="acc_test")

        resp = venture_client.post("/ops/reconcile", json={"run_id": run_id})
        report = resp.json()
        assert report["drift_joules"] > 1.0

        cases = venture_client.get("/compliance/cases/open")
        assert len(cases.json()) >= 1
```

---

## Coverage Requirements

Per `INFRASTRUCTURE_AND_TEST_SPECS.md` §Test Organization:

| Service | Coverage Target | Integration Coverage |
|---|---|---|
| policy-engine | 100% | Cross-project: INT-001, INT-002, INT-003, INT-004, INT-005 |
| treasury-api | 100% | INT-001 (ledger), INT-004 (quota) |
| compliance-engine | 90% | INT-001, INT-003, INT-004, INT-005 |
| artifact-compiler | 85% | INT-005 |
| agent-runtime | 85% | INT-002 |

---

## CI Configuration

```yaml
# .github/workflows/cross-project-integration.yml

name: Cross-Project Integration Tests

on:
  push:
    branches: [main]
  schedule:
    - cron: '0 4 * * *'  # Nightly at 04:00 UTC
  workflow_dispatch:

jobs:
  integration-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Set up Python
        uses: actions/setup-python@v5
        with:
          python-version: '3.12'

      - name: Install dependencies
        run: pip install -e ".[test]"

      - name: Start infrastructure
        run: docker compose -f process-compose.yaml up -d postgres nats redis

      - name: Run cross-project integration tests
        run: pytest tests/integration/cross_project/ -v --tb=short
        env:
          CI: 'true'
          CIV_API_URL: 'http://localhost:8001'  # Mock in CI

      - name: Run full unit + integration suite
        run: pytest tests/ -v --tb=short

      - name: Check coverage
        run: |
          coverage report --fail-under=85
          # Full report required for release gate

      - name: Upload test report
        uses: actions/upload-artifact@v4
        with:
          name: test-report-${{ github.run_id }}
          path: |
            test-report.json
            coverage.xml
```

---

## Release Gate Criteria

Per Gate 10 checklist:

| Criterion | Threshold | Current Status |
|---|---|---|
| Happy-path coverage | All 5 integration points | DRAFT — tests not yet implemented |
| Failure-path coverage | retry, delay, reconciliation, rollback | DRAFT |
| Latency SLA | < 100ms per event (INT-001) | Not yet measured |
| Drift bounds | 1 Joule (INT-001), 0.1% (INT-004) | Enforced in tests |
| Coverage target | 85% overall | Enforced via coverage report |
| Last 24h run | Required before release | Not yet configured |

---

## Open Items

- [ ] Cross-project test files not yet implemented (`tests/integration/cross_project/`)
- [ ] Mock CIV client (`tests/helpers/mock_civ_client.py`) not yet implemented
- [ ] Nightly cron workflow not yet created (`.github/workflows/cross-project-integration.yml`)
- [ ] Coverage enforcement not yet configured in CI
- [ ] Test report JSON format not yet defined
- [ ] Last-24h run check not yet automated

---

**Document Control**

| Version | Date | Author | Change |
|---------|------|--------|--------|
| 1.0 | 2026-05-05 | Integration Gate Validation | Initial design from Gate 10 completion |
