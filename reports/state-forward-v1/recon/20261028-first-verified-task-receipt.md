# Receipt: first verified public task (form / httpbin) — 2026-10-28

**Verdict: VERIFIED.** The first product-bearing task in this program completed
and was independently verified against a real public site.

This is the first time a task in this program has reached
`status: verified`. Every previous run in the remote's history
(`result.json` under `20261011-0143-agent-browser/`) is `status: failed`.

## The authorized trial

| Item | Value |
|---|---|
| Operator authorization | "go" at 2026-10-28T04:55:57Z, accepting the recommendation given at 2026-10-28T04:03Z |
| Task | `form` @ `https://httpbin.org/forms/post` |
| Candidate | `agent-browser` 0.38.2 (deterministic CLI replay) |
| Repeats | 1 |
| Grant nonce | `69c4a8e4291acdf2e32cdb05abb1d1cb` |
| Grant limit | 1, `consumed: true` at `2026-10-28T05:51:35.515566+00:00` |
| Grant expiry | `2026-10-28T06:16:23.029072Z` |
| Run id | `c78c35c6b34941828e0b39610363e855` |
| Remote root | `/home/kooshapari/browser-qualification/20261028-enabled-kit` |
| Evidence | `reports/state-forward-v1/evidence/20261028-trial5-form-agent-browser/` |

## The verified result

From the harness's own `result.json` (sha256 `36b9c141...`):

```
status                        verified
verified                      true
ui_verified                   true
attempted                     true
cleanup_confirmed             true
wall_s                        41.91668849800044
memory_qualified              true
ram_p95_mib                   241.99609375
ram_peak_mib                  373.41796825
containment_membership_verified  true
browser_version               Chrome/145.0.7632.6
model                         null
```

Both checkpoints verified strictly:

- `setup` — `verified: true`, `strict_verified: true`
- `echo` — `verified: true`, `strict_verified: true`

