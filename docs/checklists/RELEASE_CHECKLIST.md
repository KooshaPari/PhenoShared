# Release Checklist

- [ ] Version and changelog updated
  - **Status:** NOT DONE — 2026-05-05
  - **Notes:** CHANGELOG.md exists. This is a Python/uv project — no `package.json` to sync. No `git tag vX.Y.Z` present. CHANGELOG.md requires a new release entry for the current changes before this can be marked done.
  - **Owner:** Release Owner (Product Manager + Release Engineering)
  - **Action:** Bump version and finalize release notes in the repository's release artifacts.
  - **Check:**
    - `package.json`, and `CHANGELOG.md` use the exact same release version string (`vX.Y.Z`) and include the new release entry.
    - Release changelog section is complete with `Added`, `Changed`, `Fixed`, and `Security` subsections.
    - Version bump is represented as a single commit and `git tag vX.Y.Z` is available locally and in the remote.

- [ ] Quality gates green
  - **Status:** NOT DONE — 2026-05-05
  - **Notes:** `task quality` is defined in the repo but was not executed as part of this task. `task quality:full`, ruff format checks, and integration tests have not been run.
  - **Owner:** QA Lead (Automation + Runtime)
  - **Action:** Run all project quality checks and record evidence for each in release notes.
  - **Check:**
    - `task quality:full` succeeds with zero violations and no suppression comments introduced.
    - All tests pass (`npm test` + integration suite, or project equivalents).
    - Lint/type/format checks pass (`eslint`/`ruff`/`mypy`/`tsc` equivalents based on stack).
    - Coverage and regression acceptance thresholds are met (no unexpected drop vs baseline).

- [ ] Docs built successfully
  - **Status:** NOT DONE — 2026-05-05
  - **Notes:** No VitePress docs build pipeline found in `pyproject.toml`. Markdown linting (Vale) and Mermaid rendering not verified. New docs artifacts (docs/adr/*, docs/operations/*, docs/traceability/*) present but not yet built/validated.
  - **Owner:** Docs Owner (Developer Experience)
  - **Action:** Build, lint, and validate documentation outputs for this release scope.
  - **Check:**
    - `npm run docs:build` (or documented docs build command) exits 0.
    - Internal doc link checks, Mermaid rendering, and API doc references pass.
    - New release content appears in built docs artifacts and the published preview path is accessible.

- [ ] Security review complete
  - **Status:** NOT DONE — 2026-05-05
  - **Notes:** No SAST scans (semgrep/bandit) or dependency audit (`uv pip audit`) have been executed. Auth/JWT changes in `venture/api/main.py` and `docs/adr/ADR-005-jwt-auth.md` have not been reviewed for access-path implications.
  - **Owner:** Security Owner (AppSec)
  - **Action:** Run security scans and complete endpoint/secrets review.
  - **Check:**
    - SAST and dependency scan executed (`semgrep`/`bandit`/`npm audit` or equivalents).
    - No new Critical or High findings remain unmitigated; any remaining Medium/Low are documented with ticket IDs.
    - Authn/authz and secret-handling review attached to changed features that touch access paths.

- [ ] Deployment workflow validated
  - **Status:** NOT DONE — 2026-05-05
  - **Notes:** No deployment run has been executed for this release. Staging canary, smoke suite, and rollback drill remain untested.
  - **Owner:** Platform Owner (SRE)
  - **Action:** Execute and document the deployment + rollback flow.
  - **Check:**
    - Canary or staging deployment succeeds and all health checks return healthy within SLA.
    - Release smoke suite passes in staging, including one negative-case rollback drill.
    - Rollback command and runbook are tested successfully; deployment record includes approver, start/end time, version, and artifact hashes.
