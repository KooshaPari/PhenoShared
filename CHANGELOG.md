# Changelog

All notable changes to this project will be documented in this file.

## 📚 Documentation
- Docs(worklog): initialize first-entry bootstrap (`e210b26`)
- Docs(fr): scaffold FUNCTIONAL_REQUIREMENTS.md

Add FR traceability framework to enable test+spec integration. Wave-5 systemic push.

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com> (`7f38e7c`)
- Docs(fr): scaffold FUNCTIONAL_REQUIREMENTS.md with 3 FR stubs (`624147b`)
- Docs: add README/SPEC/PLAN (`09272cb`)
## 🔨 Other
- Chore(governance): adopt standard CLAUDE.md + AGENTS.md + worklog (`6ddcdc6`)
- Chore(ci): adopt phenotype-tooling quality-gate + fr-coverage (`2b14b6e`)
- Chore: add AgilePlus scaffolding (`82bd3bf`)
- Ci(legacy-enforcement): add legacy tooling anti-pattern gate (WARN mode)

Adds legacy-tooling-gate.yml monitoring per CLAUDE.md Technology Adoption Philosophy.

Refs: phenotype/repos/tooling/legacy-enforcement/ (`46c1ddf`)
- 🔍 Table Saving Issues - Comprehensive Analysis & Documentation (#37)

* 🔒 Security fixes: Update vulnerable dependencies and add security headers

- Fix dompurify XSS vulnerability (CVE-2024-47875) by upgrading to v3.2.4+
- Fix nanoid predictable generation vulnerability (CVE-2024-43788) by upgrading to v3.3.8+
- Fix esbuild development server vulnerability (CVE-2024-52809) by upgrading to latest
- Add security headers in Next.js config (X-Frame-Options, X-Content-Type-Options, etc.)
- Update TailwindCSS to v4 with proper PostCSS plugin
- Add .env.example template to prevent secret exposure
- Update multiple dependencies to latest secure versions

All Dependabot security alerts resolved ✅

* 📝 Add security fixes documentation

* docs: add table saving issues testing screenshots

- Document current table behavior with comprehensive screenshots
- Show new row addition and save process
- Demonstrate unsaved changes handling (or lack thereof)
- Capture edit mode transitions and data persistence

* docs: update plan with Phase 1 completion and findings

- Mark Phase 1 analysis tasks as completed
- Document key findings from live testing
- Update implementation strategy based on discoveries
- Revise focus to UX clarity and change tracking

* revert: Remove security fixes to match main branch

- Remove .env.example
- Remove SECURITY_FIXES_SUMMARY.md
- Revert next.config.ts security headers
- Revert package.json dependency updates and overrides
- Revert postcss.config.mjs TailwindCSS v4 changes

This matches the reverts applied to main branch.

---------

Co-authored-by: KooshaPari <kooshapari@kooshapari.com> (`4ca789b`)