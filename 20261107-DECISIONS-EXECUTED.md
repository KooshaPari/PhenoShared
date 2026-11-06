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

## 5C - minimax provider: SOLVED (my earlier conclusion was wrong)

I first called this a harness defect. It was not: I was using the wrong flag.

Working route, verified with a real tool loop (`wc -l /etc/hosts` returned 9,
matching ground truth):

```sh
jcode run --provider-profile minimax-direct --model MiniMax-M3.1-Flash ...
```

Two things are required and both are easy to miss:

1. `--provider-profile` selects the config-declared profile. The `--provider`
   enum does not accept `minimax-direct`.
2. The profile's `env_file` is not auto-loaded on this path, so
   `MINIMAX_DIRECT_API_KEY` must be exported first, or the run fails with
   "MINIMAX_DIRECT_API_KEY not found in environment".

Wrapper installed at `~/bin/minimax-run`, which sources the env file, checks the
key, and execs jcode with the profile. Verified.

Still true: the builtin `--provider minimax` hits `api.minimaxi.com` with
`OPENAI_API_KEY` and 401s. A `[providers.minimax]` config block is ignored for
it, so that lever does nothing.

## 5B - keep the stash: DONE

Stash `dolphin duplicate viewer work, superseded by b3d3b4a3a` retained.

## Verification

52 tests pass on merged `main` across the four browser crates. `clippy -D
warnings` and `cargo fmt` clean.
