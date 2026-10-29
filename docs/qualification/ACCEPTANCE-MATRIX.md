# Source-to-acceptance matrix

As of 2026-10-01. Governing requirements: [CLIENT-CONTRACT](../CLIENT-CONTRACT.md),
section 6. Source presence and historical build results are separate from current
end-to-end acceptance. No row below claims full product acceptance.

Current receipt index: [2026-10-01-native-bridge.json](2026-10-01-native-bridge.json).
Earlier build and negative-control evidence is retained in [WORKLOG](../../WORKLOG.md).
Product source is `40d3d9a`; bridge source is unchanged since `4eff3ba`.

| Contract row | Source / implementation | Observed evidence | Remaining acceptance |
|---|---|---|---|
| Native client | Separate Apps/iOS and Apps/macOS targets; SessionBrowserView; TerminalSurface | Earlier unsigned CPU-renderer builds; process-only Mac launch; SwiftTerm test | Current native navigation, keyboard/IME, accessibility and terminal interaction on Mac and simulator/device; GPU path unqualified |
| Session browser | SessionBrowserModel; SessionBrowserDiscovery; ACP host bridge | Actual adapter discovery/replay; isolated final Forge and corrected KCode native model passes | Native UI selection; concurrent multi-harness acceptance; KCode runtime generation remains UNKNOWN |
| Transcript/status | SessionTranscript and reconnect transport | Authenticated replay and native model callbacks | Full UI history/live ordering and deduplication across device lifecycle; inferred-state presentation |
| Prompt/cancel | Negotiated controller ownership and correlated command handling | Original callback allow/reject/cancel/duplicate controls; final Forge evicted retry returns command_result_expired with actor sequence 2143 unchanged | Full prompt/retry/cancel workflow per device/profile; all timeout/stale/wrong-session controls at UI level |
| Questions/approvals | Native forms and exact pending request correlation | Final isolated native model original-question witnesses: Forge 1/1, KCode 1/1; original-tool wire callbacks | Native UI decision paths and full section6 negative-control set; combined-fixture startup cause unresolved |
| Voice | VoiceDraft; on-device SpeechAnalyzer; editable insertion flow | Source compiled in earlier Swift package build | Actual local transcription, explicit submit, locale/model unavailable, denial and interruption on Mac/iPhone; no microphone capture performed |
| Files/preview | WorkspaceFiles; PromptAttachment; bridge files.rs | Descriptor-root traversal/symlink/revision negatives; five focused attachment tests, including count rejection before reads | Native picker, scoped read/write, diff/preview, permission denial and attachment submission workflows on target devices |
| Notifications | NotificationManager; bridge notifications.rs; APNs entitlements and revoke/revalidation | Source/build evidence; minimal payload and routing implementation | Real APNs delivery, correct host/session deep links, revoked/offline/expired behavior and payload inspection; matching profile not yet obtained |
| Continuity | Persisted logical connection identity; host supervisor/replay; separate terminal stream | WebSocket detach/reconnect preserves original callbacks; durable bridge recovery controls | Kill/close/suspend actual client during synthetic task and resume without loss/duplication; real Herdr pane continuity |
| Release quality | Xcode targets and signing configuration | Earlier unsigned builds; signed runtime attempt did not qualify APNs; simulator install/launch commands timed out | Governing 85% coverage floors, independent controls, signed install/device/update/rollback evidence; hosted CI remains separate |

## Current execution boundary

All six qualification fixtures were stopped after the cached stage. Last observed
free storage was 277 MiB; do not infer current headroom from that historical value.
No new builds, installations, model downloads or broad cache cleanup accompany
this documentation update. The combined-fixture failure is retained even though
both isolated reruns passed: isolation and elapsed time both changed.


## Hosted execution dependency (2026-10-01)

A [manual Ubuntu bridge workflow](HOSTED-GATES.md) is prepared but not dispatched.
Standard GitHub-hosted jobs in this private repository consume included plan
quota and can incur charges beyond it; Ubuntu is not automatically free.
Current credentials cannot inspect billing usage, so included headroom and
zero-paid-spend enforcement remain unverified. All new hosted jobs are held.
Apple package/app gates remain pending, and low local disk prevents full local
builds. No funds, billing settings, credential scopes or entitlements changed.


### Superseding authorization and hosted run

