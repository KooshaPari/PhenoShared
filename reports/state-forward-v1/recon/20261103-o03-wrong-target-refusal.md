# O03 wrong-target refusal — the scope guard REFUSES (2026-11-03)

Obligation: **O03 — wrong target/browser, second launch, changed contract bytes
and missing binding rejected.**

## Result

**The wrong-target half is now measured against the kit's own guard, with no
browser and no operator grant.** 13/13 controls pass; a mutation that removes
the wrong-target check is caught by exactly 2 of them.

## The finding that reframed the task

O03 was filed under "needs a grant" (`recon/obligation-triage-20261029.md`).
That was wrong for this half. The refusal is made by
`public_suite/worker.py::enforce_authorized_scope(task, argv)`, which is a
**pure function of the task and the argv**. It reads no browser, opens no page
and contacts no site.

So the wrong-target decision is testable as code, and leaving it blocked behind
a grant was a planning error rather than a real constraint. It was measured.

## Subject

| Item | Value |
|---|---|
| module | `public_suite/worker.py` |
| worker sha256 | `d85e14cb66c2ccef22aed20583d91f828e6bd1ce4652bfaf2fba274ca6b25582` |
| function | `enforce_authorized_scope(task, argv)` |
| instrument | `scripts/o03_wrong_target_control.py` |
| wrapper | `tests/test_o03_wrong_target_control.py` |

The digest is the value recorded as `worker_sha256` in the consumed 2026-10-28
allowance, so this is the same worker the verified trial ran.

## Controls (13/13)

Refusals, each asserting the guard's own message so a guard that refused for
the wrong reason would not pass:

```
PASS a task outside the granted authority is refused   -- Task login is outside the granted one-task authority
PASS a task whose site host is not the granted host    -- Host evil.example is outside the granted authority
PASS navigation to a wrong TARGET host is refused      -- Navigation to example.com is outside the granted authority
PASS navigation to an attacker lookalike host is refused -- Navigation to httpbin.org.evil.example is outside the granted authority
PASS a command verb outside the granted set is refused -- Command evaluate is outside the granted authority for form
PASS a key press outside the granted digits is refused -- Key press 'Enter' is outside the granted authority for form
PASS a capture verb is refused                         -- Command screenshot is outside the granted authority for form
```

The lookalike case matters: `httpbin.org.evil.example` must not be accepted by
a suffix or substring comparison against the granted host. It is refused.

**Discrimination.** A guard that refused everything would pass all seven
refusals and still be useless, so the six commands the granted task actually
needs must be ACCEPTED:

```
PASS the granted navigation is accepted
PASS an allowed fill is accepted
PASS an allowed check is accepted
PASS an allowed click is accepted
PASS an allowed digit press is accepted
PASS an allowed wait is accepted
```

## Mutation control

The worker was copied to a scratch dir and the wrong-target check was deleted:

```python
if verb == 'open':
    target = urlsplit(argv[1]).hostname
    # MUTATION: the wrong-target check is removed
```

| worker | result |
|---|---|
| unmutated (`d85e14cb…`, the live digest) | **13/13** |
| mutated (no wrong-target check) | **11/13** |

The two failures are exactly the wrong-target cases:

```
FAIL navigation to a wrong TARGET host is refused
FAIL navigation to an attacker lookalike host is refused
```

The other eleven controls still pass, including the six accepts. That split is
the evidence: the mutation broke the property under test and nothing else. A
set that failed uniformly would say only that the module stopped importing.

## What this establishes, and what it does not

**Established:** the kit's scope guard refuses a wrong host, a wrong task, a
wrong verb, a wrong press key and any capture verb, each with its own message,
while accepting every command the granted task needs. The controls
discriminate, proven by mutation.

**Not established, and not claimed:**

- **No browser was launched and no page was opened.** This proves the DECISION
  refuses. It does not prove a running worker is stopped at that boundary.
  That still needs the grant and a live dispatch.
- **CDP target pinning is a different guard.** `select_pinned_target`
  refuses a wrong *page* within an authorized host; it needs a live browser
  with real targets and is not exercised here.
- **Nothing was written to any site.** No site was contacted at all.
- **O03 does not close.** Two of its four named rejections are now measured
  (second-launch by `recon/20261102-o03-refusal-control.md`, wrong-target
  here); "changed contract bytes" and "missing binding" are not, and the
  live-dispatch gap remains open in both.

## Grant status: issued, blocked, expired unused

The operator authorized a fresh single-use grant on 2026-11-03T04:37:12Z
(Q1=A, Q2=A desk, Q3=B three retries, Q4=A, Q5=best of B/C). It was recorded
at `allowance.json` with nonce `161c4bc4452c59dbb5b4d542782884a5`.

**It could not be used.** `desk` is reachable at the network layer — ICMP 3/3
replies at 6.8-18.4 ms — but no command transport is available:

| port | state |
|---|---|
| 22 (ssh) | timeout / filtered |
| 2222 | closed |
| 5985, 5986 (WinRM) | closed |
| 3389 (RDP) | open |

