# WORK_STREAM.md — Active Work Items and Status Tracking

**Date**: 2026-02-21
**Status**: ACTIVE
**Purpose**: Track ownership and completion of NEXT_STEPS.md tasks

---

## How to Use This Document

1. **Claiming**: When you start work on a task from NEXT_STEPS.md, add a row with `status: CLAIMED`
2. **Progress**: Update `status` as work progresses (IN_PROGRESS, BLOCKED, etc.)
3. **Completion**: Mark `status: COMPLETED` when the task is done
4. **Escalation**: Mark `status: BLOCKED` if you hit a dependency or blocker; add note in "Blockers" column

---

## P0: Foundation Layers (Week 1)

| Task ID | Description | Owner | Status | Started | Completed | Specs | Notes |
|---------|-------------|-------|--------|---------|-----------|-------|-------|
| venture-p0-1 | Venture Control-Plane Scaffolding (EventEnvelopeV1, TaskEnvelopeV1, PolicyBundle, FSM) | Venture Platform Team | UNCLAIMED | — | — | TECHNICAL_SPEC, TRACK_C_CONTROL_PLANE, TRACK_A_ARTIFACT_DETERMINISM_SPEC | 4–6 days, 2–3 subagents parallel |
| venture-p0-2 | Venture Money Control & Treasury Ledger (auth, ledger, audit trail) | Venture Treasury Team | UNCLAIMED | — | — | TRACK_B_TREASURY_COMPLIANCE_SPEC, API_EVENTS_SPEC, DATA_MODEL_DB_SPEC | 3–5 days, 2 subagents |
| venture-p0-3 | Artifact IR Schema Freeze & Deterministic Build (schema, idempotency, provenance) | Venture Artifact Team | UNCLAIMED | — | — | TRACK_A_ARTIFACT_DETERMINISM_SPEC, SCHEMA_PACK | 3–4 days, 2 subagents |

**Week 1 Sync Points**:
- Day 2: Review schema definitions (API_EVENTS_SPEC, SCHEMA_PACK)
- Day 4: EventEnvelope + policy bundle integration (alignment on event payload)
- Day 6: Full integration test (money.authorization + artifact.build events)

**Week 1 Exit Gate**: All P0 specs implemented; Q1–Q8 resolved or escalated; integration test passes

---

## P1: Integration Glue (Week 2, Dependent on P0)

| Task ID | Description | Owner | Status | Started | Completed | Specs | Notes |
|---------|-------------|-------|--------|---------|-----------|-------|-------|
| venture-p1-4 | CIV Simulation Event Export & Policy Audit Trail | CIV-Venture Integration Team | UNCLAIMED | — | — | CIV-0001, CIV-0100, CIV-0103, TRACK_C_CONTROL_PLANE, API_EVENTS_SPEC | 4–5 days, 2 subagents; starts Day 8 (post P0) |
| venture-p1-5 | Cost Model: CIV Energy Accounting → Venture Spend Quota | Venture Finance & Ops Team | UNCLAIMED | — | — | CIV-0100, CIV-0102, TRACK_B_TREASURY_COMPLIANCE_SPEC | 2–3 days, 1 subagent; starts Day 8 |

**Week 2 Sync Points**:
- Day 9: CIV event mapping (resolve Q7: artifact IR for CIV outputs)
- Day 12: Cost model validation (energy conservation tests)

**Week 2 Exit Gate**: P1 spec coverage 80%+; Q1–Q8 all have decision owners + committed due dates

---

## P2: Polish & Hardening (Week 3+, Post P0+P1)

| Task ID | Description | Owner | Status | Started | Completed | Specs | Notes |
|---------|-------------|-------|--------|---------|-----------|-------|-------|
| venture-p2-6 | Incident Doctrine & Compliance Drills | Venture Compliance & Audit Team | UNCLAIMED | — | — | OPS_COMPLIANCE_SPEC, TRACK_C_CONTROL_PLANE | 2–3 days, 1 subagent; starts Day 15 |

**Week 3+ Exit Gate**: Incident playbooks executable; audit cadence automated; no evidence gap

---

## External Research Wave: Agentic Governance (Next-20 Wave)

