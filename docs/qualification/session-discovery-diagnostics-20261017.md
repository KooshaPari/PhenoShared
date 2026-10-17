# Session discovery diagnostics qualification

Production source subject: **fbecca1793a4f8114063e1780ff06192008f2ede**, branch
`codex/session-discovery-diagnostics`, based on candidateab2eaa2.

Actual Forge passive receipt supports empty listing. Native empty/list presentation
now retains adapter sections and separates empty results, unavailable listing,
and failed discovery with its per-adapter reason. Only browser discovery/model/
presentation and focused tests changed; no transcript/decision transport edits.

## Focused evidence

Three concern tests plus the real-WebSocket refresh/ownership fixture: **4passed,
0failed,0.113s**. Original channel, connection identity, selection and one fixture
prompt survive failed refresh; next successful list clears the failure.

Explicit mutation control: mark a caught discovery error as not failed. The
WebSocket fixture fails two intended state/title assertions (misclassified as
unsupported). Restore repair; all4pass. This is a controlled regression mutation,
not an unmodified-baseline run. First RED attempt hit an unrelated SDK/compiler
mismatch and timed out; it is not counted. The valid control explicitly selects
existing Xcode26SDK per invocation, without global SDK/config changes.

Logs/evaluator command:
`~/.local/state/harnessdesk-heartbeat/qualification/discovery-diagnostics/`
red-xcode26.log, final-green-xcode26.log, red-green.json. SDK path and exact
Swift test command are recorded in red-green.json; maximum2Swift package jobs.
No model prompts or actual actor operations were used by these fixture tests.

## Updated CPU-only app artifact

**PASS**, exit0, **62.14s**, incremental Debug arm64 Mac build,
using existing DerivedData/SourcePackages, shader exclusion and signing disabled.
Exact evaluator command/source and disk guards: `/Users/kooshapari/.local/state/harnessdesk-heartbeat/qualification/macos-fbecca1/build-result.json`.
Xcode build scheduler limited with-jobs2; no separately enforced frontend-count
claim. Existing standard Metal setup failure was not repeated or bypassed.

Preserved app: `/Users/kooshapari/.local/state/harnessdesk-heartbeat/qualification/macos-fbecca1/HarnessDesk.app`

| Artifact | SHA256 |
| --- | --- |
| Main executable debug stub | `dc2084edc1265c4c9db7d9f2f4a104a220545c1ccda7288dc3e7c572ce4cb4ab` |
| Updated compiled debug dylib | `89f8efa64d751a794fb9a3a2a0344cce8308fc5a4ae7cbc4fb954c38f6970b96` |
| Full8-file bundle manifest | `7f3f4b56913120a1b5e0acc164d86988cb9b1e7b53da5d9be23e8aacc10cd697` |

The separate older743543c app remains preserved under managed-state
`qualification/macos-743543c/HarnessDesk.app`, manifest
36782fbee07fd2f433f0732bf975c5e96751bbe3414eb08d85561d65e6d9e863.
Do not equate the unchanged debug stub hash with unchanged compiled app code;
the differing debug dylib identifies the updated code.

Disk guard2GiB and600second deadline did not fire. Actual available bytes before
67812159488, minimum65251270656, after65233080320.
No cleanup or unrelated process termination was performed.

Strict bundle codesign verification **FAILS**: linker ad hoc signature, no sealed
resources/TeamIdentifier. This is not signed/notarized distribution. Build log
contains RegisterWithLaunchServices despite the per-invocation
REGISTER_APP_WITH_LAUNCH_SERVICES=NO value; that attempted suppression is ineffective
for this target/build. Automatic temporary-artifact registration is disclosed;
no app was launched or installed into Applications.

No screenshots, recordings, actual native GUI/keyboard/accessibility acceptance,
paired host workflow, physical device, provider/deployment, shared service, or
model/API-cost acceptance is established here. Shader rendering remains excluded.
Root assigned real installed-adapter/runtime qualification to a separate owner;
this repair branch adds no new-session creation, controller action or live prompt.
