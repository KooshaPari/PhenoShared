# Pose Roulette cloud builds

Updated: 2026-10-04

## Execution and evidence

Codemagic is the working hosted build provider. Earlier GitHub Actions admission failures occurred before runner steps and are separate from application compilation.

The current Android checkpoint is `0.5.8+8`. Recorded build [6ac2ad6c7394575b200b1213](https://codemagic.io/app/6abea53218ce0d48448b19ba/build/6ac2ad6c7394575b200b1213) finished against source `76d5e9f8f13b0e4a1b6c290ce71bdbef98731038`: 48 L0 checks, 48 hosted Flutter tests and Android compilation passed in 7m5s. Retrieved APK/ZIP CRC and all four enclosed SHA-256 checks passed. APK SHA-256: `984169e10d2746b96ecfdd1d8c88c9930a775fe347fa2265776504e5be1494e0`. The new mask-path round-trip tests ran in this hosted suite. See `ci/evidence/reliability-recovery-20261004-v058.json`.

The current iOS unsigned compile also succeeded on source `44c5ba10715cc52b27531452050f26026c563fab` in [Codemagic run 6ac2b1767394575b200b1351](https://codemagic.io/app/6abea53218ce0d48448b19ba/build/6ac2b1767394575b200b1351). Xcode reported a 70.5-second compile and produced a 64.2 MB `Runner.app`, packaged as `PoseRoulette-0.5.8-ios-UNSIGNED-NOT-INSTALLABLE.app.zip` (SHA-256 `8a67a549b81b688fc8f9b5d8319839ab9b1e74c664d80dcad3c45f02142f85c9`). Code signing was disabled; the output is not an installable IPA. Signing remains paused at the owner's direction. No signed IPA or TestFlight upload is established. Difficult-reference model benchmarks, physical-device acceptance, repeated user acceptance and calibrated device timings remain pending.



The next reliability candidate is `0.5.8+9`. It adds a terminal persistence snapshot after synchronous rollback of unconfirmed mask candidates and rejects large local limb-direction changes before adaptive guide selection. Hosted tests and compilation are pending for the corrected `apps/pose-roulette` source path; do not use an artifact from a differently rooted checkout as evidence for this candidate. The v0.5.8+8 APK remains the current delivered Android checkpoint until that run succeeds.

## Four configured workflows

Root `/codemagic.yaml` defines four workflows with no automatic triggering configured. All use `mac_mini_m2`, Flutter `3.35.7` and a maximum duration of 60 minutes. Each runs source preflight, generates an isolated Flutter project, resolves dependencies, analyzes and tests before compiling.

| Workflow ID | Display name | Output and prerequisites |
|---|---|---|
| `pose-roulette-android-debug` | Pose Roulette Android installable alpha | Development-signed arm64 debug APK and metadata under `pose-delivery/android/`. No operator signing secret. Java 17. |
| `pose-roulette-ios-unsigned` | Pose Roulette iOS unsigned compile | Unsigned app ZIP and metadata under `pose-delivery/ios/`. No Apple signing credential. Not installable. |
| `pose-roulette-ios-testflight` | Pose Roulette signed IPA and internal TestFlight upload | Requires integration named exactly `Pose Roulette TestFlight`, App Store signing files, bundle `space.phenotype.pose` and Apple app ID `6818312899`. Queries/increments the TestFlight build number and uses an internal-testing-only export option. Setup/execution unverified. |
| `pose-roulette-ios-adhoc` | Pose Roulette iOS signed ad hoc IPA | Requires encrypted group `pose_roulette_ios_signing`, ad hoc signing files and registered-device eligibility. Fetches/creates `IOS_APP_ADHOC` files for `space.phenotype.pose`. Successful execution unverified. |

Both iOS workflows use Xcode latest and default CocoaPods. TestFlight publishing uses integration authentication with `submit_to_testflight: false` and `submit_to_app_store: false`. Record upload, Apple processing and tester availability separately after execution; the workflow name proves none of these. The current YAML copies the signed artifact to hardcoded `PoseRoulette-0.5.2-ios-appstore.ipa` despite the newer source version. Verify version from the built app before delivery; this document does not repair workflow code.

## Access and consumer bindings

Android/unsigned iOS require the existing Codemagic GitHub connection to `KooshaPari/PhenoApps`, intended source branch and root YAML. Reliability builds use `pose-roulette/reliability-build-evidence-20260930`; avoid older branch names from historical setup instructions.

TestFlight uses provider integration and App Store provisioning. Ad hoc requires these named variables in `pose_roulette_ios_signing`:

- `APP_STORE_CONNECT_ISSUER_ID`
- `APP_STORE_CONNECT_KEY_IDENTIFIER`
- `APP_STORE_CONNECT_PRIVATE_KEY`
- `CERTIFICATE_PRIVATE_KEY`

App Store and ad hoc profiles differ. Ad hoc devices must be registered and included in the profile. Global provider secrets can use the authorized central Infisical plane; app ID, bundle ID, integration name, distribution class and consumer grant remain explicit bindings. This document does not assert vault migration or live credential presence. Secret values belong outside source, chat and logs.

## Spending and delivery boundaries

M2 was selected for the individual's included macOS minutes. Verify remaining free quota/entitlement before execution; source configuration is not current billing evidence. Permanent zero spend: no credit card, paid plan/trial or paid resources. Hosted compilation needs no user laptop.

- Debug Android APK: installable alpha; production signing/device acceptance remain separate.
- Unsigned iOS ZIP: compile evidence only.
- Ad hoc IPA: eligible registered devices only.
- App Store IPA: signing/export evidence; upload, processing, tester availability and installation need separate evidence.

Retain source SHA, tool versions, analyzer/test results, artifact hashes, signing/profile class and build URL. Distinguish L0 source, L1 unit logic, L3 model inference, L4 physical-device behavior and L5 repeated acceptance. Configuration and queued runs never count as binary delivery.
