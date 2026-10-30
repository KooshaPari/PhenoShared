# Ephemeral native launch qualification, 2026-10-17

Source: `2f003c7b6e377aea181a62b6cf33dc294c0dd94f`, based on PR12 candidate
`7d0aa28ca81bb10c3fa39fd4e245bfe47b781e0b`. Independent source review approved
that exact commit before launch.

## Result and scope

PASS: a newly built CPU macOS Debug app, copied to a unique qualification bundle
identifier and ad-hoc signed, survived five seconds under its owned PID33863.
Its log confirmed internal ephemeral qualification mode. A PID-scoped `lsof -i`
snapshot contained no sockets (exit1). SIGTERM ended the owned process (exit-15);
cleanup confirmed. No screenshots, recordings, AX, live hosts or model prompts.
GUI rendering, keyboard/IME, real adapter integration, CVP and user acceptance
remain **NOT_OBSERVED**. Process survival does not prove them.

`--qualification-ephemeral` is interpreted only by DEBUG macOS builds. Selection
is immutable and precedes model persistence access. The injected model uses
volatile preferences/token storage, including device identity; it rejects manual
and automatic host connections, notification routes and notification operations
before effects. macOS notification setup and APNs callbacks use the same gate.
Normal startup continues to use standard preferences and the Keychain adapter.
No production flag or synthetic host/session data was added.

## Evidence

Three focused Swift tests passed: ephemeral startup never constructs the live
service factory and never reaches a client factory even after manually filling a
host/token; normal startup reads injected saved pairing, writes device identity,
forgets pairing and reaches the client factory (which throws before networking);
notification setup has zero calls in qualification and one in normal mode.
Compiler build18.13s, test runtime0.006s. Initial cache relocation and actor-isolation
compiler failures were repaired before this passing invocation.

```
swift test --package-path Packages/HarnessDeskCore --jobs 2 --skip-update \
  --filter BrowserEnvironmentTests
```

The macOS CPU build passed with:

```
xcodebuild -project HarnessDesk.xcodeproj -scheme HarnessDeskMac \
  -configuration Debug -destination 'platform=macOS,arch=arm64' \
  -derivedDataPath <owned qualification>/native-ephemeral-build-20261017 \
  -clonedSourcePackagesDirPath /tmp/hdesk-macos-cd7d702-20261017/SourcePackages \
  -disableAutomaticPackageResolution -skipPackageUpdates \
  -skipPackagePluginValidation -jobs 2 CODE_SIGNING_ALLOWED=NO \
  EXCLUDED_SOURCE_FILE_NAMES=Shaders.metal REGISTER_APP_WITH_LAUNCH_SERVICES=NO \
  SDKROOT=/Applications/Xcode.app/Contents/Developer/Platforms/MacOSX.platform/Developer/SDKs/MacOSX26.0.sdk build
```

SwiftTerm1.19.0 MacTerminalView.swift:397-425 documents CPU/CoreGraphics default
and opt-in Metal. HarnessDesk TerminalSurface constructs TerminalView without
calling setUseMetal. Missing shader lookup throws only through opt-in
MetalTerminalRenderer.makeLibrary (:2933-2961). This establishes the source route;
no terminal view rendering was exercised by this disconnected process trial.

The owned copy uses bundle ID
`dev.kooshapari.harnessdesk.qualification.ephemeral20261017`.
`codesign --force --deep --sign -` and strict/deep verification both exited0.
This is local ad-hoc signing, with no TeamID, distribution signing or notarization.
The new unsigned build artifact hashes remained unchanged after copying/signing;
the older fbecca1 artifact was never modified. Both new build and final signed
copy file hashes are recorded in the accompanying JSON receipt.

The executable ran directly with `--qualification-ephemeral`,
`-ApplePersistenceIgnoreState YES -NSQuitAlwaysKeepsWindows NO` and fresh owned
HOME/CFFIXED_USER_HOME/TMPDIR directories. No `open` command or service install.

## Limits and observed framework effects

The source review and tests qualify app-owned persistence/connection/APNs gates.
They do not certify all OS/AppKit I/O, telemetry or network absence. Xcode actually
executed `lsregister` on the owned build artifact despite
`REGISTER_APP_WITH_LAUNCH_SERVICES=NO`. AppKit logged that existing restoration
state was ignored and new state would be written in OS temporary storage under
the unique qualification bundle ID. These effects are explicitly retained as
limitations; environment variables are not an OS sandbox.

Managed evidence root:
`~/.local/state/harnessdesk-heartbeat/qualification/native-ephemeral-2f003c7/`.
Compiler/test and build logs are adjacent in the qualification directory.
No broader green suites were rerun. Release/iOS exclusion is source-inspected
through compile guards; release runtime was not exercised.
