# Owner Team Sign-Off Matrix

**Date:** 2026-05-05
**Status:** DRAFT
**Owner:** Integration PM + Compliance Lead
**Gate:** Gate 9 (Validation Checklist)
**Parent:** `docs/traceability/CROSS_PROJECT_TRACEABILITY.md`

---

## Purpose

This document records explicit sign-off from all owner teams required for each of the 5 integration points (INT-001 through INT-005) defined in `docs/reference/INTERFACE_CONTRACTS.md`. It operationalizes Gate 9 of the Cross-Project Traceability Validation Checklist.

No integration point may move to Implementation Ready without a green status across all required owners.

---

## Sign-Off Structure

For each integration point, the following owner roles are required:

| Role | Scope |
|---|---|
| **Integration PM** | Overall integration readiness, schedule alignment |
| **CIV Sim Lead** | CIV-side spec completeness and correctness |
| **Venture Artifact Lead** | TRACK-A (Artifact Determinism) — INT-005 |
| **Control Plane Lead** | TRACK-C (Control Plane) — INT-002, INT-003 |
| **Treasury Lead** | TRACK-B (Treasury/Compliance) — INT-001, INT-004 |
| **Compliance Lead** | Governance, policy alignment, audit readiness |
| **API/Events Lead** | Event schema mapping, API contract stability |

---

## Sign-Off Matrix

### INT-001: Ledger Alignment (CIV Economy ↔ Venture Treasury)

| Owner Role | Owner Name | Status | Evidence | Date |
|---|---|---|---|---|
| Integration PM | — | PENDING | — | — |
| CIV Sim Lead | — | PENDING | — | — |
| Treasury Lead | — | PENDING | — | — |
| Compliance Lead | — | PENDING | — | — |
| API/Events Lead | — | PENDING | — | — |

**Integration-specific criteria:**
- [ ] `economy.transfer_booked.v1` schema reviewed by API/Events Lead
- [ ] `ledger.entry.created.v1` schema reviewed by Treasury Lead
- [ ] Conservation hash formula reviewed by Compliance Lead
- [ ] Reconciliation procedure reviewed by CIV Sim Lead

---

### INT-002: FSM State Sync (CIV Tick Loop ↔ Venture Task Runtime)

| Owner Role | Owner Name | Status | Evidence | Date |
|---|---|---|---|---|
| Integration PM | — | PENDING | — | — |
| CIV Sim Lead | — | PENDING | — | — |
| Control Plane Lead | — | PENDING | — | — |
| Compliance Lead | — | PENDING | — | — |
| API/Events Lead | — | PENDING | — | — |

**Integration-specific criteria:**
- [ ] Crosswalk table (CIV states ↔ Venture states) reviewed by Control Plane Lead
- [ ] Deterministic tick-to-task ID mapping reviewed by CIV Sim Lead
- [ ] Error handling table reviewed by Compliance Lead

---

### INT-003: Institution Compliance (CIV Institutions ↔ Venture Compliance Engine)

| Owner Role | Owner Name | Status | Evidence | Date |
|---|---|---|---|---|
| Integration PM | — | PENDING | — | — |
| CIV Sim Lead | — | PENDING | — | — |
| Control Plane Lead | — | PENDING | — | — |
| Compliance Lead | — | PENDING | — | — |
| API/Events Lead | — | PENDING | — | — |

**Integration-specific criteria:**
- [ ] Actor lifecycle event schema reviewed by CIV Sim Lead
- [ ] Compliance case schema reviewed by Compliance Lead
- [ ] Institution change detection logic reviewed by Control Plane Lead

---

### INT-004: Energy Quota (CIV Energy System ↔ Venture Budget/Quota)

| Owner Role | Owner Name | Status | Evidence | Date |
|---|---|---|---|---|
| Integration PM | — | PENDING | — | — |
| CIV Sim Lead | — | PENDING | — | — |
| Treasury Lead | — | PENDING | — | — |
| Compliance Lead | — | PENDING | — | — |
| API/Events Lead | — | PENDING | — | — |

**Integration-specific criteria:**
- [ ] Energy conservation equation reviewed by CIV Sim Lead
- [ ] Budget accounting equation reviewed by Treasury Lead
- [ ] Quota enforcement logic reviewed by Compliance Lead

---

### INT-005: Artifact Determinism (CIV Simulation ↔ Venture Artifact Compiler)

| Owner Role | Owner Name | Status | Evidence | Date |
|---|---|---|---|---|
| Integration PM | — | PENDING | — | — |
| CIV Sim Lead | — | PENDING | — | — |
| Venture Artifact Lead | — | PENDING | — | — |
| Compliance Lead | — | PENDING | — | — |
| API/Events Lead | — | PENDING | — | — |

**Integration-specific criteria:**
- [ ] Minimal constraint set theorem reviewed by CIV Sim Lead
- [ ] Deterministic build contract reviewed by Venture Artifact Lead
- [ ] Semantic equivalence classification reviewed by Compliance Lead

---

## Global Spec CLOSED Sign-Off

Before any integration point can proceed, all specs must be CLOSED:

| Spec | Owner Role | Status | Evidence | Date |
|---|---|---|---|---|
| CIV-0001 (Core Loop) | CIV Sim Lead | PENDING | — | — |
| CIV-0100 (Economy) | CIV Sim Lead | PENDING | — | — |
| CIV-0102 (Energy) | CIV Sim Lead | PENDING | — | — |
| CIV-0103 (Institutions) | CIV Sim Lead | PENDING | — | — |
| CIV-0104 (Constraints) | CIV Sim Lead | PENDING | — | — |
| TRACK-A (Artifact Determ.) | Venture Artifact Lead | PENDING | — | — |
| TRACK-B (Treasury/Compl.) | Treasury Lead | PENDING | — | — |
| TRACK-C (Control Plane) | Control Plane Lead | PENDING | — | — |
| API Events Spec | API/Events Lead | PENDING | — | — |
| OPS Compliance Spec | Compliance Lead | PENDING | — | — |

---

## Approval Workflow

1. Each owner reviews their assigned criteria and relevant spec sections.
2. Owner records sign-off by filing a PR or meeting note with the following:
   - `sign-off: <owner_role>` in commit message OR
   - Meeting note with explicit approval statement
3. Integration PM updates this matrix with:
   - Status: APPROVED
   - Evidence: PR number or meeting note link
   - Date: sign-off date
4. Once all green across a row, the integration point advances to Implementation Ready.
5. Any PENDING status > 2 weeks triggers escalation to Integration PM.

---

## Objection Handling

If an owner raises an objection:

1. Objection is documented in the relevant integration point section below.
2. Integration PM schedules resolution meeting within 5 business days.
3. Resolution is recorded in this matrix with:
   - Objection summary
   - Resolution decision
   - Mitigating action (if any)
   - Owner re-sign-off after resolution

**Active Objections:** None (none yet recorded)

---

## Open Items

- [ ] All owner roles need to be assigned to named individuals
- [ ] Sign-off evidence (PRs/meeting notes) not yet linked
- [ ] Escalation policy not yet formalized

---

**Document Control**

| Version | Date | Author | Change |
|---------|------|--------|--------|
| 1.0 | 2026-05-05 | Integration Gate Validation | Initial sign-off matrix from Gate 9 completion |
