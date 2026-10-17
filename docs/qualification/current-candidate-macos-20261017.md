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
