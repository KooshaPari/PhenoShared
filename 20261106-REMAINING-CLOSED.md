# Remaining risks closed (2026-11-06)

Two follow-ups to #654 and #655, both merged and verified on `main`.

| PR | Squash | What |
|---|---|---|
| #657 | `38b96745c` | Cross-process soak harness for lease authority |
| #658 | `1e663660c` | Per-command lease fence and per-principal viewer tokens |

47 tests pass on merged `main` across `substrate-browser`,
`substrate-browser-cdp` and `substrate-browser-broker`. `clippy -D warnings` and
`cargo fmt --check` clean.

## Soak result (was an asserted claim, now measured)

8 worker processes, one state directory, one profile, TTL tight enough to force
expiry races. 68 seconds wall.

| Metric | Value |
|---|---|
| holds recorded | 2301 |
| distinct holders | 8 |
| valid at end of hold | 2299 |
| expired mid-hold | 2 |
| fence duplicates | 0 |
| overlapping holds whose fences were both valid | 0 |
| generations | 1 |
| unexpired leases left after revoke | 0 |

A second profile with a 60ms hold and a 25ms TTL invalidated every hold. That is
expiry enforcement working, not a failure.

## Per-command fencing

`substrate-browser-cdp` exposes a `FenceCheck` trait. `Cdp` evaluates it
immediately before writing every frame, and the broker installs its lease guard
as that fence. An action that spans several CDP commands (a click is a resolve
plus a call, for example) can no longer outlive the lease between commands.

## Per-principal viewer tokens

`ViewerConfig::principal_tokens`. When non-empty, each token sees only its own
principal. Listings filter by principal; a cross-principal lease returns 404
rather than 403, so a caller cannot learn that another principal's lease exists.
`brokerd --principal-tokens` reads `<PRINCIPAL>_BROKER_TOKEN` and refuses to
start if none are set.

## Still open

1. **Cloud deployment has never run.** `deploy/browser-broker/` needs a host.
   Gated on `jcode account` or an SSH target.
2. **No test expires a lease strictly between two commands of one action.** That
   window is not deterministically reachable; the fence is proven at the
   transport unit level and by the broker wiring.
3. **Decision pending:** does `substrate-browser-broker` replace the jcode
   Firefox bridge, run alongside it, or feed it as a provider?

## Note

A stopped worker wrote a second, duplicate implementation of the viewer auth
after commit `b3d3b4a3a`. It was stashed as
`dolphin duplicate viewer work, superseded by b3d3b4a3a` rather than discarded.
It can be dropped with `git stash drop` once confirmed unnecessary.
