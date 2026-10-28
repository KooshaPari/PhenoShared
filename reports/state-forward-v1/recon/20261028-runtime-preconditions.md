# Runtime preconditions recon (2026-10-28)

Purpose: determine exactly which owner/authority inputs block the next
product-bearing horizon (DAG horizon 3: "Package first allowed task/verifier
candidate; local failure/restart controls").

Method: read-only inspection of the remote qualification environment
(`desk` -> WSL2), the local heartbeat project, and the audit repo records.
No browser was launched, no site was visited, no grant was consumed.

## Remote host

- Qualification root: `/home/kooshapari/browser-qualification` on `desk`
  (Windows 11 host, WSL2 Fedora 44). `cachyos`, `kooshapari-desk-1`,
  `kooshapari-desk-2` all time out on port 22.
- Candidate root: `wbs2-corrected-20261017-eb50f9eeec9a`
- Canonical kit: `20261011-0143-agent-browser/browser-computer-use-continuation/kit`

## What is ALREADY PRESENT (no owner input needed)

| Item | State | Path |
|---|---|---|
| Chrome for Testing 145.0.7632.6 | present, executable | `.../browser/chrome-linux64/chrome` |
| agent-browser 0.38.2 binary | present, executable | `.../kit/.tools/agent-browser-linux-x64` |
| kit venv python 3.14 | present | `.../kit/.venv-runner/bin/python` |
| playwright 1.58.0 in venv | installed | venv |
| Task set (`form`, `todos`, `login`, `dynamic`, `file_iframe`) | present | `.../public_suite/tasks.json` |
| Deterministic CLI action generators | present | `.../public_suite/worker.py:cli_steps` |
| Verifier | present | `.../public_suite/verifier.py` |
| Containment | systemd-user, MemoryMax 1 GiB, RuntimeMaxSec 80 | `run.py:launch` |
| Tick lock | present, flock-based | `~/.loop/projects/wbs2-browser-review/tick.lock` |

Local host also has Google Chrome and network egress to all three allowed
public targets (httpbin 200, todomvc 301, herokuapp 200).

## The consumed prior grant (2026-10-17)

`wbs2-corrected-20261017-eb50f9eeec9a.allowance.json`:

- `limit: 1`, `consumed: true`, `consumed_at: 2026-10-17T11:09:49Z`
- `expiry: 2026-10-17T11:24:49Z` (expired 10 days ago)
- `authorization_source`: "user full-project real E2E instruction
  2026-10-17T08:08Z; root explicit one-trial dispatch after independent review PASS"
- `scope`: "tab list ONLY; owned sole about:blank; no navigation/site actions/capture"

That run DID run: `outcome.json` shows `passed: true`,
`reused: true`, `launched: false`, `relaunchedBrowser: false`, target
`2332CB842F790F0A15DF7693ECC4542F` pinned, `cleanup_confirmed: true`.
It stopped deliberately with
`RuntimeError: Attach-only diagnostic complete; no site actions authorized`.

**This is the root cause of the A2 block**: the grant scope forbade site
actions, and the worker honored it. The grant was consumed doing exactly
what it allowed. A new grant is needed because the scope must change, not
because the code failed.

## The model dependency (real, and the reason 2 of 3 adapters are off)

`config.json` has `model.name = "SET_MODEL_NAME"`,
`model.base_url = "http://127.0.0.1:11434/v1"`,
`model.api_key_env = "BENCH_MODEL_API_KEY"`.

- `run.py:312` raises unless the model name is set and the key env var is
  present, for every candidate EXCEPT `agent-browser`.
- `run.py:314` rejects any base_url whose host is not loopback
  ("Local-only model endpoint required by this package; no paid fallback").
- `run.py:launch` only injects the model key env var for non-agent-browser
  candidates.
- The loopback endpoint at `127.0.0.1:11434` is **DOWN** on the remote
  (curl -> 000, no ollama process).

**Consequence**: `browser-use` and `skyvern` (both `enabled: false`) need a
local model server. `agent-browser` (the only `enabled: true` candidate,
"deterministic CLI replay") does not.

`cli_steps()` produces real, task-specific browser actions
(open/fill/check/click/press/wait/hover/frame/get) against the public
targets. It is a scripted driver, not an LLM. So it CAN execute a real
public task and produce a real verified artifact -- without any model.

## What is still missing (needs owner authority)

1. A fresh, unconsumed, unexpired grant whose scope permits **site
   actions** on the allowed public targets for exactly one task.
2. The loopback model endpoint, if `browser-use`/`skyvern` are to be
   qualified. `agent-browser` does not need it.
3. The exact implementation repository owner/name (A1).

## Notes / caveats

- The `todos` task has a known requirement conflict: the TodoMVC bundle
  uses in-memory React state with no persistence, so "restart persistence"
  cannot pass as written. `EXPECTED-RESULTS.csv` already encodes this as
  "storage unmet if absent". `form` (httpbin) is the cleaner first task:
  it has exact machine-checkable JSON echo, no persistence requirement,
  no account, no login.
- `login` uses a public demo account (tomsmith / SuperSecretPassword!)
  and also a deliberately wrong password to prove rejection. That is a
  public demo site, not a real account.
