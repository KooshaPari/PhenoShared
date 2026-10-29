# Retained decision presentation lifecycle

Baseline: integrated PR12 cd7d7023506e26cc5b2cd4eda90faa5503b8d03d, including PR13. Worktree codex/decision-presentation is separate from the unsigned Mac build candidate. Scope is native decision presentation/lifecycle only.

Independent review found two usability gaps: load resets local pending/control state while replay ignores requests without control; and disabling the entire InteractionView also disables expired-request dismissal. takeControl additionally clears the original callback before attempting acquisition.

Caller inventory: SessionTranscriptModel alone drives InteractionView/respond; transcriptEvents also serves RestartFixtureTests. Preserve its existing tuple contract. Add an actor-isolated retained-decision snapshot scoped through existing PendingInteraction session correlation; no new transport protocol or dependency. Models restore original typed IDs/params and delivery markers even without control. Control remains required to answer. Control acquisition/loss no longer erases retained callbacks. Cancelled old observers cannot overwrite a reopened model's state.

Local dismissal only hides a row in that model. It never clears the channel's original callback or no-retry marker. Stop/reopen of the same model remembers that local dismissal; a new model can show the retained unresolved request again. Answers alone are disabled; expired and uncertain local-dismiss actions remain available. Expiration is checked again before transport submission.

Cross-Project Reuse Opportunities: none for this bounded ACP model/view repair. Keep the existing shared Swift package.

## Validation

Four focused deterministic model tests passed: uncertainty across stop/reopen/new model; control-acquire attempt retaining the exact callback; expired local dismissal revealing the next callback without clearing transport uncertainty; and visible pending requests rejecting answer without control. Existing five transport decision tests remain the regression companion. No live actor, device, or capture activity.

Compute: local16GB workstation, max2Swift jobs, warm isolated cache; start only after unsigned Mac build lane releases the slot. No broad builds or process kills.

## Limitations

Channel-local in-memory uncertainty remains the boundary. There is no durable process-restart ledger, automatic reconciliation, or peer application acknowledgment. Local dismissal is presentation only. Tests use the existing deterministic send seam and disconnected history/control attempts; they do not establish successful real control acquisition, actual SwiftUI usability/accessibility, or interrupted live WebSocket behavior.


Command (only after Mac build lane released its slot):

```
swift test --package-path Packages/HarnessDeskCore --jobs 2 \
  -Xswiftc -module-cache-path -Xswiftc /tmp/hdesk-decision-module-cache \
  --filter 'Decision(Presentation|Delivery)Tests'
```

Final result:9tests passed in2suites,0.654seconds; source diff check clean. Build used the currently selected Xcode toolchain/SDK26 and an isolated cloned cache; toolchain changed since the earlier cached qualification. The first mutation invocation did not produce a test receipt, so it was not counted as RED. A subsequent explicit original-behavior mutation cleared load pending, ignored callback replay without control, and cleared channel originals during acquisition:4presentation tests failed with15expectations, exit1. Restore the repair and all9targeted tests passed, exit0. Logs: /tmp/hdesk-presentation-red.log and /tmp/hdesk-presentation-green.log. The mutation is deliberately documented rather than represented as an unmodified-baseline run.

No dossier was found at either exact supplied HarnessDesk product dossier path; this narrow bugfix does not assert program coverage/release acceptance.
