# Pose Roulette cloud-build recovery

Updated: 2026-09-30

## Current blocker

The GitHub-hosted Pose Roulette workflows have repeatedly failed before a hosted runner executes any step. The dedicated self-hosted probe for labels `[self-hosted, podman, wsl2, fedora44]` has remained queued, so there is no evidence of an online matching runner available to this repository.

This is an infrastructure-admission problem separate from application compilation. The source still must compile cleanly once a runner is available.

## Ready fallback: Codemagic

`/codemagic.yaml` defines three **manual-start** workflows:

1. **Pose Roulette Android installable alpha**
   - macOS M2 builder so an individual Codemagic account can use the included free minutes.
   - no signing secrets required.
   - runs the static preflight, generates the isolated Flutter project, resolves packages, analyzes, tests, and produces:
     - `PoseRoulette-Android-arm64-development-signed.apk`
     - SHA-256 checksum.

2. **Pose Roulette iOS unsigned compile**
   - no Apple signing credentials required.
   - runs preflight/analyze/tests and produces an unsigned `.app.zip`.
   - this artifact proves compilation but is **not installable on an iPhone**.

3. **Pose Roulette iOS signed ad hoc IPA**
   - intentionally does not auto-run.
   - requires an encrypted Codemagic environment group called `pose_roulette_ios_signing` with:
     - `APP_STORE_CONNECT_ISSUER_ID`
     - `APP_STORE_CONNECT_KEY_IDENTIFIER`
     - `APP_STORE_CONNECT_PRIVATE_KEY`
     - `CERTIFICATE_PRIVATE_KEY`
   - uses bundle ID `space.phenotype.pose`.
   - fetches/creates `IOS_APP_ADHOC` signing files and produces a signed IPA.
   - an eligible iPhone must already be registered in the Apple Developer account for an ad hoc profile.

No credential belongs in GitHub, this document, or chat.

## One-time connection when execution is desired

Android and unsigned iOS need only the repository connection:

1. Open Codemagic under an **individual** account.
2. Connect GitHub and add `KooshaPari/PhenoApps`.
3. Select branch `pose-roulette/native`.
4. Codemagic detects root `codemagic.yaml`.
5. Start **Pose Roulette Android installable alpha** first.
6. Download the APK artifact if green.
7. Then run **Pose Roulette iOS unsigned compile**.

No user laptop is involved.

For signed iOS, add the Apple signing environment group only after unsigned compilation is green. Do not spend signing/debugging effort before the compiler path is proven.

## Why macOS M2 for Android too?

Codemagic's current individual plan includes 500 macOS M2 build minutes per month. Linux/Windows builds do not receive free minutes and Linux X2 requires billing. Android can build on macOS M2, so the fallback deliberately uses the free-eligible builder for both platforms.

Official references:
- https://docs.codemagic.io/billing/pricing/
- https://docs.codemagic.io/yaml-basic-configuration/yaml-getting-started/
- https://docs.codemagic.io/yaml-quick-start/building-a-flutter-app/
- https://docs.codemagic.io/yaml-code-signing/signing-ios/
- https://github.com/codemagic-ci-cd/cli-tools/blob/master/docs/app-store-connect/fetch-signing-files.md

## Release semantics

- An unsigned iOS app proves compile only.
- A debug/development-signed Android APK is installable but is not a production release.
- A signed ad hoc IPA is installable only on devices in its provisioning profile.
- A source commit, CI configuration, or queued workflow is never presented as a binary.
- The web and native versions can temporarily differ while native parity/compilation remain incomplete; release notes must say so.

## Next evidence gate

The first successful cloud run must retain:
- Flutter/Dart version,
- Java/Xcode version,
- source commit SHA,
- analyzer/test output,
- artifact SHA-256,
- exact signing identity/profile type where applicable.

Only after that evidence exists should the corresponding implementation rows move from source-only to compiled/installable.