| Task ID | Description | Owner | Status | Started | Completed | Specs | Notes |
|---------|-------------|-------|--------|---------|-----------|-------|-------|
| parpour-rnd-001 | Publish CLI startup governance policy (safe defaults, risk flags, startup trace logging) | Venture Platform Team | COMPLETED | 2026-02-25 | 2026-02-26 | docs/governance/GOVERNANCE_SUMMARY.md, RND-015 | Contract published in `docs/governance/agentic-gov-wave-001-005-contract.md` section 1. |
| parpour-rnd-002 | Add startup-mode proof artifacts (`--dry-run`, startup JSON, startup fingerprint) | Venture Platform Team | COMPLETED | 2026-02-25 | 2026-02-26 | docs/governance/GOVERNANCE_SUMMARY.md, RND-015 | Contract published in `docs/governance/agentic-gov-wave-001-005-contract.md` section 2. |
| parpour-rnd-003 | Standardize task metadata schema for all automation tasks | Specs Coordinator | COMPLETED | 2026-02-25 | 2026-02-26 | NEXT_STEPS.md, RND-015 | Contract published in `docs/governance/agentic-gov-wave-001-005-contract.md` section 3. |
| parpour-rnd-004 | Introduce checkpoint gates for plan/spec/execute/review/ship | Program Lead | COMPLETED | 2026-02-25 | 2026-02-26 | NEXT_STEPS.md, RND-015 | Contract published in `docs/governance/agentic-gov-wave-001-005-contract.md` section 4. |
| parpour-rnd-005 | Add structured evidence bundle emission at each checkpoint | Compliance Lead | COMPLETED | 2026-02-25 | 2026-02-26 | docs/reference/WORK_STREAM.md, RND-015 | Contract published in `docs/governance/agentic-gov-wave-001-005-contract.md` section 5. |
| parpour-rnd-006 | Create worktree lifecycle command set and naming conventions | DevOps Automation Lead | COMPLETED | 2026-02-25 | 2026-02-26 | RND-016 | Contract published in `docs/governance/agentic-gov-wave-006-010-contract.md` section 1. |
| parpour-rnd-007 | Add stale worktree detection and auto-cleanup policy | DevOps Automation Lead | COMPLETED | 2026-02-25 | 2026-02-26 | RND-016, nrmitchi worktree article | Contract published in `docs/governance/agentic-gov-wave-006-010-contract.md` section 2. |
| parpour-rnd-008 | Set parallelism and workspace limits for subagents | Platform Policy Lead | COMPLETED | 2026-02-25 | 2026-02-26 | RND-015 | Contract published in `docs/governance/agentic-gov-wave-006-010-contract.md` section 3. |
| parpour-rnd-009 | Add human approval gate for destructive actions | Security Lead | COMPLETED | 2026-02-25 | 2026-02-26 | RND-015, safety patterns | Contract published in `docs/governance/agentic-gov-wave-006-010-contract.md` section 4. |
| parpour-rnd-010 | Define stacked-PR chain semantics and guardrails | Release Engineering Lead | COMPLETED | 2026-02-25 | 2026-02-26 | stacked-pr sources in RND-015 | Contract published in `docs/governance/agentic-gov-wave-006-010-contract.md` section 5. |
| parpour-rnd-011 | Implement chain health checks and update automation for stacked PRs | Release Engineering Lead | COMPLETED | 2026-02-25 | 2026-02-26 | stacked-pr sources in RND-015 | Contract published in `docs/governance/agentic-gov-wave-011-020-contract.md` section 1. |
| parpour-rnd-012 | Define stack review order and merge strategy policy | Review Lead | COMPLETED | 2026-02-25 | 2026-02-26 | RND-015, stack-pr tools | Contract published in `docs/governance/agentic-gov-wave-011-020-contract.md` section 2. |
| parpour-rnd-013 | Add governance metadata on stack PRs (`chain_id`, dependencies, position) | Review Lead | COMPLETED | 2026-02-25 | 2026-02-26 | stacked-pr and PullNotifier sources | Contract published in `docs/governance/agentic-gov-wave-011-020-contract.md` section 3. |
| parpour-rnd-014 | Add pipeline stage controls inspired by Forge/Pi-flow | Orchestrator Lead | COMPLETED | 2026-02-25 | 2026-02-26 | Forge/pi-flow references in RND-015 | Contract published in `docs/governance/agentic-gov-wave-011-020-contract.md` section 4. |
| parpour-rnd-015 | Add identity and environment isolation policy for automation sessions | Security Lead | COMPLETED | 2026-02-25 | 2026-02-26 | Forge reference in RND-015 | Contract published in `docs/governance/agentic-gov-wave-011-020-contract.md` section 5. |
| parpour-rnd-016 | Link all new actions to workstream/research docs automatically | Governance Coordinator | COMPLETED | 2026-02-25 | 2026-02-26 | RND-016, RESEARCH_INDEX.md, RND-016-workstream-linking-deliverables | Completed automation and metadata contract in `docs/research/RND-016-workstream-linking-deliverables.md` and synthesis in `docs/research/RND-019-agentic-governance-wave-011-020-completion.md`. |
| parpour-rnd-017 | Create dedicated Helios governance runbook for production-like clones | Helios Governance Lead | COMPLETED | 2026-02-25 | 2026-02-26 | AGENTS, HELIOS docs | Runbook published at `docs/governance/helios-governance-runbook.md`; closure evidence in `docs/research/RND-019-agentic-governance-wave-011-020-completion.md`. |
| parpour-rnd-018 | Add pre-merge quality gates for `heliosCLI` automation paths | QA Lead | COMPLETED | 2026-02-25 | 2026-02-26 | RND-016, `docs/governance/helios-premerge-quality-gates.md` | Gate sequence captured in `docs/governance/helios-premerge-quality-gates.md`; closure evidence in `docs/research/RND-019-agentic-governance-wave-011-020-completion.md`. |
| parpour-rnd-019 | Resolve and track open questions for governance model rollout | Program Lead | COMPLETED | 2026-02-25 | 2026-02-26 | NEXT_STEPS.md, WORK_STREAM.md | Open questions tracker at `docs/governance/governance-open-questions.md`; closure evidence in `docs/research/RND-019-agentic-governance-wave-011-020-completion.md`. |
| parpour-rnd-020 | Run 100-day governance review and backlog refresh | Governance Lead | COMPLETED | 2026-02-25 | 2026-02-26 | RND-016, docs/reference/WORK_STREAM.md, docs/reports/governance-review-100-day.md | Review report added at `docs/reports/governance-review-100-day.md` and consolidated closeout in `docs/research/RND-019-agentic-governance-wave-011-020-completion.md`. |

