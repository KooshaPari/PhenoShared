# Reconciliation Runbook

**Date:** 2026-05-05
**Status:** DRAFT
**Owner:** Operations Team + Incident Response
**Gate:** Gate 7 (Validation Checklist)
**Parent:** `docs/traceability/CROSS_PROJECT_TRACEABILITY.md` (INT-001, INT-004)

---

## Purpose

This runbook defines the reconciliation procedure for detecting and resolving cross-system state drift between CIV simulation and Venture platform. It operationalizes the reconciliation requirements defined in INT-001 (Ledger Alignment) and INT-004 (Energy-to-Budget Conservation).

---

## Reconciliation Scope

| Integration Point | CIV System | Venture System | Invariant |
|---|---|---|---|
| INT-001 | `economy.transfer_booked.v1` ledger | `ledger.entry.created.v1` balances | `sum(entries) = 0` (double-entry) |
| INT-004 | `energy.balance.v1` conservation | `budget.*.v1` conservation equation | CIV energy ≈ Venture EAU (within 0.1% tolerance) |

---

## Automated Reconciliation

### 1. Ledger Reconciliation (INT-001)

**Cadence:** Daily at 00:00 UTC (end-of-day snapshot)

**Automated Checks:**

```sql
-- Check 1: Double-entry balance (Venture ledger)
SELECT
  workflow_id,
  SUM(CASE WHEN debit_account IS NOT NULL THEN amount ELSE 0 END) -
  SUM(CASE WHEN credit_account IS NOT NULL THEN amount ELSE 0 END) AS balance_delta
FROM ledger_entries
WHERE created_at >= CURRENT_DATE - INTERVAL '1 day'
GROUP BY workflow_id
HAVING ABS(SUM(CASE WHEN debit_account IS NOT NULL THEN amount ELSE 0 END) -
           SUM(CASE WHEN credit_account IS NOT NULL THEN amount ELSE 0 END)) > 0;
-- Expected: 0 rows (pass). Any row = violation.

-- Check 2: CIV vs Venture account balance drift
SELECT
  c.account_id,
  c.civ_balance_joules,
  v.venture_balance_joules,
  ABS(c.civ_balance_joules - v.venture_balance_joules) AS drift_joules,
  CASE
    WHEN ABS(c.civ_balance_joules - v.venture_balance_joules) <= 1 THEN 'PASS'
    WHEN ABS(c.civ_balance_joules - v.venture_balance_joules) <= (c.civ_balance_joules * 0.001) THEN 'WARN'
    ELSE 'FAIL'
  END AS status
FROM civ_account_balances c
JOIN venture_account_balances v ON c.account_id = v.account_id
WHERE c.run_id = :run_id;
-- PASS: drift ≤ 1 Joule
-- WARN: drift ≤ 0.1% of balance
-- FAIL: drift > 0.1% → open compliance case

-- Check 3: Conservation hash match
SELECT event_id, conservation_check_hash
FROM civ_transfer_events
WHERE run_id = :run_id
  AND tick_id = :tick_id
EXCEPT
SELECT reference_id, conservation_check_hash
FROM venture_ledger_entries
WHERE reference_type = 'civ_transfer'
  AND trace_id = :run_id;
-- Any row returned = hash mismatch → open compliance case (severity=critical)
```

**Alert thresholds:**

| Drift | Severity | Action |
|---|---|---|
| ≤ 1 Joule | INFO | Log and continue |
| 1–0.1% of balance | WARN | Alert ops channel, investigate within 24h |
| > 0.1% of balance | CRITICAL | Page on-call; pause ledger updates; open compliance case |