Per the O32 runbook, an SSH handshake timeout is **not** evidence the host is
down, so this is recorded as a transport blocker, not a host failure. Three
retries over ~7 minutes all failed.

No browser was launched, no site was contacted, the grant remains
**unconsumed**, and the attempt is recorded at `dispatch-attempt-1.json`. RDP
was not used to reach around the missing transport: that would mean
authenticating to the operator's interactive desktop to run a qualification
task, which is not what the authorization covers.

The block is external and the useful result above did not depend on it.


## Does the RUNNING worker reach the guard? (yes, measured)

The section above proves a function refuses. It does not show that the
worker's own execution path reaches it, or that a refusal stops the work before
anything external runs. `scripts/o03_worker_reaches_guard.py` closes that with
the kit's real `worker.act()` coroutine, a REAL broker lease and a real run
directory, against a stub adapter binary that records its argv and opens no
socket. No browser, no CDP, no HTTP.

Measured on `desk` against the live kit, 2/2:

```
PASS the running worker refuses a wrong target
     raised RuntimeError: Host example.com is outside the granted authority
     adapter argv log: ''            <- nothing external was started
PASS the same harness reaches the adapter for the granted target
     adapter invoked with:
     --session public-run --cdp ws://stub.invalid/devtools --pin-tab
     --executable-path /bin/true --json open https://httpbin.org/forms/post
```

Both halves are load-bearing. Without the second, the first would also be
satisfied by a worker that crashed on start.

**A defect in the first version of this harness, recorded because it is the
same class of error the audit keeps finding:** the stub writes to `$STUB_LOG`,
and the harness never exported that variable. The log therefore stayed empty
for BOTH cases, so the wrong-target control passed for the wrong reason --
nothing was recorded because nothing was recorded, not because nothing ran.
The second control caught it. The variable is now exported before the run, and
the harness reports the actual argv it observed.

## What this still is not

The adapter is a **stub**. A real browser was never launched under this
harness, so this does not show that a Chrome process is started, attached, or
stopped. It shows that the worker's own code reaches the guard, that a refusal
happens before the adapter is spawned, and that a permitted command does reach
the spawn.

The full live dispatch -- real Chrome, real `agent-browser` adapter, real
verification -- remains undone. The operator's 2026-11-03 grant (Q1=A) is
issued and still **unconsumed**, and the transport that blocked attempts 1 and
2 has since been restored (port 22 is open; kit digests re-verified as
`d85e14cb` worker / `33e2ebf2` broker).


## The LIVE dispatch: a real browser, a real worker, a refused target

The gap the earlier sections left was the browser. `scripts/o03_live_dispatch.py`
closes it. On `desk`, against the live kit, **7/7**:

```
PASS profile registered in the real broker
PASS a write lease was acquired  -- lease 90560a2f
PASS the live worker exited non-zero  -- exit 1 in 3.9s:
     RuntimeError: Host example.com is outside the granted authority
PASS the refusal names the granted authority
PASS no adapter command was spawned  -- cli-events.jsonl is absent
PASS the refused host never appears in Chrome's own log  -- 3637 bytes
PASS a real browser was actually launched  -- runtime.json present
```

What actually happened: a real profile was registered in the kit's real broker,
a real write lease acquired, a real run directory written, and the kit's real
`worker.py --run-dir` run as its own process. The worker launched a real
headless Chrome at `about:blank`, reached CDP readiness, attached a pinned
target, and then refused the wrong-target `open` **before spawning the adapter**.

The absence of navigation is proved positively, not by silence: the worker
appends to `cli-events.jsonl` for every adapter command it spawns, and that file
is absent. Chrome's own log is 3637 bytes and contains no occurrence of the
refused host.

Two substitutions are disclosed rather than hidden:

1. **The supervisor is a stub.** `worker.checkpoint()` blocks until a supervisor
   writes `ack-<stage>.json`, and the real supervisor is `run.py`. The stub acks
   **without running the kit verifier**, because the subject here is the guard's
   refusal at `act()`, not the verifier (qualified separately by 27 controls).
2. **`run.py`'s faults, cgroup containment and memory accounting are not
   exercised** by this dispatch.

A defect found on the way, worth recording because it is the same class as the
others: the first two attempts died at `ValueError: Expected UUID hex run
identity` because the run directory was named `run`. `bus_endpoint` requires the
run name to be a UUID hex, so the run directory name is part of the worker's
contract, not a free choice.

## O03 status after this

| half | state |
|---|---|
| second launch (account lock) | decision-level proven, 8 controls, mutation-caught |
| wrong target (scope guard) | decision-level proven, 13 controls, mutation-caught |
| worker reaches the guard | proven, 2 controls, real lease, stub adapter |
| **live dispatch refuses** | **proven, 7 controls, real Chrome + real worker** |
| changed contract bytes | **not measured** |
| missing binding | **not measured** |

O03 stays **open** on the last two named rejections. Everything about the
wrong-target and second-launch refusals is now measured against the live kit,
including a live browser.
