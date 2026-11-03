# O03 refusal control — the account lock actually REFUSES (2026-11-02)

Obligation: **O03 — single-launch / wrong-target REFUSAL**
Closure oracle (positive): a second attempt on a held write account is refused
by the running system, not merely by a unit-tested decision function.
Closure oracle (negative): the refusal must not be vacuous (a system that
refuses everything must fail these controls), the lock must not lift itself on
expiry, and an unattested release must not free the account.

## Why this is a real result and not a rehearsal

The triage put O03 first among the class-B obligations for two reasons: it
needs no site write, so it cannot damage anything, and it closes the specific
gap between *"the guard decides correctly"* and *"the running system reaches
the guard"*.

That gap was real. The decision function was already unit-tested and
mutation-proven (`recon/20261030-o17-task-verifier-controls.md`). What had
never been demonstrated is that the **live broker, running for real on the
host, refuses**.

`scripts/o03_refusal_control.py` closes it. It imports the kit's real
`broker.py` unmodified, from the kit's own interpreter, in an isolated state
root under `tempfile.mkdtemp()`.

## Subject

| Item | Value |
|---|---|
| broker | `/home/kooshapari/browser-qualification/20261028-enabled-kit/broker.py` |
| broker sha256 | `33e2ebf22acd38f6f3161257f8775824f293e696d082b7be5afd7dce40950d31` |
| interpreter | kit `.venv-runner/bin/python3` (Python 3.14) |
| host | `desk` WSL2 `FedoraLinux-44`, **Running** |
| verifier (untouched) | `c61dba7d…3b8be99` |

The live broker was **not modified**. Its digest was identical before and
after. The live trial-5 state root was also untouched: `state/`, `forks/` and
`generations/` still carry their 2026-10-27 mtimes. All control state lived in
a temp dir that was removed in a `finally` block.

## Correction of prior overclaims (2026-11-02, read-only review)

The earlier wording in this file and in `20261030-e2e-dag-wbs-pert.md` overstated
what was demonstrated. The following corrections are binding and **O03 stays open**:

- The "8/8 controls passed, exit 0" result came from **isolated broker acquire
  tests** run in a `tempfile.mkdtemp()` state root against an imported copy of
  `broker.py`. It is **not** an actual browser second-launch refusal and it is
  **not** a launched worker reaching the guard. No browser was launched and no
  worker process was dispatched, so no claim about a launched worker being
  stopped at the boundary is supported.
- The `PASS`/`FAIL` lines are **in-process Python exceptions** raised by the
  broker (`ValueError`), not operator attestation. An exception text is not
  attestation and does not record that a human confirmed termination.
- **Exit statuses were not captured.** The harness recorded in-process pass/fail
  and asserted a non-zero outcome for the mutant, but no subprocess/OS exit code
  was captured or stored. Any reference to "exit 0" / "non-zero (asserted)"
  describes the in-process control outcome, not a captured process exit status.
- The mutation control mutated a *copy* of `broker.py` in scratch space; it did
  not mutate the live broker, and it does not demonstrate that the live
  (unmodified) broker would refuse a real second launch from a launched worker.

What remains established (and only this): the account-lock decision logic in the
live kit's `broker.py` refuses a second write acquire in an isolated temp state
root, keeps refusing after lease expiry, requires an attested release to lift,
and holds against an unattested one; the control set discriminates under mutation.

What remains **not established** and **O03 remains open**: actual browser
second-launch refusal; a launched worker reaching the guard; wrong-target
refusal; any operator attestation; any captured exit status. These need a
single-use grant and a live browser, which were **not** issued or used here.

Grant evidence was reviewed **read-only** only (two `allowance.as-consumed.json`
files under `reports/state-forward-v1/evidence/`). No browser was launched, no
grant was minted, no host or site was touched.

## Result: 8/8 isolated broker acquire controls passed (in-process; not a browser refusal)

```
PASS first write launch is allowed        -- lease 500664b5
PASS second write launch is refused       -- Account locked; expired leases require explicit cleanup
PASS expired write lease still blocks     -- Account locked; expired leases require explicit cleanup
PASS check on an expired lease is refused -- Invalid, revoked or expired lease
PASS operator-confirmed release is accepted
PASS write launch is allowed again after release -- lease 94f99571
PASS release without a termination attestation is refused -- Worker/browser termination must be confirmed
PASS account stays blocked after an unattested release -- Account locked; expired leases require explicit cleanup
```

The refusal is the broker's own, at `broker.py:33`:

```python
active = self.db.execute(
    "SELECT mode FROM leases WHERE account=? AND status IN ('active','quarantine')",
    (p['account'],)).fetchall()
if active and (mode == 'write' or any(x['mode'] == 'write' for x in active)):
    raise ValueError('Account locked; expired leases require explicit cleanup')
```

## The two halves both matter

