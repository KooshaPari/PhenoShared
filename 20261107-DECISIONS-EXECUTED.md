# Your five decisions, executed (2026-11-06)

Choices were **1A, 2B(desk), 3B+C, 4C, 5B+C**. Status of each.

## 1A - broker as a protocol provider: DONE

PR #736, squash `2f22e6e43`.

`crates/substrate-browser-provider` speaks `BROWSER_PROVIDER_PROTOCOL.md` over
stdio NDJSON: `provider.describe/status`, `session.ensure/close`,
`page.open/snapshot/click/type/wait/screenshot`. A session id **is** its lease id.
Unknown methods return `unsupported_method` instead of killing the loop.

`tests/conformance.rs` runs the protocol's own ten named scenarios against the
real binary over the real transport with a real browser. The document asked for
that suite and never had one.

**Limit:** a harness can only consume this once its provider registry stops being
hardcoded. The Firefox bridge is untouched and real-tab takeover still works.

## 2B - deploy to the desk: BLOCKED, not by us

`desk` is offline. Tailscale reports `last seen 12h ago`, the LAN address
(`192.168.1.159:22`) times out, and `ping 100.96.135.160` gets 100% loss.

Nothing was deployed and nothing was attempted twice. Bring the machine online
and this resumes immediately.

## 3B - 60 minute soak: RUNNING

Restarted on the fixed binary after cancelling an earlier run that predated the
layout fix. 8 processes, 1,500,000 iterations each. Results land when it
finishes.

## 3C - overnight soak: SCHEDULED

`sched_74a8b84f`, fires in 4 hours, runs ~2-3 hours with 8 processes. Report
expected the next morning.

## 4C - crash reaping and layout: DONE

PR #739, squash `d324b83dd`.

- Leases record `owner_pid`; `reap_dead` removes records whose owner is gone.
  Liveness is `kill(pid, 0)`, where **only ESRCH means dead**; EPERM means a live
  process owned by another user and is never reaped. Non-unix assumes alive.
- `Broker::acquire` and `reap_expired` reap before granting.
- The doubled `profiles/profiles/` layout is gone: `<root>/profiles/<principal>`.

## 5C - minimax provider: ATTEMPTED, NOT SOLVED

A `[providers.minimax]` block **already existed** from 2026-11-05 pointing at
`api.minimax.io` with `MINIMAX_DIRECT_API_KEY`. It is ignored: `--provider minimax`
still resolves to `api.minimaxi.com` and authenticates with `OPENAI_API_KEY`,
which returns 401. Adding a second block changed nothing, so it was reverted.

Conclusion: in this build the builtin `minimax` provider cannot be overridden by
config. The working route is the `minimax-direct` profile or the opencode-go
catalog. This is a harness defect, not a configuration gap.

## 5B - keep the stash: DONE

Stash `dolphin duplicate viewer work, superseded by b3d3b4a3a` retained.

## Verification

52 tests pass on merged `main` across the four browser crates. `clippy -D
warnings` and `cargo fmt` clean.
