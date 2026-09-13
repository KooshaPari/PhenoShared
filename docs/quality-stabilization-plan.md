# Quality-Stabilization Plan for Sub-90% Repos

**Date:** 2026-09-13
**Scope:** 14 products scoring below 90%
**Priority:** Quality/stabilization first, code writing only if needed for stabilization
**Protocol:** Forensic SSOT recovery for agent-managed repos

---

## Executive Summary

14 products score below 90%. These repos have been in agent dev loops for months. The approach is:
1. **Investigate** what each repo actually is (forensic protocol)
2. **Stabilize** test infrastructure, CI, documentation
3. **Plan** quality improvements before any feature work
4. **Execute** only after research/plan is optimal

---

## Tier 1: 71-80% (8 products) - Good Foundation, Targeted Gaps

### cliproxyapi-plusplus (79.5%)
**Status:** API proxy/compatibility layer
**Gaps:** Likely missing test coverage, documentation depth
**Plan:**
1. Forensic: What does this proxy actually do? What consumers?
2. Test: Add unit tests for core proxy logic
3. CI: Ensure all checks pass, add coverage reporting
4. Docs: API reference, usage examples

### AgilePlus (79.5%)
**Status:** Enterprise control/evidence ledgers
**Gaps:** Spec engine core may be incomplete
**Plan:**
1. Forensic: What's the actual spec engine state? Core vs scaffold?
2. Test: Add integration tests for spec engine
3. CI: Verify MCP server health checks
4. Docs: Architecture layers, governance rules

### argis-extensions (79.5%)
**Status:** Extensions library (zz-argis-extensions)
**Gaps:** May be a shelf/extensions collection
**Plan:**
1. Forensic: What extensions exist? What do they extend?
2. Test: Add tests for each extension
3. CI: Ensure extensions compile/build
4. Docs: Extension catalog, usage patterns

### pheno-crates-hexa-kit (71.7%)
**Status:** Rust crates collection
**Gaps:** Crate quality, documentation, tests
**Plan:**
1. Forensic: Map all crates, their purposes, dependencies
2. Test: Add unit tests per crate
3. CI: Ensure cargo test passes, add clippy
4. Docs: Crate catalog, API docs

### pheno-crates-hexa-kit-templates-appgen (71.7%)
**Status:** App generation templates
**Gaps:** Template quality, generated code quality
**Plan:**
1. Forensic: What templates exist? What do they generate?
2. Test: Add snapshot tests for generated code
3. CI: Ensure templates compile
4. Docs: Template catalog, generation guide

### HeliosLab (71.7%)
**Status:** Coding agent client/workbench
**Gaps:** UI quality, test coverage, documentation
**Plan:**
1. Forensic: What's the actual product state? UI vs scaffold?
2. Test: Add E2E tests for core workflows
3. CI: Ensure build passes, add visual regression
4. Docs: User guide, architecture

### Agentora (71.7%)
**Status:** Agent framework/SDK
**Gaps:** Framework completeness, documentation
**Plan:**
1. Forensic: What's the actual SDK state? Core vs prototype?
2. Test: Add integration tests for agent lifecycle
3. CI: Ensure SDK builds, add examples
4. Docs: SDK reference, getting started

---

## Tier 2: 55-62% (4 products) - Partial Maturity, Significant Work

### portage (62.2%)
**Status:** Dev tools/ops platform
**Gaps:** Likely missing test infrastructure, CI
**Plan:**
1. Forensic: What's the actual product? Harbor consumer?
2. Test: Add integration tests for core workflows
3. CI: Ensure all checks pass
4. Docs: Architecture, deployment guide

### thegent (62.2%)
**Status:** Labor/orchestration and agent execution
**Gaps:** Execution family overlap, unclear boundaries
**Plan:**
1. Forensic: What's the actual role vs Agentora, substrate?
2. Test: Add tests for orchestration logic
3. CI: Ensure execution works
4. Docs: Role definition, architecture

### Tokn (55.1%)
**Status:** Token management
**Gaps:** Core functionality, test coverage
**Plan:**
1. Forensic: What does Tokn actually do? Token auth?
2. Test: Add unit tests for token logic
3. CI: Ensure token operations work
4. Docs: API reference, usage

### hwLedger (58.3%)
**Status:** Hardware ledger
**Gaps:** Core functionality, test coverage
**Plan:**
1. Forensic: What does hwLedger actually do? Hardware tracking?
2. Test: Add unit tests for ledger operations
3. CI: Ensure ledger operations work
4. Docs: API reference, usage

---

## Tier 3: 45-48% (2 products) - Early Stage, Major Gaps

### sharecli (45.9%)
**Status:** OS-adjacent process/agent workload supervisor
**Gaps:** Core functionality, test coverage, documentation
**Plan:**
1. Forensic: What does sharecli actually do? Process supervision?
2. Test: Add unit tests for supervision logic
3. CI: Ensure supervision works
4. Docs: Architecture, usage

### PhenoVCS (48.0%)
**Status:** Version control system
**Gaps:** Core functionality, test coverage
**Plan:**
1. Forensic: What does PhenoVCS actually do? VCS operations?
2. Test: Add unit tests for VCS operations
3. CI: Ensure VCS operations work
4. Docs: Architecture, usage

---

## Execution Protocol

### Phase 1: Research (1-2 days per repo)
1. Forensic investigation following prompts/03-forensic-ssot-recovery.md
2. Identify actual product state vs claims
3. Map capabilities, regressions, gaps
4. Document findings in session docs

### Phase 2: Planning (0.5-1 day per repo)
1. Prioritize quality improvements
2. Design test infrastructure
3. Plan CI improvements
4. Design documentation structure

### Phase 3: Stabilization (2-3 days per repo)
1. Add/fix tests to meet >=85% coverage
2. Fix CI to pass all checks
3. Add critical documentation
4. Establish baseline metrics

### Phase 4: Verification (0.5 day per repo)
1. Run full test suite
2. Verify CI passes
3. Check documentation completeness
4. Update scorecards

---

## WIP Limits
- **Max 3 repos** in active work simultaneously
- **Max 2 repos** in forensic investigation simultaneously
- **1 repo** in stabilization at a time (full attention)

## Success Criteria
- All sub-90% repos: >=85% test coverage
- All sub-90% repos: CI passing
- All sub-90% repos: Critical documentation present
- All sub-90% repos: Forensic investigation complete
- Updated scorecards reflecting improvements

---

## Notes
- **No code writing** unless needed for stabilization (test fixes, CI fixes)
- **No feature work** until quality baseline established
- **Over-plan, research, engineer** before any execution
- **Assume every repo has been stuck in agent dev loops for months**
- **Case study/pilot approach** for each repo
