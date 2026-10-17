# Current candidate macOS build receipt, 2026-10-17 UTC

## Source and ownership

Built exact PR12 source `cd7d7023506e26cc5b2cd4eda90faa5503b8d03d` from
`HarnessDesk-wtrees/safe-integrated-candidate-20261016`. Local HEAD and remote
PR12 head matched; worktree was clean before both builds. No other candidate
writer/build was observed at preflight. The existing heartbeat management process
was active against management/canonical directories, with no candidate write
assignment observed. Before receipt commit, another owner created untracked
`docs/qualification/2026-10-17-forge-preflight.json`; preserved and not staged here.
This receipt commit changes documentation only; app source remains exact SHA above.

Compute placement: local workstation, 16GB RAM, cached dependencies, maximum two
build jobs; no concurrent heavy build owned by this task. Free space was 17GiB.
No project CLI or nested AGENTS.md was found; used documented Xcode commands.
No already-green unit suites were rerun.

## Fresh toolchain and standard build

Xcode 26.0, build 17B5050g; selected developer directory
`/Applications/Xcode.app/Contents/Developer`; SDK `MacOSX26.0.sdk`, arm64,
minimum deployment target macOS14.0. `xcrun --find metal` finds a tool shim,
but actual `xcrun metal --version` fails: missing Metal Toolchain.

Standard unsigned-source build: **FAIL**, exit65. Exact blocking command was
SwiftTerm CompileMetalFile for `Apple/Metal/Shaders.metal`; diagnostic:
`cannot execute tool 'metal' due to missing Metal Toolchain`.
No toolchain install/download was attempted. This standard build remains unqualified.

```
xcodebuild -project HarnessDesk.xcodeproj -scheme HarnessDeskMac \
  -configuration Debug -destination 'platform=macOS,arch=arm64' \
  -derivedDataPath /tmp/hdesk-macos-cd7d702-20261017/standard \
  -clonedSourcePackagesDirPath /tmp/hdesk-macos-cd7d702-20261017/SourcePackages \
  -disableAutomaticPackageResolution -skipPackageUpdates \
  -skipPackagePluginValidation -jobs 2 CODE_SIGNING_ALLOWED=NO build
```

SourcePackages was APFS-cloned from an existing local Xcode cache. SwiftTerm was
pinned1.19.0 at464df5207fc2432e16c9a23abe538187196daf5f. Current build-info
plugin/generator source was inspected: reads Git metadata and emits a generated
Swift file under plugin work directory. Plugin-validation exemption is the same
explicit existing qualification flag; no dependency source was edited.

## Separate CPU-only build

**PASS**, exit0, with **BUILD SUCCEEDED**. Identical command except separate
`-derivedDataPath /tmp/hdesk-macos-cd7d702-20261017/cpu` and additional
`EXCLUDED_SOURCE_FILE_NAMES=Shaders.metal`. No source changes or dependency edits.
This excludes shader processing, matching the existing CPU-renderer workaround.
SwiftTerm's current MacTerminalView source defaults useMetalRenderer to false;
GPU/Metal rendering is unqualified and no terminal rendering was exercised here.

Artifact path: `/tmp/hdesk-macos-cd7d702-20261017/cpu/Build/Products/Debug/HarnessDesk.app`

| Field | Value |
| --- | --- |
| Source | `cd7d7023506e26cc5b2cd4eda90faa5503b8d03d` |
| Architecture | arm64 Mach-O |
| Bundle ID | `dev.kooshapari.harnessdesk.macos` |
| Main executable SHA256 | `dc2084edc1265c4c9db7d9f2f4a104a220545c1ccda7288dc3e7c572ce4cb4ab` |
| Debug dylib SHA256 | `f909d843c6a5e0340085baf705454c161b421b6a4d4a0dbc94b67ed46297d66f` |
| Complete 8-file bundle manifest SHA256 | `dbea0d0c83afbe51aec6f2727deaecc77676902d4e41dee0bd1cb6dd1e3cec65` |

The bundle includes the core fixture resource and SwiftTerm resource Info.plist;
no compiled Metal library is present. No AppIntents dependency warning was emitted
as a build error; metadata extraction was skipped because that framework is absent.

Signing was disabled. `codesign -dv --verbose=4` reports a linker-generated ad hoc
Mach-O signature, no TeamIdentifier, Info.plist not bound and no sealed resources.
`codesign --verify --deep --strict` **FAILS**: code has no resources but signature
indicates they must be present. This is an unsigned development build artifact,
not a signed/notarized/install-ready distribution.

## Evidence and limits

Logs/artifact inventory are under `/tmp/hdesk-macos-cd7d702-20261017/`:
`standard.log`, `cpu.log`, `codesign.txt`, `codesign-verify.txt`,
`artifact-receipt.json`, and `app-files-sha256.json`.

Xcode's default build automatically executed RegisterWithLaunchServices for the
temporary CPU artifact, visible in cpu.log. This was not an app launch or a copy
into Applications; future qualification builds should explicitly suppress that
registration if an entirely isolated build is required.

No app UI/process launch, install to Applications, device operation, deployment,
shared bridge/service start, screenshot/recording, global configuration edit, or
software/toolchain download was performed. Runtime, real session identity/control,
rendering, keyboard/IME/accessibility, pairing, signing/distribution, and physical
Mac/iPhone acceptance remain open. Stop condition is this build receipt.


## Official Metal component setup follow-up, 2026-10-17 UTC

Root authorized the necessary reversible Apple build-component setup, lifting the
prior task-specific no-install restriction for Metal only. Local Mac placement is
required; network preparation may run alongside the separate native test owner.
No standard app rebuild was authorized while that owner held the CPU slot.

