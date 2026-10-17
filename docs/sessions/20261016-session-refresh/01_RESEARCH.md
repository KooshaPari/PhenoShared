# Session catalog refresh continuity

Scope: source finding E02 in the 2026-10-16 engineering completeness audit.
Baseline: PR2 commit 2d8406f5c9fe6196699947100059be2712aa9da7.
Compute placement: local, focused Swift package tests, two build jobs; no GPU,
install, deployment, screenshots, or shared service changes.

The native Refresh button calls SessionBrowserModel.connect(). That method
previously called closeConnections(), forgot logical ACP identities, and sent
acp/close, which the bridge routes to child termination. Discovery also created
a new channel each time it listed an already-open adapter.

The repair routes an unchanged paired origin and token to catalog refresh.
Relisting uses the existing initialized adapter channel, retains selection and
identity, and publishes the new catalog after discovery completes. A failed
list reports its issue without closing that channel. A socket that fails its
initial initialization is detached locally; its bridge connection identity
remains owned by the browser for explicit disconnect cleanup.

This is a repository-local lifecycle change. No cross-project extraction or
migration is needed. External docs-5 product paths were checked; no HarnessDesk
dossier was found. The client contract's ACP and host-control separation still
applies. Explicit disconnect, switching host/token, automatic transport recovery,
bridge restart, and real harness actor lifetime are outside this repair.

The regression uses the production JSONRPCClient against a bounded stdlib
loopback WebSocket fixture. It checks one open/initialize/attachment, no child
close request, stable selection/channel/identity, a catalog failure and recovery,
and completion of a request pending on the original connection across relisting.
This is deterministic protocol coverage, not live adapter/device acceptance.

## Focused verification

On 2026-10-16 Pacific, the corrected fixture produced a clean RED against the
unchanged baseline source: one test failed with four expectations (channel
replacement, three opens, three initializations, three socket attachments).
After restoring the candidate, the same focused command passed one test with
zero failures (0.675 seconds test runtime):

`swift test --package-path Packages/HarnessDeskCore --jobs 2 --filter SessionBrowserDiscoveryTests`

The cold dependency compile and initial fixture fixes are not acceptance
receipts. The final RED had no fixture protocol errors. `git diff --check` and
Python fixture syntax compilation also passed. No whole-suite, live actor,
signed app, device, UI, or coverage gate is claimed by this bounded repair.
