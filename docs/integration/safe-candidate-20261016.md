# Safe integration candidate, 2026-10-16 Pacific

This isolated source candidate composes the open product branches without merging
remote PRs, rewriting history, installing software, or starting shared services.
It is not runtime, device, provider, coverage, signing, or release acceptance.

## Composition

| Source | Retained source head | Method |
| --- | --- | --- |
| PR2 native and bridge safety | 2d8406f | Exact ancestor through PR11 |
| PR11 nondestructive session refresh | 7160d55 | Candidate starting point |
| PR4 session context | c36a8f6 | Ordinary merge |
| PR6 graceful shutdown | 4c1fc6f | Ordinary merge |
| PR10 clean Access ingress | 4a77df1 | Ordinary merge |
| PR5 web contract and PR7 preview shell | 6f1dce0 / 7c08db0 | Ordinary merge of PR7 |
| PR9 LaunchAgent packaging | f0fe741 | Replay packaging-only commits |

PR9 originally targets superseded PR8. Packaging commits 0c899c8, 7e7e689,
and f0fe741 were replayed additively as 8512813, 1d12760, and 1408707.
Their packaging subtree is byte-identical to PR9. Old Access head 2e69dcc is
not an ancestor of this candidate. PR8 and PR9 remain untouched remotely.

All source merges were textually conflict-free. Integrated compilation exposed a
new PR2 test helper missing shutdown/access fields from sibling branches; the
helper now supplies those two fields without changing test assertions. PR2 files.rs is byte-identical to 2d8406f;
its regression tests retain all assertions, with only shutdown/access constructor
fields added. PR11 browser source differs only by PR4's hostID argument.
The web subtree remains the existing authenticated disconnected preview shell.
No functionality beyond the existing branches is claimed.

## Qualification

- git diff --check from PR11: PASS.
- Packaging unittest discovery: 6 tests, PASS (0.463s).
- Integrated Rust bridge gate: compilation PASS after test-helper constructor integration.
  Initial full gate RED, 26 passed / 1 failed (7.72s), because the lifecycle test
  expected all connections to its released ephemeral address to fail. Focused
  unchanged rerun PASS (0.07s). The original successful peer identity was not
  captured; concurrent port reuse is an inference, not a proven original cause.
- Listener release probe now checks AddrInUse while the original listener owns the
  address, then requires successful same-address rebind after shutdown. A negative
  control demonstrates a different replacement listener can accept TCP after the
  bridge closes; connectivity alone cannot identify the original listener owner.
  No production lifecycle code changed. Focused release probe PASS (0.08s).
- Final full integrated Rust gate: 27 passed, 0 failed, 0 ignored (2.13s),
  cargo test --locked --manifest-path bridge/Cargo.toml -j 2.
- Source safety controls: files.rs exactly matches PR2; all four file-safety tests
  pass in the integrated Rust gate, including concurrent writers and environment
  isolation. Access and replay/wire tests also pass in that gate.
- Native integrated build and new decision reliability: separate owner, pending.
- Actual installed Mac/iPhone and bridge/Tunnel/provider acceptance: pending.

No screenshot, recording, device action, global configuration change, daemon
installation/start, deployment, or remote PR merge was performed.

## Additive decision/read-only integration, 2026-10-16 Pacific

PR13 head 7a32878d777c19b9b54c6aca520d6e4e49fc479d (decision delivery,
including a2b2f84) and PR14 head cae792baf21f722b352ad81d377e2c2a7159c748
(read-only authorization, based on cc8207d) are retained as exact ancestors by
ordinary merges 511893b and 399b1d9. Source merges were conflict-free. No new
feature repair was added by this integration.

PR2 safety files.rs remains byte-identical to 2d8406f; its regression assertions
are retained. Web/packaging subtrees remain byte-identical to 7c08db0/f0fe741.
PR8 superseded Access head 2e69dcc remains excluded from ancestry.

Newly affected combined Rust checks, max two build jobs:
- readonly: 3 passed, 0 failed (0.49s).
- native ACP: 2 passed, 0 failed (0.15s).
- native control policy: 1 passed, 0 failed (0.01s).
- lifecycle: 2 passed, 0 failed (0.08s).

Combined Swift decision (5) and refresh (1) fixtures: 6 passed in 2 suites,
0 failures (0.312s). Built the combined Swift package using at most two jobs,
with a separate relocated module cache. This is package/model/real-WebSocket
fixture evidence, not an app build or native UI acceptance.

Command: swift test --package-path Packages/HarnessDeskCore --jobs 2
-Xswiftc -module-cache-path -Xswiftc /tmp/hdesk-integrated-module-cache
--filter 'DecisionDeliveryTests|SessionBrowserDiscoveryTests'.

Receipts: /tmp/hdesk-pr12-combined-swift.log, /tmp/hdesk-pr12-readonly.log,
/tmp/hdesk-pr12-native-acp.log, /tmp/hdesk-pr12-native-policy.log,
and /tmp/hdesk-pr12-lifecycle.log.
Actual app/device/provider acceptance remains pending. The separate Pages
configuration owner retains all deployed-preview work; this source integration
changes no deployment, shared service, device, or configuration.
