# Parpoura

Spec-first planning and architecture workspace for deterministic venture / control-plane systems.

## Repository Structure

- `docs/` canonical documentation root
- `docs/wiki/` architecture and domain knowledge
- `docs/development-guide/` engineering and contribution workflows
- `docs/document-index/` generated inventory entrypoint
- `docs/api/` interface and contract docs
- `docs/roadmap/` delivery sequencing and milestones

## Canonical Specs

- `TECHNICAL_SPEC.md`
- `PLAN.md`
- `FUNCTIONAL_REQUIREMENTS.md`
- `USER_JOURNEYS.md`
- `SPECS_INDEX.md`
- `PRD.md`, `ADR.md`, `PRODUCT_MODEL.md`, `IMPLEMENTATION_ROADMAP.md`
- Domain specs: `API_EVENTS_SPEC.md`, `ARTIFACT_COMPILER_SPEC.md`, `DATA_MODEL_DB_SPEC.md`, `OPS_COMPLIANCE_SPEC.md`, `ROLE_TOOL_ALLOWLIST_MATRIX.md`, `INFRASTRUCTURE_AND_TEST_SPECS.md`

## Development

- `task quality` — run repo quality checks
- `cd docs && npm run docs:build` — build documentation site
- `cd docs && npm run docs:index` — regenerate doc index JSON

See `QUICK_START.md` for onboarding.