Apple's official component documentation and local `xcodebuild -help` support
`-showComponent MetalToolchain -json` and `-downloadComponent MetalToolchain`:
https://developer.apple.com/documentation/xcode/downloading-and-installing-additional-xcode-components

Fresh read-only preflight:
- Selected component build requested by Xcode: **17B5050g**, status **uninstalled**.
- Apple local MobileAsset catalog advertised build **17B5045g**, download
  **704643072 bytes (672MiB)**, unarchived **716324864 bytes (683MiB)**.
  Its base URL is Apple CDN `https://updates.cdn-apple.com/2025/mobileassets/`.
- Conservative download plus unpack footprint approximately1.33GiB, below the
  authorized10GB maximum. Available filesystem space4.2GiB before the attempt.
  Root required a stop below2GiB; no deletion or cleanup was performed here.

Official unattended command, no sudo, no export/metadata changes:

```
xcodebuild -downloadComponent MetalToolchain
```

**FAIL, exit70.** Diagnostic: Failed fetching catalog for assetType
`com.apple.MobileAsset.MetalToolchain`, RequestedBuild **17B5050g**.
No administrative prompt or purchase appeared; no component became available.
Afterward `-showComponent ... -json` still returned17B5050g/uninstalled and
`xcrun metal --version` still failed with missing Metal Toolchain.
The known local catalog build differs from the requested build; the command's
failure does not establish why Apple's requested catalog could not be fetched.
No build-version spoofing, asset metadata patch, SDK/toolchain switch, global
harness configuration change, or unofficial download workaround was attempted.

Available space afterward20GiB, reflecting an external filesystem change; this
worker performed no cleanup. No dependent standard build was started. CPU-only
artifact above remains available and the standard-build gate remains RED.

Logs: `/tmp/hdesk-metal-component-setup.log`,
`/tmp/hdesk-metal-component-before.json`, `/tmp/hdesk-metal-component-after.json`.
Apple's command also emitted an error xcresult at
`/var/folders/wl/z8733y815nzg28yy0_1_lh7w0000gn/T/ResultBundle_2026-17-10_00-22-0014.xcresult`.

Delegated Forge preflight receipt was subsequently adopted unchanged in docs-only
commit323209e, SHA256c9e0c390b3c5be72f3895bd48b997b8d89d5fc3a981b8fc1f2b086a3dc3592c0.
All application source still matchescd7d702. Heartbeat STEERING received a separate
append-only handoff naming the native-decision, Mac-component, and Forge-profile
owners; no scheduler or global policy was changed.


## PR17 decision-presentation integration and guarded build stop

PR17 head ce5a1493bbd5550c5b0b9b0802c68f8344ca7714 was merged ordinarily
as58ccb8bfd5209a97eb2270110da2c4b5af9e254b. Existing candidate history,
safety source and documentation receipts are preserved. No source conflict or
new feature repair was required. PR16 documentation integration remains deferred
until its owner provides a final handoff; no duplicate Forge source work occurred.

Updated Swift package compiled with at most two jobs. The initial5decision-delivery
and1refresh fixture run passed6/6 (3.926s), observed before its /tmp log disappeared
during external filesystem activity. A subsequent non-building test invocation
retained the complete current-source result under managed state:

```
swift test --skip-build --package-path Packages/HarnessDeskCore \
  --filter 'DecisionDeliveryTests|DecisionPresentationTests|SessionBrowserDiscoveryTests'
```

**PASS:10 tests in3 suites,0 failures,4.529s** (5delivery,4presentation,1refresh),
on exact source58ccb8b. Log:
`/Users/kooshapari/.local/state/harnessdesk-heartbeat/qualification/decision-ui-58ccb8b/combined.log`
Log SHA256: a9b3ec52808250eeff53038c5e184b1e546b4372253c0127dc3407be12e563be.
A direct invocation of the XCTest Mach-O bundle was rejected as non-executable;
no result is counted from that attempt. Final evidence above uses SwiftPM normally.

**No updated Mac app build was started.** Available disk reached327300KiB,
below the2GiB guard, so the planned incremental CPU app build was stopped before
launching xcodebuild. Root subsequently held further app compilation. The existing
CPU-only app artifact/hash above maps tocd7d702 and is **stale for this new UI
source**. No current58ccb8b app hash or runtime/UI acceptance is claimed.
Standard Metal setup remains failed; no unchanged standard failure was rerun.

Scoped disposable compiler-cache triage, in KiB (du -sk):

| Owned path under /tmp/hdesk-macos-cd7d702-20261017 | KiB |
| --- | ---: |
| cpu/Build/Intermediates.noindex | 33492 |
| standard/Build/Intermediates.noindex | 3772 |
| cpu/ModuleCache.noindex | 182044 |
| standard/ModuleCache.noindex | 33516 |
| cpu/Index.noindex | 32536 |
| standard/Index.noindex | absent |

These five existing top-level paths are not symlinks and resolve beneath the
owned /private/tmp/hdesk-macos-cd7d702-20261017 directory. Total approximately279MiB.
No deletion was performed: available space recovered externally to21558008KiB
at triage and15732703232bytes at the final pre-receipt check. This worker reclaimed
**0bytes**, attributes no external change to a specific writer, and preserves all
compiler caches, SourcePackages, Products/app artifacts, source, manifests, logs,
and prior evidence. No broad cleanup, process kill, app launch/install, signing,
service action, screenshot, SDK/config switch, or deployment occurred.
