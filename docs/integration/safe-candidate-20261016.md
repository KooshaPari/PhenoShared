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