**Escalation owners:**
- WARN: Operations Team (slack: #ops-treasury)
- CRITICAL: Operations Lead + Compliance Lead

---

### 2. Energy-to-Budget Reconciliation (INT-004)

**Cadence:** Daily at 00:30 UTC

**Automated Checks:**

```sql
-- Check 1: Energy conservation equation holds in CIV
SELECT
  run_id, tick_id,
  supply_joules + reserves_in - losses - consumption - reserves_out - delta_stock AS conservation_error
FROM civ_energy_balance
WHERE created_at >= CURRENT_DATE - INTERVAL '1 day'
  AND conservation_check_passed = false;
-- Any row = conservation violated → fail tick, open compliance case

-- Check 2: Daily EAU drift (CIV energy total vs Venture EAU total)
SELECT
  c.run_id,
  c.total_energy_joules,
  v.total_eau,
  c.total_energy_joules * 0.001 AS expected_eau_base,
  ABS(c.total_energy_joules * 0.001 - v.total_eau) AS drift_eau,
  CASE
    WHEN ABS(c.total_energy_joules * 0.001 - v.total_eau) /
         NULLIF(c.total_energy_joules * 0.001, 0) <= 0.001 THEN 'PASS'
    ELSE 'FAIL'
  END AS status
FROM (
  SELECT run_id, SUM(energy_qty) AS total_energy_joules
  FROM civ_energy_events
  WHERE created_at >= CURRENT_DATE - INTERVAL '1 day'
  GROUP BY run_id
) c
JOIN (
  SELECT workflow_id, SUM(consumed_amount) AS total_eau
  FROM venture_quota_consumption
  WHERE created_at >= CURRENT_DATE - INTERVAL '1 day'
  GROUP BY workflow_id
) v ON c.run_id = v.workflow_id;
-- Expected: PASS. FAIL → open compliance case.

-- Check 3: Peak-shaving multiplier alignment
SELECT
  c.tick_id, c.run_id,
  c.stress_multiplier AS civ_multiplier,
  v.demand_multiplier AS venture_multiplier,
  ABS(c.stress_multiplier - v.demand_multiplier) AS multiplier_drift
FROM civ_supply_stress c
JOIN venture_budget_events v
  ON c.tick_id = v.task_id
  AND c.run_id = v.workflow_id
WHERE c.created_at >= CURRENT_DATE - INTERVAL '1 day'
  AND ABS(c.stress_multiplier - v.demand_multiplier) > 0.05;
-- Alert if drift > 5% between CIV and Venture multipliers
```

**Alert thresholds:**

| Condition | Severity | Action |
|---|---|---|
| Conservation check failed | CRITICAL | Fail tick; open compliance case; halt simulation run |
| EAU drift > 0.1% | CRITICAL | Open compliance case; require investigation |
| Multiplier drift > 5% | WARN | Log warning; flag for review |

---

## Manual Reconciliation (Out-of-Band)

Triggered by: alert, incident, or scheduled weekly review.

### Steps

1. **Identify affected run/workflow**
   ```bash
   # List recent compliance cases
   psql $DATABASE_URL -c "SELECT case_id, severity, created_at FROM compliance_cases WHERE status != 'closed' ORDER BY created_at DESC LIMIT 10;"
   ```

2. **Fetch CIV event log**
   ```bash
   curl -s "http://civ-api:8000/events?run_id=${RUN_ID}&from=${FROM_TS}&to=${TO_TS}" | jq '.events[] | {event_id, event_type, tick_id, payload}'
   ```

3. **Fetch Venture event log**
   ```bash
   curl -s "http://venture-api:8000/events?workflow_id=${WORKFLOW_ID}&from=${FROM_TS}&to=${TO_TS}" | jq '.events[] | {event_id, event_type, task_id, payload}'
   ```

4. **Compare event sequences**
   - Verify tick/task ordering matches
   - Check idempotency key collisions
   - Validate conservation hash continuity

5. **Apply correction (if authorized)**
   - Only if drift is ≤ 1 Joule and both teams agree
   - Log correction with approver identity and reason
   - Update evidence log with before/after state

---

## Evidence Log

Every reconciliation action (automated or manual) is logged:

```json
{
  "reconciliation_id": "uuid",
  "run_at": "ISO8601Timestamp",
  "trigger": "scheduled_daily | alert | manual",
  "integration_point": "INT-001 | INT-004",
  "checks_run": [
    {
      "check_name": "double_entry_balance",
      "result": "PASS | WARN | FAIL",
      "rows_affected": 0,
      "details": "..."
    }
  ],
  "actions_taken": [],
  "approver_identity": "ops@venture.internal",
  "evidence_uri": "s3://venture-evidence/reconciliation/YYYY-MM-DD/"
}
```

**Retention:** 7 years (compliance requirement).

---

## SLA Targets

| Drift Type | Detection SLA | Resolution SLA | Escalation |
|---|---|---|---|
| WARN (ledger) | < 1h | < 24h | Ops channel |
| WARN (energy) | < 1h | < 24h | Ops channel |
| CRITICAL (ledger) | < 5min | < 4h | PagerDuty: On-call |
| CRITICAL (energy/conservation) | < 5min | < 1h | PagerDuty: On-call + Compliance Lead |

---

## Open Items

- [ ] **Automated reconciliation cron job** not yet implemented (depends on Venture API deployment)
- [ ] PagerDuty escalation routing not configured
- [ ] Evidence log S3 bucket not provisioned
- [ ] Weekly manual review meeting not scheduled

---

**Document Control**

| Version | Date | Author | Change |
|---------|------|--------|--------|
| 1.0 | 2026-05-05 | Integration Gate Validation | Initial draft from Gate 7 completion |
