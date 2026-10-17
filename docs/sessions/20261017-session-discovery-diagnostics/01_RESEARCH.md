# Existing-session discovery diagnostics

Actual pinned Forge profile (`docs/qualification/2026-10-17-forge-profile.json`)
advertises ACP session/list and returns an empty list. Its separate session/new
probe returns startup-pending without an ID, with persistence/startup API calls
unknown. Existing-session browsing remains the useful bounded path; this repair
creates no session and submits no model prompt.

The native browser previously hid every adapter issue when all session lists were
empty and classified list exceptions as unsupported. The repaired view retains
adapter sections even with no rows. A small typed presentation distinguishes
supported-empty, unsupported listing, and discovery failure. Per-adapter error
text stays visible, while successful session rows retain their existing behavior.
No transcript/decision transport source changed.

Focused verification: 3 presentation cases plus the existing real-WebSocket
refresh fixture PASS4/4 (0.113s), including failure visibility, same channel,
connection ID, selected session, one in-flight prompt, and subsequent recovery.
The prompt is a deterministic fixture operation, not a model request.

Independent negative control: temporarily set discoveryFailed=false in the catch
path. The WebSocket fixture failed the intended state/title expectations (failure
became unsupported); restore source and all4pass. This is an explicit regression
mutation, not an unmodified-baseline run.

First RED attempt was invalidated by CLT Swift6.4/macOS27 SDK versus Xcode Swift6.2
compiler mismatch and timed out300s. Source was restored in finally. The valid
RED/GREEN uses an explicit existing Xcode26SDK per invocation, with no global SDK
switch, toolchain download, or config edit:

swift test --package-path Packages/HarnessDeskCore --jobs 2 --sdk
/Applications/Xcode.app/Contents/Developer/Platforms/MacOSX.platform/Developer/SDKs/MacOSX26.0.sdk
-Xswiftc -module-cache-path -Xswiftc /tmp/hdesk-discovery-xcode26-module-cache
--filter 'SessionDiscoveryPresentationTests|SessionBrowserDiscoveryTests'

Receipts are under
~/.local/state/harnessdesk-heartbeat/qualification/discovery-diagnostics/:
red-xcode26.log, final-green-xcode26.log, red-green.json. No captures, actual app
launch, GUI/accessibility acceptance, provider action, installed/shared service,
or real actor workflow is established by these tests.