## Feature Freeze & Mainline Stabilization (Next-20 Wave II)

| Task ID | Description | Owner | Status | Started | Completed | Specs | Notes |
|---------|-------------|-------|--------|---------|-----------|-------|-------|
| parpour-freeze-001 | Inventory active partial and finished features per repository (heliosCLI, parpour, siblings) | Governance Lead | COMPLETED | 2026-02-27 | 2026-02-27 | RND-022, feature-stabilization-freeze.md | Create per-repo feature inventory |
| parpour-freeze-002 | Capture partial feature finish plans and unblockers in manifest format | Governance Lead | COMPLETED | 2026-02-27 | 2026-02-27 | RND-022, feature-stabilization-freeze.md | Prevent status drift by explicit finish criteria |
| parpour-freeze-003 | Classify each feature by risk and dependency graph | Platform Policy Lead | IN_PROGRESS | 2026-02-27 | — | RND-022 | Required for stacked merge ordering |
| parpour-freeze-004 | Create deterministic stack topology docs for each in-flight feature | Release Engineering Lead | COMPLETED | 2026-02-27 | 2026-02-27 | feature-stabilization-manifest.json | Bottom-up merge ordering only |
| parpour-freeze-005 | Define acceptance and closure evidence per feature | QA Lead | IN_PROGRESS | 2026-02-27 | — | docs/governance/feature-stabilization-freeze.md | Ensure no hidden regressions |
| parpour-freeze-006 | Validate chain structure with `pr-guard` per repository | Release Engineering Lead | COMPLETED | 2026-02-27 | 2026-02-27 | RND-022 | PR graph must be acyclic and single dependency max |
| parpour-freeze-007 | Validate freeze manifest with `stability-gate` for each repo | Governance Lead | COMPLETED | 2026-02-27 | 2026-02-27 | feature-stabilization-freeze.md | Enforce finish-only behavior |
| parpour-freeze-008 | Add evidence bundle outputs for current checkpoint phases | Compliance Lead | COMPLETED | 2026-02-27 | 2026-02-27 | scripts/agentic_governance.py | Add `.artifacts/stability` artifacts where missing |
| parpour-freeze-009 | Prohibit regression/revert completion actions during freeze | Security Lead | IN_PROGRESS | 2026-02-27 | — | feature-stabilization-freeze.md | Action=revert is not allowed |
| parpour-freeze-010 | Land leaf stacked PRs after checkpoint + approval | Orchestrator Lead | IN_PROGRESS | 2026-02-27 | — | RND-022 | Merge stack leaves first |
| parpour-freeze-011 | Land intermediate stacked PRs and refresh PR dependencies | Orchestrator Lead | IN_PROGRESS | 2026-02-27 | — | RND-022 | Keep stack graph canonical |
| parpour-freeze-012 | Land root stacked PRs to `main` only after children pass checks | Release Engineering Lead | IN_PROGRESS | 2026-02-27 | — | RND-022 | Merge root last |
| parpour-freeze-013 | Validate no unresolved partial feature remains marked complete | QA Lead | IN_PROGRESS | 2026-02-27 | — | feature-stabilization-freeze.md | Confirm with evidence check |
| parpour-freeze-014 | Run smoke verification against `main` for merged features | Platform QA Lead | IN_PROGRESS | 2026-02-27 | — | taskfile quality gates | Focused post-merge checks only |
| parpour-freeze-015 | Update per-repo docs/notes and close remaining blockers | Documentation Lead | IN_PROGRESS | 2026-02-27 | — | RND-022 | Record blockers and decisions |
| parpour-freeze-016 | Confirm approval records exist for high-risk steps | Compliance Lead | IN_PROGRESS | 2026-02-27 | — | governance:approve command | Human approval artifact required |
| parpour-freeze-017 | Validate all stack PRs have evidence URIs | Program Lead | IN_PROGRESS | 2026-02-27 | — | RND-020, feature-stabilization-freeze.md | Traceability requirement |
| parpour-freeze-018 | Capture freeze completion evidence for each repo | Program Lead | IN_PROGRESS | 2026-02-27 | — | RND-022 | Consolidate into one completion log |
| parpour-freeze-019 | Publish merged-feature status summary to worktree/stack operators | Operations Lead | IN_PROGRESS | 2026-02-27 | — | feature-stabilization-manifest.json | Keep operators unblocked |
| parpour-freeze-020 | Close wave and issue retrospective + next wave recommendations | Governance Lead | IN_PROGRESS | 2026-02-27 | — | RND-022 | Create next 20 action list if needed |
| thegent-freeze-022 | Stabilize in-progress thegent CLI fix branches for mainline merge | Governance Lead | IN_PROGRESS | 2026-02-27 | — | docs/governance/feature-stabilization-freeze.md | Add stacked-pr sequencing for litellm removal and CLI test hardening.
| cliproxy-freeze-021 | Stabilize cliproxyapi++ in-flight transport/runtime and management features for mainline merge | Governance Lead | IN_PROGRESS | 2026-02-27 | — | docs/governance/feature-stabilization-freeze.md | Add stack-pr and finish-plan tracking for cliproxyapi++ migration work.

