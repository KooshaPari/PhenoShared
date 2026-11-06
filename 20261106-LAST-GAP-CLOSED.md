# Last behavioural gap closed (2026-11-06)

PR #728, squash `a68e8d0f1`. 49 tests pass on merged `main`.

## What was left

The previous docket named one substantive gap: a lease expiring **while an
action is running**, rather than before it starts. It was listed as needing a
controllable clock wired into the transport.

## How it is now tested, without sleeping

`ExpiringFence` admits the first command, advances an injected clock past the
lease TTL, then delegates to the real `LeaseGuard`. The pieces are composed the
same way the broker composes them: a clocked `LeaseManager`, a real headless
browser, and the guard installed as the transport fence.

| Step | Outcome |
|---|---|
| single-command action (`eval`), lease valid | succeeds |
| `click` (two commands), clock crosses TTL between them | fails |
| page title after the failed click | unchanged |

The third row is what makes this meaningful: the action reported an error **and**
the refused command never reached the browser.

## Remaining, honestly

1. **Cloud deployment has never run.** Still gated on `jcode account` or an SSH
   host. This is the only item that needs the operator.
2. **Mid-action revocation by another process** is covered as a guard test but
   not composed with a live browser. Same fence, different state transition.
3. **Decision pending:** does `substrate-browser-broker` replace the jcode
   Firefox bridge, run alongside it, or register as a provider under the
   existing protocol?