The independent verifier (`verifier.py`, a separate process outside the
worker's cgroup) read the live page at `https://httpbin.org/post` and observed:

```json
{
  "comments": "Public benchmark only",
  "custemail": "bench@example.test",
  "custname": "Benchmark User",
  "custtel": "5550101234",
  "delivery": "18:30",
  "size": "medium",
  "topping": ["cheese", "mushroom"]
}
```

Every field matches `tasks.json` `expected` exactly. The verifier never
consumed a worker success flag; it read the site and compared.

## Containment, correlation and cleanup

- Pinned target observed by the verifier:
  `ED967DFB64EF477364F1D811391DE7E6`, `pinned: true`,
  session `public-c78c35c6b34941828e0b39610363e855`
  (`target-correlation.json`).
- Worker and Chrome were both inside the run's systemd cgroup
  `/user.slice/user-1000.slice/user@1000.service/app.slice/public-bench-c78c35c6b34941828e0b39610363e855.service`
  (pids 286153 and 286156, `membership-evidence.json`).
- `browser-clean-shutdown.json`: `{"confirmed": true}`.
- The browser was launched with the sandbox enabled and as an unprivileged
  user; `sandbox_disabled: false`.

## What had to be fixed, and why each fix was necessary

The trial took five dispatches. Every dispatch before the last one failed
for a reason that was found, diagnosed and fixed at the source. **No site
action completed under any of the first four grants** — the first four
grants were each consumed by a dispatch that never produced a verified task,
and each re-issued grant records the superseded nonce.

### 1. The harness was locked down to attach-only

The remote kit's `worker.py` contained three hard guards:

```python
if task['id'] != 'login': raise RuntimeError('Qualification limited to login')
if argv[0] not in ('open','fill','click','wait'): raise RuntimeError('Capture and other commands prohibited')
raise RuntimeError('Attach-only diagnostic complete; no site actions authorized')
```

These are the reason the 2026-10-17 run had "passed" while doing nothing:
it was obeying its grant. The 2026-10-28 grant permits site actions, so the
guards were lifted — but **replaced, not merely removed**, with a positively
checked scope guard (`enforce_authorized_scope`) that permits exactly one
task id, one host, a fixed verb set, and a fixed key set. It is strictly
narrower than the blanket allowlist it replaced.

### 2. The 30 s CDP readiness budget was too tight under load

The first dispatch failed with `TimeoutError: Chrome CDP readiness`. Chrome
had in fact started (`DevTools listening on ws://127.0.0.1:33659`, and
`DevToolsActivePort` was written) — but at 30.3 s against a hardcoded 30 s
deadline. The remote was at load average 30.43 on 16 cores due to an
unrelated concurrent Rust build (`kcode-run2`). Measured in isolation, Chrome
is ready in 0.2–0.6 s. All 10 pre-existing runs in the remote's history are
also `failed`, consistent with the same too-tight budget.

Fixed by making the budget configurable (`cdp_readiness_timeout_s`,
default 180 s). The task's own wall timeout still bounds the run.

### 3. agent-browser could not find a browser

The second dispatch failed at the pinned attach with:

```
Chrome not found. Checked:
  - agent-browser cache: .../.agent-browser/browsers
  - System Chrome installations
  - Puppeteer browser cache
  - Playwright browser cache
Run `agent-browser install` to download Chrome, or use --executable-path.
```

The CLI was never told about the pinned Chrome. Fixed by passing
`--executable-path <browser_executable>` at both agent-browser invocation
sites, and by adding `browser_executable` to the runtime dict. Verified in
isolation: without the flag the same error appears; with it, the call
succeeds (`rc=0`).

### 4. `<input type="time">` rejected programmatic value assignment

The third and fourth dispatches completed the full navigation, fill, submit
and reached `https://httpbin.org/post` — but the independent verifier
rejected the result:

```
AssertionError: Wrong echoed field delivery
```

The echoed form showed `delivery: ""`. The field is
`<input type="time" min="11:00" max="21:00" step="900" name="delivery">`.

Measured, from a clean state:

| Interaction | Result |
|---|---|
| `fill '[name="delivery"]' '18:30'` | `rc=0` but DOM value stays `""` |
| `type '[name="delivery"]' '18:30'` | `rc=0` but DOM value stays `""` |
| `type` with `1830`, `06:30PM`, `6:30PM`, `18:30:00` | `rc=0` but DOM value stays `""` |
| `keyboard type` / `keyboard inserttext` | `rc=0` but DOM value stays `""` |
| `press '1'` | DOM value `""` (hour segment still parsing) |
| `press '8'` | DOM value `""` |
| `press '3'` | DOM value `18:03` |
| `press '0'` | DOM value `18:30` |
| `press '1830'` (one command, four digits) | `rc=0` but DOM value stays `""` |
| `set value` / `set` | `rc=1` |

**Two independent traps, both measured:**

1. A `type=time` control rejects a *programmatic* value assignment. `fill`
   and `type` both report success while leaving the control empty — a
   silent-failure mode that would have been easy to misread as a harness bug.
2. A `type=time` control consumes its **first two keystrokes** while parsing
   the hour segment, and `press` sends one key per command. So the digits
   must be pressed **one per command**: `press '1'`, `press '8'`, `press '3'`,
   `press '0'`. A single `press '1830'` is a no-op.

Fixed by driving the field with four separate single-digit `press` commands.
`fill` and `type` are not used for this field.

## Negative controls on the scope guard

The scope guard was tested before deployment, with strict reason matching
so that an accidental `NameError` could not masquerade as a pass. 12/12
cases behaved as specified: 4 allow-cases (the exact verbs the task needs,
including `press '1'` and `press '0'`) and 8 reject-cases (wrong task,
wrong host, `get`, `eval`, `screenshot`, `type`, `hover`, `press Enter`,
`press '9'`, `press '1830'`). An earlier draft that allowed the bare verb
`press` was caught by this test and tightened to an explicit key allowlist
before any deployment.

## What this does and does not establish

**Establishes:**

- A real, allowed, public task was executed end-to-end by a pinned local
  browser, and its result was independently verified against the live site.
- The verification path is genuinely independent: a separate process,
  outside the worker's cgroup, reading the pinned target, comparing against
  the expected values, and never reading a worker success flag.
- Containment, target correlation, cgroup membership and clean shutdown are
  all evidenced.
- The scope guard keeps the run inside the granted authority, and the
  authority is recorded as a consumed single-use grant.

**Does NOT establish (explicitly not claimed):**

- **Repeatability.** One trial. The harness's own expectation is 3 repeats
  per task per candidate (`EXPECTED-RESULTS.csv`); the `repeats=3` column is
  still empty.
- **Any other task.** `todos`, `login`, `dynamic` and `file_iframe` are
  unrun. `todos` is known to carry a requirement conflict (the TodoMVC
  bundle is in-memory, so persistence cannot pass as written). `login`
  involves a demo account and a deliberately wrong password.
- **Any autonomous adapter.** `agent-browser` is a deterministic CLI replay.
  `browser-use` and `skyvern` are `enabled: false` and require a local
  model endpoint; the loopback endpoint at `127.0.0.1:11434` is down.
- **Challenge handling.** `challenge_handling: "not established by these
  test hosts"`.
- **Fault tolerance.** The crash / expired-lease / profile-fork fault suite
  was not run.
- **A durable artifact contract.** The evidence set exists and is hashed,
  but no durable-output policy (atomic publish, provenance, size and
  destination policy) is implemented yet.

## The code that ran

`evidence/20261028-trial5-form-agent-browser/worker.as-run.py`
sha256 `d85e14cb66c2ccef22aed20583d91f828e6bd1ce4652bfaf2fba274ca6b25582` —
identical to the `worker_sha256` recorded in the consumed grant.

The deployed kit root is
`/home/kooshapari/browser-qualification/20261028-enabled-kit`, which is a
copy of the hardened remote kit with **only** `public_suite/worker.py`
changed. Every other file is byte-identical to the hardened original:

| File | sha256 |
|---|---|
| `run.py` | `0cb7aedf9eea44aba07e1dead7a3e28e4d893f5ff35b6d2b701f897771662a20` |
| `verifier.py` | `c61dba7d61419c8a2fb88e61b6ee0fdf13bc2cd1177de663ac0d6c5603b8be99` |
| `tasks.json` | `99697f5d9ac68e73ef30df99817aced3023b3c45407b65daed2f6f5a9d4bba21` |
| `config.json` | `f8e8e48c04c15fa0c7bd6bd6ab555c33bd191b8564c48340d4385e3ef1f1b17a` |

The hardened original (`worker.py` sha256
`201047b94dbe8dc7628835170e783ad2dd10735a1c127dcb720cb4563cc14650`) is a
superset of the 2026-10-09 canonical archive: it adds failure observation,
containment-membership evidence, and cgroup accounting-error handling, on top
of the attach-only lockdown. It was kept as the base rather than reverting to
the archive, so no hardening was lost.

## Environment facts observed

- Remote: `desk` (Windows 11 host, WSL2 Fedora 44), 16 cores, 23 GB RAM.
  `cachyos`, `kooshapari-desk-1` and `kooshapari-desk-2` all time out on
  port 22.
- Chrome for Testing 145.0.7632.6 and agent-browser 0.38.2 are present on
  the remote; both are executed from explicit pinned paths.
- The remote was under heavy unrelated load (load average 30.43, 16 `rustc`
  processes) during this work. That load, not the harness, caused failure 2.

## Not established by this receipt

- That any of the three prior *failed* trials could have passed with a
  different fix; each was diagnosed and fixed at the source, and each
  re-issued grant records the superseded nonce and the reason.
- Whether the CDP readiness budget of 180 s is the right default. It is a
  mitigation for host load, not a measured requirement.
- Anything about `todos`, `login`, `dynamic` or `file_iframe`.