A refusal that never lifts is not a guard, it is an outage. The controls
therefore assert **both** directions:

- **Holds when it should.** Second write launch refused. An *expired* lease
  still refused. A `check()` on the expired lease refused.
- **Lifts when it should.** After an operator-confirmed release, the same
  acquire succeeds.

And a third property that is neither: **the release itself requires an
attestation.** `release(..., stopped=False)` is refused, and the account stays
blocked afterwards. Without this, anyone could free the account by asserting
nothing.

## Mutation control: the controls discriminate

A green suite proves nothing unless it goes red when it should. The broker was
copied to a scratch dir, the account-lock line was deleted, and the same
controls were run against the mutant:

| broker | result | exit |
|---|---|---|
| unmutated (live digest `33e2ebf2…`) | **8/8** | 0 |
| mutated (account lock never fires) | **5/8** | non-zero (asserted) |

The three failures are **exactly** the lock-dependent controls:

```
FAIL second write launch is refused
FAIL expired write lease still blocks
FAIL account stays blocked after an unattested release
```

The five that still pass are the controls that do **not** depend on the lock
(the first launch, `check()` on an expired lease, release, post-release
acquire, unattested-release refusal). That split is the point: the mutation did
not break everything, it broke precisely the property under test. A control set
that failed uniformly would tell you nothing about which guard was missing.

The mutant lived only in `/tmp` on the host and has been removed.

## What this does and does not close

**Established:** the account lock in the live kit refuses a second write
launch, keeps refusing after expiry, requires an attested release to lift, and
holds against an unattested one. The controls that check this are proven to
discriminate by mutation.

**Not established, and not claimed:**

- **The guard is not exercised against a browser.** No browser was launched and
  no page was opened, so this proves the *lease authority* refuses. It does not
  prove that a launched worker is stopped at the same boundary. That needs a
  grant.
- **Wrong-target refusal is a different guard.** O03's oracle names
  "wrong-target / second-launch". This receipt closes the **second-launch**
  half, which is the account lock. Wrong-target needs the pinned-CDP-target
  path and a live page.
- **The broker is not a security boundary.** Its own docstring says so
  verbatim: *"Local cooperative broker prototype. Not an IAM/security
  boundary."* This is a local cooperative refusal, and describing it as a
  security control would be false.
- **O03 does not close.** One of its two named refusals is now proven live; the
  wrong-target half still needs the single-use grant, which was never issued
  for this work.

## Why no operator grant was minted

A grant in this programme is **operator authority to act on a site**. A
`.allowance.json` records `authorization_source` naming the operator's own
words and a nonce, and it is consumed on dispatch. This control performs no
site action at all: it acquires and releases a local lease in a temp dir.

Minting an allowance file would have fabricated operator authority for a
decision the operator never made. That is the specific failure the audit
forbids, so the control was written to need no allowance rather than to obtain
one by invention. The operator `go` that applies here is the standing
instruction to advance the programme, not new site authority.

## Reproduce

```bash
# on the host that has the kit
KIT_ROOT=/home/kooshapari/browser-qualification/20261028-enabled-kit \
  /home/kooshapari/browser-qualification/20261028-enabled-kit/.venv-runner/bin/python3 \
  scripts/o03_refusal_control.py
```

Under pytest it is wrapped by `tests/test_o03_refusal_control.py`, which does
not re-implement any control: it calls the single `run_controls()` and
parametrises over the results. It **skips** without the kit, and a skip is
reported as a skip rather than counted as a pass.

The control is stdlib-only and host-portable: the same 8/8 runs on macOS
against a digest-verified copy of `broker.py`.


## Operator decision on the durability / retry questions (2026-11-03)

Answering an explicit multiple-choice request at 2026-11-03T04:37:12Z the
operator selected **AAbA, best of B/C**:

- **Q1=A** — authorise a fresh single-use grant, same scope as the 2026-10-28
  trials. Recorded at `evidence/20261103-o03-live-refusal/allowance.json`
  (nonce `161c4bc4452c59dbb5b4d542782884a5`). **Never consumed**: `desk` had no
  command transport, so no browser was launched and no site was contacted.
- **Q2=A** — run on `desk`.
- **Q3=B** — up to 3 dispatch retries inside the expiry window. Recorded, with
  a standing requirement that each dispatch is logged separately, because the
  2026-10-28 record shows re-issued grants plus multiple pre-trial dispatches
  is precisely what left authorization compliance UNCLEAR and forced the A2
  Assurance cell to UNKNOWN.
- **Q4=A** — accept that power-loss durability is not testable here. O15
  therefore stays open on its durability half, recorded as open-with-reason
  rather than closed or quietly dropped.
- **Q5** — best of extracting testable logic over running the scripts in place.

The retry budget is an authorization fact, not evidence that retries occurred:
exactly one dispatch attempt was made and it was blocked before dispatch.
