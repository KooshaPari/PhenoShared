# Cross-System Replay Harness Design

**Date:** 2026-05-05
**Status:** DRAFT
**Owner:** QA Automation + Platform Reliability
**Gate:** Gate 8 (Validation Checklist)
**Parent:** `docs/traceability/CROSS_PROJECT_TRACEABILITY.md`

---

## Purpose

This document defines the design for the cross-system replay harness that enables end-to-end restoration and verification of CIV simulation + Venture platform state from event logs. It operationalizes the replay contracts specified in INT-001 through INT-005 of `docs/reference/INTERFACE_CONTRACTS.md`.

---

## Architecture Overview

```
┌──────────────────────────────────────────────────────────────┐
│                    Replay Harness (CI-Aware)                  │
│                                                              │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐  │
│  │ Event Log   │  │ Replay       │  │ Verification     │  │
│  │ Source      │→ │ Controller   │→ │ Engine           │  │
│  │ (NATS JetStream│ │ (Python/CLI) │  │ (Hash compare)  │  │
│  │  or S3)     │  │              │  │                  │  │
│  └─────────────┘  └──────────────┘  └──────────────────┘  │
│         │                │                    │             │
│         ▼                ▼                    ▼             │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐  │
│  │ CIV Event   │  │ Venture      │  │ Compliance       │  │
│  │ Replayer    │  │ Replayer     │  │ Reporter         │  │
│  └─────────────┘  └──────────────┘  └──────────────────┘  │
└──────────────────────────────────────────────────────────────┘
         │                │                    │
         ▼                ▼                    ▼
  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐
  │ CIV System  │  │ Venture      │  │ CI Gate          │
  │ (reference) │  │ Platform     │  │ (pass/fail)     │
  └─────────────┘  └──────────────┘  └──────────────────┘
```

---

## Replay Contract Summary

| Integration | CIV Input | Venture Input | Expected Output | Verification |
|---|---|---|---|---|
| INT-001 | `(run_id, tick_id, policy_bundle_id, rng_seed)` | `(workflow_id, task_id, policy_bundle_id)` | Identical ledger balances (within 1 Joule) | Hash comparison of final balances |
| INT-002 | `(run_id, tick_id, policy_bundle_id, rng_seed)` | `(workflow_id, task_id, policy_bundle_id)` | Identical state hashes | SHA256(state) match |
| INT-003 | `(run_id, institution_id, policy_bundle_id)` | `(workflow_id, case_id, policy_bundle_id)` | Identical evidence chains | Event sequence + causal chain match |
| INT-004 | `(run_id, tick_id, policy_bundle_id, energy_source_type)` | `(workflow_id, task_id, policy_bundle_id)` | Identical EAU costs (within 0.1%) | Energy conservation equation check |
| INT-005 | `(run_id, tick_id, policy_bundle_id, constraint_set)` | `(ir_id, toolchain_version, policy_bundle_id)` | Identical artifact outputs (or semantic equivalent) | Content hash match |

---

## Harness Components

### 1. Replay Controller (`replay_controller.py`)

Orchestrates the full replay sequence.

```python
class ReplayController:
    def __init__(self, event_log_uri: str, policy_bundle_id: str):
        self.event_log_uri = event_log_uri
        self.policy_bundle_id = policy_bundle_id

    def replay_full_run(self, run_id: str) -> ReplayResult:
        """
        1. Load event log for run_id
        2. Partition events by source system (CIV vs Venture)
        3. For each tick/task pair:
           a. Replay CIV tick in isolation
           b. Replay Venture task in isolation
           c. Compare outputs
        4. Aggregate results and emit report
        """
        pass

    def replay_tick(self, run_id: str, tick_id: int) -> TickReplayResult:
        """
        Replay a single CIV tick with deterministic inputs.
        Returns: (state_hash, events_emitted, conservation_hash)
        """
        pass

    def replay_task(self, workflow_id: str, task_id: str) -> TaskReplayResult:
        """
        Replay a single Venture task with deterministic inputs.
        Returns: (task_status, state_hash, tool_calls_executed, eau_cost)
        """
        pass
```

**Idempotency Keys:**

| System | Key Formula |
|---|---|
| CIV | `hash(run_id + tick_id + policy_bundle_id + rng_seed)` |
| Venture | `hash(task_id + workflow_id + policy_bundle_id)` |
| Cross-system | `hash(civ_tick_id + venture_task_id + policy_bundle_id)` |

### 2. Verification Engine (`verification_engine.py`)

Compares replay outputs against baseline.

```python
class VerificationEngine:
    def verify_determinism(self, results: list[ReplayRun]) -> DeterminismReport:
        """
        For each ReplayRun (executed N times with same inputs):
        - Verify all outputs are byte-identical (CIV) or within tolerance (Venture)
        - Flag any divergence as a determinism bug
        """
        pass

    def verify_cross_system_parity(self, civ_result, venture_result) -> ParityReport:
        """
        Compare CIV tick output against Venture task output.
        INT-001: ledger balances match (within 1 Joule)
        INT-002: state hashes match
        INT-004: EAU costs match (within 0.1%)
        INT-005: artifact content hashes match
        """
        pass

    def verify_conservation(self, run_id: str) -> ConservationReport:
        """
        Verify conservation law holds after replay:
        - INT-001: sum(ledger_entries) == 0
        - INT-004: energy equation holds
        """
        pass
```