## Spec Validation & Quality Tasks (Ongoing)

| Task ID | Description | Owner | Status | Started | Completed | Specs | Notes |
|---------|-------------|-------|--------|---------|-----------|-------|-------|
| parpour-spec-idx | Index all specs; validate completeness (task spec:index) | parpour maintainer | UNCLAIMED | — | — | All | Run before any implementation sprint |
| parpour-spec-gaps | Find untraced requirements (task spec:gaps) | parpour maintainer | UNCLAIMED | — | — | All | Run weekly to catch coverage gaps |
| parpour-lint | Markdown linting (task lint:markdown) | parpour maintainer | UNCLAIMED | — | — | N/A | Run before marking spec ACTIVE |

---

## Blockers and Escalations

| Task ID | Blocker | Owner | Due Date | Status |
|---------|---------|-------|----------|--------|
| venture-p0-1 | Q2: Workspace Budget Granularity (unclear if per-task caps enforced or advisory) | Venture Platform Team | 2026-02-27 | OPEN |
| venture-p0-3 | Q1: Artifact Determinism for Non-Deterministic Providers (Veo/NanoBanana seed handling) | Venture Artifact Team + Veo/NanoBanana partner | 2026-02-27 | OPEN |
| venture-p1-4 | Q7: CIV Simulation Artifacts → Venture IR Mapping (timeline/dashboard as versioned artifacts?) | CIV-Venture Integration Team | 2026-02-28 | OPEN |
| venture-p1-5 | Q5: Climate Model Coupling to Economy (tick-by-tick vs. decoupled causality) | CIV Sim Team | 2026-02-28 | OPEN |

