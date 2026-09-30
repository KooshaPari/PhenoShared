# Bitrise native build evidence — 2026-09-30

## Observed execution

Project: `36b65000-d618-41d2-b9fd-9dc23155643e` (PhenoApps).

The automatic setup run executed on a real hosted macOS runner:
https://app.bitrise.io/app/36b65000-d618-41d2-b9fd-9dc23155643e/build/282b9e3a-d678-404f-93b0-bcc055394f68

The SSH activation step was skipped because SSH_RSA_PRIVATE_KEY was absent. Git Clone Repository 8.5.1 ran and failed with Permission denied (publickey). Flutter installation, analysis, tests and compilation did not execute. This proves runner admission only, not native product validation.

## Configuration repair

A persistent Bitrise project SSH pair was saved, its public key added to KooshaPari/PhenoApps as a read-only deploy key, and Bitrise's SSH repository verification completed successfully. No write access was granted. Two unused keys from expired setup sessions remain; cleanup requires explicit user authorization after automatic approval review rejected revocation.

Android and unsigned iOS workflows from root bitrise.yml were saved in Bitrise's hosted configuration. Repository-backed configuration validation still fails because the GitHub service credential user has no linked GitHub identity. Manual SSH cloning does not require that identity. The hosted configuration explicitly selects Xcode 26.6; the same required stack is now declared in the repository YAML.

## Remaining execution gate

Running pose-roulette-android opened Bitrise's trial activation prompt. Workspace Plan & billing states that new workspaces require credit-card verification. No trial activation, card submission, paid plan or payment was performed.

No APK or IPA exists from these runs. No L3 model inference, L4 physical-device behavior or L5 repeated acceptance is claimed. Workflow source/preflight remains L0; hosted runner execution is infrastructure evidence only.

After the user completes the billing/verification gate, run pose-roulette-android on pose-roulette/reliability-build-evidence-20260930, inspect actual Flutter analyze/test/build logs, and retrieve APK, SHA256SUMS.txt, BUILD-MANIFEST.json and KNOWN-ISSUES.md. Fix source failures on the same draft PR before proceeding to unsigned iOS compilation.