Operator explicitly authorized billed standard runners after the hold above.
One Ubuntu bridge job (run36924018021,20minute cap) and one standard macos-26
Apple job (run36924026034,40minute cap) were triggered at source4122b386bd00867a97840d5023115f41ccb7eeb3.
No larger runners, secrets, artifacts or caches. Results are pending; source
workflow creation/dispatch does not establish success. Apple gate includes Swift
package tests and unsigned Mac/iOS simulator builds, excluding real-actor fixture
and UI/device/APNs/launch acceptance. Billing amount remains unavailable through
the current credential; duration/runner evidence will be reported separately.

## Native Virtual Codex synthetic preview (2026-10-02)

The native sidebar now explicitly opens a read-only `Virtual Codex` preview.
Its bundled Jcode/Forge projection comes from reviewed PR1 source2c84eb4.
Synthetic host, native session, pane and virtual UUID are displayed separately.
The model recomputes PR1 UUIDv5 identities, validates provenance/labels, rejects
conflicting registrations and requires an exact five-field binding for lookup.
All mutations are rejected; no bridge, Moshi or genuine Codex route is used.

Four new model tests cover bundled projection identity, labels, disabled actions,
every mismatched identity field, tampering, duplicate registration and wrong
transcript identity. Hosted Apple run37052522843 passed at1f76645:16 reported tests in6 suites,
including all four VirtualCodexTests; opt-in actor test skipped. Unsigned Mac
and iOS simulator builds passed. Actual checkout was PR merge e174cd0.
UI source/build evidence will not prove actual rendered navigation/accessibility
or Moshi header/pane registration. APNs provisioning is outside this stage.

Historical hosted results: Ubuntu36924018021 passed13 bridge tests; Apple36924026034
passed the package suite (12 reported, opt-in actor test skipped) and unsigned
Mac/iOS simulator builds using Xcode26.6. Both checked out merge045b43d from
PR head4122b38. These results predate the Virtual Codex UI changes.


### Dedicated simulator process qualification

Source6a1ea29 adds a manual-label standard macos-26 job,20minute overall cap.
Run37053788968 is queued. It builds an unsigned simulator app, creates a fresh
simulator, installs/launches, checks exact process identity across15seconds, then
terminates only that app and shuts down/deletes its own simulator. Each CLI call
has a bounded timeout. No captures, visual inspection, caches, artifacts, secrets,
APNs signing or physical device gates. No launch success is claimed while queued.


## Corrected simulator process gate passed (2026-10-02)

Run37054891391 at head5b9a9d7 / checkout76b88d5 passed unsigned build, install,
launch and exact-process survival15seconds on iPhone SE3 / iOS26.5. Job179seconds.
Owned app terminate, simulator shutdown and delete each returned0. Receipt:
`docs/qualification/2026-10-02-simulator.json`. Earlier run37053788968 failed
before installation because the selector chose an incompatible iPod; retained
as a harness defect, corrected by exact runtime-supported iPhone selection.
No UI/visual, APNs, live-harness continuity or physical-device acceptance follows
from process survival. No capture or duplicate job was performed.

## Native process restart regression (2026-10-02)

- Fixture compile failure37062402537 atc5d2e3d was not a behavioral regression.
- Ordinary-exit regression37062923433 at1b7335f received event1 instead of2.
- Killed-process regression37063265336 ata48d21e reproduced the same duplicate:
  first Swift client self-SIGKILLs after event1; isolated host completes event2;
  new Swift process receives event1 again. Host reports one prompt and one session.
- Candidate repair persists exact logical connection ID and atomic0600 cursor plus
  applied transcript projection, restores snapshot+subscription without a gap,
  and keeps ownership passive. Hosted GREEN is pending for the candidate.
- This gate uses an isolated protocol fixture, not an actual harness/device or UI.


## Synthetic native client restart GREEN

Run37063735589 atfc32a87 / mergee3c74b0 passed the resumed native client test and
four checkpoint regressions (job74seconds). First client self-SIGKILLs after its
first applied event; isolated host completes event2; second process resumes
after1 and reconstructs ordered event1,event2 with one prompt/session, two
connections, no unexpected request resend and no restored control ownership.
Atomic0600 snapshot tests cover delivery-before-commit and commit-before-ack.
Exact RED/GREEN and scope are in `docs/qualification/2026-10-02-client-restart.json`.
Independent review is requested. Actual harness/device suspend, UI, terminal
continuity and current-source unsigned app builds remain separate open gates.