---

## Open Questions (From NEXT_STEPS.md)

All open questions must be resolved or escalated before respective phase gates. See NEXT_STEPS.md "Part 3: Unresolved Open Questions" for full details and recommended resolutions.

| Q# | Title | Due | Owner | Status |
|----|-------|-----|-------|--------|
| Q1 | Artifact Determinism for Non-Deterministic Providers | 2026-02-27 | Venture Artifact Team | OPEN |
| Q2 | Workspace Budget Granularity | 2026-02-27 | Venture Platform Team | OPEN |
| Q3 | Policy Bundle Rollback Semantics | 2026-03-07 | Venture Compliance Team | OPEN |
| Q4 | Compliance Case Severity Classification | 2026-03-07 | Venture Ops + Finance | OPEN |
| Q5 | Climate Model Coupling to Economy | 2026-02-28 | CIV Sim Team | OPEN |
| Q6 | Institutional Change Propagation Lag | 2026-02-28 | CIV Sim Team | OPEN |
| Q7 | CIV Simulation Artifacts → Venture IR Mapping | 2026-02-28 | CIV-Venture Integ | OPEN |
| Q8 | CIV policy.evaluate Tool in Venture: Rate-Limiting & Timeout SLA | 2026-02-28 | CIV-Venture Integ | OPEN |

---

## Status Legend

| Status | Meaning |
|--------|---------|
| UNCLAIMED | Task available; no owner assigned |
| CLAIMED | Owner assigned; work not yet started |
| IN_PROGRESS | Owner actively working |
| BLOCKED | Work paused due to dependency or blocker |
| COMPLETED | Task done; marked in NEXT_STEPS.md as complete |

---

## How to Claim a Task

1. Find an UNCLAIMED task above
2. Add your name: `Owner: @your-name`
3. Set: `status: CLAIMED | started: YYYY-MM-DD`
4. Begin implementation following NEXT_STEPS.md task description
5. Update status as you progress
6. Mark `status: COMPLETED | completed: YYYY-MM-DD` when done

Example:
```markdown
| venture-p0-1 | Venture Control-Plane Scaffolding | Kosh Sapari | CLAIMED | 2026-02-21 | — | ... | Started work on EventEnvelopeV1 |
```

---

## Coordination with Sibling Projects

When work in this task requires changes to `civ` or `venture` sibling projects:

1. **Before implementing**: Link to the relevant spec(s) in parpour
2. **During implementation**: Follow sibling project's AGENTS.md rules
3. **After completing**: Update this WORK_STREAM.md with status
4. **Handoff**: Write brief note in `docs/research/CONVERSATION_DUMP_YYYY-MM-DD.md` (optional)

---

## Related Documents

- **Implementation roadmap**: `NEXT_STEPS.md`
- **Master spec index**: `SPECS_INDEX.md`
- **Governance rules**: `AGENTS.md`, `CLAUDE.md`
- **Quality criteria**: `docs/governance/QUALITY_GATES.md`
- **Architecture decisions**: `docs/adr/`
