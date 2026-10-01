# Delivery provenance qualification — 2026-10-01

The delivery manifest now recognizes BITRISE_BUILD_SLUG, preserving the hosted build identity instead of reporting provider=other and runId=null. Existing Codemagic and GitHub identities remain supported. Bitrise takes precedence over inherited provider variables; unrelated environment entries are not exported.

Official variable contract: https://docs.bitrise.io/en/bitrise-ci/references/available-environment-variables

Validation on the changed source:

- L1: 5 packaging unit tests passed. Synthetic ZIP fixtures are not actual APKs and are deleted with the temporary directory.
- L0: 27 native static source preflight assertions passed.
- The manifest integration test verifies provider/run ID, exact source revision, relative checksum entries, and unestablished physical-device evidence.
- Root bitrise.yml now runs packaging regressions and writes packaging-tests.log before Flutter project generation/analysis/tests/compilation.

The Bitrise session was resumed via the previously chosen Google account. Workspace billing still requires credit-card verification. No card was submitted, no trial activated, and no new hosted compilation occurred. No APK/IPA or L3/L4/L5 product validation is claimed.

Existing draft PR: https://github.com/KooshaPari/PhenoApps/pull/175