### 3. Event Log Source

Supports two backends:

```python
class EventLogSource(ABC):
    @abstractmethod
    def get_civ_events(self, run_id: str, from_tick: int = 0) -> list[CivEvent]:
        pass

    @abstractmethod
    def get_venture_events(self, workflow_id: str, from_task: int = 0) -> list[VentureEvent]:
        pass

class NatsJetStreamSource(EventLogSource):
    """Reads from NATS JetStream consumer groups."""
    pass

class S3EventLogSource(EventLogSource):
    """Reads from S3 archive of event snapshots."""
    pass
```

---

## Test Cases

### Happy-Path Tests

| Test ID | Description | Expected Outcome |
|---|---|---|
| `replay_int001_single_tick` | Replay 1 CIV tick → Venture task; verify ledger balance match | PASS: drift ≤ 1 Joule |
| `replay_int001_full_run` | Replay full run (100 ticks); verify all balances | PASS: all within tolerance |
| `replay_int002_state_hash` | Replay tick 50 times; verify identical state hash | PASS: all 50 runs identical |
| `replay_int004_energy` | Replay tick with energy event; verify conservation equation | PASS: equation holds |
| `replay_int005_artifact` | Replay artifact build 3 times; verify byte-identical | PASS: hash match |

### Failure-Path Tests

| Test ID | Description | Expected Outcome |
|---|---|---|
| `replay_int001_drift` | Inject 1 Joule imbalance; verify drift detected | FAIL → compliance case opened |
| `replay_int001_out_of_order` | Feed events out of order; verify rejection | FAIL → error logged |
| `replay_int002_hash_mismatch` | Modify state mid-replay; verify mismatch caught | FAIL → compliance case opened |
| `replay_int004_conservation_violation` | Set conservation_check_passed=false; verify halt | FAIL → tick rejected |
| `replay_int005_non_deterministic` | Replay artifact with non-deterministic provider | WARN → tagged as `semantic_equivalent` |

### Idempotency Tests

| Test ID | Description | Expected Outcome |
|---|---|---|
| `replay_int001_duplicate_event` | Relay same event twice; verify same ledger entry returned | PASS: idempotent |
| `replay_int001_replay_from_mid` | Replay from tick 50 of run; verify correct state | PASS: state matches |

---

## CI Integration

### GitHub Actions Workflow

```yaml
name: Cross-System Replay Harness

on:
  push:
    branches: [main]
  schedule:
    # Run replay suite nightly
    - cron: '0 2 * * *'
  workflow_dispatch:
    inputs:
      run_id:
        description: 'Specific run_id to replay'
        required: false

jobs:
  replay-harness:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Set up Python
        uses: actions/setup-python@v5
        with:
          python-version: '3.12'

      - name: Install harness
        run: pip install -e harness/

      - name: Run replay suite
        run: |
          replay-harness run \
            --event-log ${{ vars.EVENT_LOG_URI }} \
            --policy-bundle ${{ vars.DEFAULT_POLICY_BUNDLE }} \
            --runs ${{ github.event.inputs.run_id || 'recent-10' }} \
            --output report.json

      - name: Check exit code
        run: |
          if [ $? -ne 0 ]; then
            echo "REPLAY FAILURES DETECTED"
            cat report.json | jq '.failures'
            # This will fail the build per release blocker rule
            exit 1
          fi

      - name: Upload report
        uses: actions/upload-artifact@v4
        with:
          name: replay-report-${{ github.run_id }}
          path: report.json

      - name: Post to ops channel on failure
        if: failure()
        uses: slackapi/slack-github-action@v1
        with:
          channel-id: '...'
          slack-message: "Replay harness failed: ${{ github.run_url }}"
```

### Release Blocker Rule

> **Non-zero replay failure rate in required suite blocks release.**

The `replay-harness run` command exits 0 only if:
- All happy-path tests pass
- All failure-path tests produce expected failures (correct detection)
- All idempotency tests pass
- No determinism violations detected

---

## Metrics and Reporting

The harness emits a `ReplayReport` JSON:

```json
{
  "run_id": "uuid",
  "executed_at": "ISO8601",
  "total_tests": 12,
  "passed": 12,
  "failed": 0,
  "warnings": 1,
  "determinism_violations": 0,
  "conservation_violations": 0,
  "parity_failures": 0,
  "details": [
    {
      "test_id": "replay_int001_full_run",
      "integration": "INT-001",
      "result": "PASS",
      "max_drift_joules": 0.3,
      "duration_ms": 1240
    }
  ],
  "ci_run": true,
  "release_blocker": false
}
```

---

## Open Items

- [ ] Harness Python package not yet implemented
- [ ] NATS JetStream consumer groups not configured
- [ ] S3 event log archive not provisioned
- [ ] Slack notification action not configured
- [ ] Nightly cron schedule not enabled

---

**Document Control**

| Version | Date | Author | Change |
|---------|------|--------|--------|
| 1.0 | 2026-05-05 | Integration Gate Validation | Initial design from Gate 8 completion |
