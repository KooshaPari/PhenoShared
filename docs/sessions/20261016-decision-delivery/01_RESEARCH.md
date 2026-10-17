# Original callback delivery repair

Baseline: PR11 `7160d55d43ebb207671fc2344c8e663516a2e48e`, freshly verified remote head, descendant of PR2 safety repair `2d8406f`.

Audit E05 and COMPLETION-PLAN W1 describe native decisions disappearing before transport success. Caller search found only SessionTranscriptModel using JSONRPCClient.respond; AdapterInteractionTests exercises the model. PendingInteraction already verifies sessionId or the original metadata sessionId and preserves typed request IDs. Reuse these contracts, the channel actor, and existing observable native model. No bridge, refresh, prompt-idempotency, or integration changes.

Response submission now verifies original pending method, params, session, and expiration before sending. The actor retains incoming requests while sending and on uncertain failures; repeated/concurrent sends are blocked. A transport success removes the pending request and is labeled submitted, not acknowledged by the actor. The native view retains and disables the uncertain decision and explains host reconciliation.

Cross-Project Reuse Opportunities: none in this bounded fix; state is specific to the existing ACP channel. No extraction or additional dependency.

## Validation

Local macOS, 16GB host; maximum two Swift build jobs. No screenshots, recordings, real actor operations, installs, or deployment. No project CLI exists; used focused Swift package test command:

```
swift test --package-path Packages/HarnessDeskCore --jobs 2 \
  -Xswiftc -module-cache-path -Xswiftc /tmp/hdesk-decision-module-cache \
  --filter DecisionDeliveryTests
```

Warm cache copied with APFS clone from PR11 worktree; inherited absolute PCH paths initially failed. Separate module cache corrected this. Final focused test run: 5 tests passed, covering failed-send retention and uncertain replay protection; exact original callback IDs for permission/form; stale session/reused ID rejection; suspended/concurrent submission; and disconnected preflight retaining a retryable original.

RED: temporarily reintroduced the original eager incomingRequests removal immediately before sending in the repaired path. `failedSendKeepsOriginalAndBlocksUncertainRetry` failed at line32: pending request count was not1. Restored the repair; all4tests passed. This RED is an explicit regression mutation reproducing original behavior, not an unmodified-baseline run. Receipts captured in /tmp/hdesk-decision-red.log and /tmp/hdesk-decision-green.log.

## Limits

Tests inject a deterministic asynchronous response sender, exercising production correlation/state logic without a real WebSocket or actor. Actual interrupted transport, native usability and device acceptance remain open. No response acknowledgment or durable cross-process decision ledger exists: uncertainty is retained/blocked within the channel lifetime and requires checking the host. This patch does not claim process-restart exactly-once delivery or implement automatic reconciliation. Successful WebSocket submission does not prove actor application. Explicit ownership loss/turn completion keeps existing authoritative request-clearing behavior.
