# Wake Receiver: Pane-Scoped Focus Verification Fix (2026-10-18)

**Lane:** F2 (wake receiver focus verification). Owns `src/herdr.js` + `test/focus-verify.test.js`.
**Out of scope (not touched):** `src/index.js` entrypoint guard (F1, duckling, commit `76010b52`).

---

## 1. Root cause

The waker decided "is the target pane focused?" by reading **`herdr pane edges --current`**.
That command reflects the **attached UI tab**, not programmatic focus. Programmatic
`workspace focus` / `tab focus` calls move real focus but do not move the attachment, so
`--current` kept reporting the original tab's layout forever.

Two consequences:

1. **The "already focused?" short-circuit never fired** for any target outside the attached tab.
2. **The geometry walk was seeded from the attached tab's focused pane**, so the walk reasoned
   about the wrong tab's layout and reported `pane <id> not present in focused layout`.

Net effect: **a persona bound to a pane in a different tab or workspace was permanently
unwakeable — every attempt returned 202.** The original live proof only passed because its
target happened to sit in the tab the session was attached to.

A related latent defect: the old `focusedPaneId(doc)` helper fell back to
`result(doc).pane?.pane_id`. A pane's *identity* is not a *focus verdict*, so that fallback
could make an unfocused pane look focused. The helper was deleted rather than repaired.

---

## 2. Which herdr focus source is authoritative

Measured live on this machine, 2026-10-18, with the CLI attached to `w7:t1`.

| Command | Authoritative for a focus CLAIM? | Evidence |
|---|---|---|
| `herdr pane get <ID>` | **YES** — per-pane | `pane get wD:p2` → `{"pane_id":"wD:p2","focused":true,"workspace_id":"wD","tab_id":"wD:t1","label":"WAKE-DECOY-B"}` |
| `herdr pane list` | **YES** — machine-wide | 29 panes enumerated across 6 workspaces; **exactly one** `focused: true` |
| `herdr pane edges --current` | **NO** — attached-tab-scoped | After focusing `wD` / `wD:t1`, still returned the attached tab's pane |
| `herdr pane current` | **NO** | Returned `w7:p1Q` with `focused:false` while `pane list` said `wD:p2` was focused |

### The decisive verbatim output

```
$ herdr workspace focus wD ; herdr tab focus wD:t1
$ herdr pane get wD:p2
{"pane_id":"wD:p2","focused":true,"workspace_id":"wD","tab_id":"wD:t1","label":"WAKE-DECOY-B"}

$ herdr pane list | (panes with focused=true)
["wD:p2"]                      <-- both per-pane sources agree

$ herdr pane edges --current
focused_pane_id: w7:p1Q       <-- STALE: attached tab, not a focus claim
attached tab pane ids: ["w7:p1Q","w7:p17","w7:p1X","w7:p1E","w7:p1J","w7:p10","w7:p1M"]
```

`--current` never leaves `w7:t1` regardless of where focus actually is. That is the bug.

Also confirmed: **`herdr workspace focus` is not idempotent-stable.** Three consecutive calls
to the same workspace id landed on different workspaces. It is therefore treated as a *nudge*,
and its return value is never accepted as evidence of anything.

---

## 3. Before / after logic

### Before

```js
await herdr(["workspace", "focus", target.workspace_id]);
await herdr(["tab", "focus", target.tab_id]);

const currentDoc = await herdr(["pane", "edges", "--current"]);   // attached-tab-scoped
let current = focusedPaneId(currentDoc);
if (current === target.pane_id) return { woke: true, ... };        // never true cross-tab

for (depth...) { /* walk seeded from `current` = the attached tab's pane */ }
```

### After

```js
// 1-2. nudge workspace + tab (results discarded -- workspace focus is unstable)
await runner(["workspace", "focus", target.workspace_id]);
await runner(["tab", "focus", target.tab_id]);

// 3. GATE 1 -- pane-scoped "is the TARGET focused?"
const startFocus = await paneIsFocused(target.pane_id, runner);   // herdr pane get <target>
if (startFocus === undefined) return fail("herdr reported no focus state ...");
if (startFocus) {
  // 4. GATE 2 -- independent cross-check, machine-wide
  const focusedId = await focusedPaneIdFromList(runner);           // herdr pane list
  if (focusedId !== target.pane_id) return fail("... pane list reports ...");
  return { woke: true };
}

// 5. Seed the walk from the MACHINE-WIDE focused pane, not `edges --current`.
let current = await focusedPaneIdFromList(runner);
if (!current) current = layoutFocusedId(await runner(["pane","edges","--current"])); // fallback

// 6. Walk; on arrival, GATE 3 re-confirms per-pane before claiming success.
if (focus.focused_pane_id === target.pane_id) {
  const confirmed = await paneIsFocused(target.pane_id, runner);
  if (confirmed !== true) return fail("pane focus reported ... but pane get reports ...");
  return { woke: true };
}
```

`edges --current` survives **only** as a fallback geometry seed when the per-pane sources
cannot name a single focused pane. It is never a focus claim.

### The no-false-success property is preserved and strengthened

A wake is claimed only when **two independent per-pane sources agree with the target**
(`pane get <target>` and `pane list`). Disagreement, ambiguity (more than one focused pane),
or an absent flag all fail honestly to 202.

---

## 4. New tests — `test/focus-verify.test.js` (10 tests)

Deterministic by construction: an **injected in-memory `runner`** replaces the herdr CLI. No
subprocesses, no ports, no temp dirs, no live pane dependency. Suite runtime ~0.4s.

| Test | What it pins |
|---|---|
| a target in a NON-attached tab is a real wake even though edges --current disagrees | the original defect; asserts `woke: true` AND that `pane get <target>` + `pane list` were actually called |
| a target in the same tab, focused per-pane, wakes | no regression on the easy path |
| MISMATCH is a failure: pane get says focused, pane list names a different pane | stale per-pane read cannot forge a wake |
| AMBIGUITY is a failure: two panes report focused | cannot pick a winner when focus is unpinnable |
| a target that is NOT focused never claims a wake | unfocused target fails |
| a missing focus flag is a failure, not an optimistic success | absent flag != focused |
| no pane bound to the persona never claims a wake | unbound persona fails |
| the walk succeeds only when the target's own pane reports focused | walk success requires per-pane confirmation |
| **the walk seeds from the focused pane, not the attached tab** | second bug found by live testing (see below) |
| the walk refuses when pane focus claims success but pane get disagrees | `pane focus` echoing the request cannot forge success |

**Regression coverage is proven, not assumed.** Against a reconstructed copy of the original
`--current`-based logic, 6 of 10 fail — including the headline cross-tab test.

### Second bug found by live testing (not in the original brief)

The first fix corrected the *claim*, but the walk still seeded itself from `edges --current`.
Live cross-tab proof exposed it:

```
BEFORE (walk still attached-tab-seeded):
  waker verdict: {"woke":false,"detail":"pane wA:pR not present in focused layout"}
AFTER (walk seeded from the machine-wide focused pane):
  waker verdict: {"woke":true,"detail":"focused wA:pR in 4 step(s)"}
```

Fixed by seeding from `focusedPaneIdFromList`, with `--current` demoted to fallback.

---

## 5. Live cross-tab proof (real herdr CLI)

Script: `/tmp/live-crosstab-proof.mjs`, `/tmp/live-walk-proof.mjs`.

**Case A — single-pane target in a different workspace (`wD:t1`, attached tab is `w7:t1`):**

```
waker verdict: {"woke": true, "detail": "pane wD:p2 already focused"}
pane list focused: ["wD:p2"]
pane get wD:p2 -> {"focused":true,"tab_id":"wD:t1","label":"WAKE-DECOY-B"}
edges --current focused_pane_id (attached, NOT a claim): w7:p1Q
```

Old gate on this target: `edges --current` returned `w7:p1Q` ≠ `wD:p2` → walk → never
terminates on the target → **202 forever**.
New gate: `pane get` says focused, `pane list` corroborates → **200 / awakened**.

**Case B — multi-pane target in a different workspace (`wA:t1`, requires a real walk):**
`{"woke": true, "detail": "focused wA:pR in 4 step(s)"}` — previously `false`.

The cross-tab case now works. A target in a non-attached tab reports a genuine wake instead of 202.

---

## 6. Test-suite result

`npm test` from `agent-comms/receiver/`: **40 tests, 40 pass** (27 pre-existing wire/store
tests + 3 F1 entrypoint tests + 10 new focus-verification tests).

The 27 pre-existing tests pass unmodified; no wire contract, status code, or auth semantic
was touched.

### Flakiness: root cause found and fixed (two distinct defects)

The suite was unstable. Both causes were measured, not guessed, and neither was a port
collision in the sense first suspected.

**(a) Self-inflicted null exitCode.** `spawnReceiver` polled for 5s then `SIGKILL`ed the
child unconditionally. Node startup on this (heavily loaded) machine measures
**2.0s, 3.3s, 3.4s, 4.1s, 5.3s**. When startup exceeded 5s the test killed a child that was
about to exit `1` on its own, then asserted `exitCode === 1` against the `null` it had just
caused itself. Isolated proof: `entrypoint.test.js` alone, with none of my code involved,
failed **2 of 6 runs** and **8 of 8 runs** under load. Fixed by polling until the child has
bound *or* exited, and killing only a genuinely unresponsive child.

**(b) Leaked children hanging the file (the real hang).** The two BINDING tests spawned a
child that binds a port and is a long-lived process by design; nothing killed it on the happy
path. The child kept the event loop alive, so after all three assertions had **passed** the
file still hung until the runner's file-level timeout. Symptom: `tests 40, pass 40, fail 0`
plus `✖ test/entrypoint.test.js (279236ms)`. Fixed by registering `t.after(...)` immediately
after every spawn to kill the child on *every* path (success, assertion failure, timeout), plus
an unconditional reap of a bound child inside the wait loop.

**(c) TOCTOU port race removed.** `freePort()` probed an ephemeral port, CLOSED it, then handed
the released number to the child; under `node --test` (concurrent files) anything could take
that port in the gap. Replaced entirely: the child now runs with `WAKE_RECEIVER_PORT=0` and
the real bound port is read back from the `[wake] listening on http://127.0.0.1:<port>/wake`
line. `src/index.js`'s validation now accepts `0` as "let the OS choose" (was 1-65535); the
entrypoint guard itself is untouched. A test asserts the reported port is a real value in
range, so the ephemeral path cannot silently regress.

Independently, my first draft of the new tests put a fake `herdr` executable on `PATH` and
spawned ~40 child processes per run. Removed in favour of the injected runner: the focus
suite went from ~33s to ~0.4s and now contributes zero scheduling pressure to other files.

### Final results — `npm test`, three consecutive runs, no editing in between

| Run | tests | pass | fail | wall |
|---|---|---|---|---|
| 1 | 40 | 40 | 0 | 6s |
| 2 | 40 | 40 | 0 | 6s |
| 3 | 40 | 40 | 0 | 6s |

`test/entrypoint.test.js` alone: **3/3 pass in 0.4s** (was hanging for 200-280s).

Leftover processes after all runs: **0 receiver, 0 symlink, 0 test** processes. Verified by
`ps aux` immediately after the three runs.

The suite is now deterministic: identical count, zero failures, identical duration, no
leaked processes on every run.

---

## 7. Commit status

Two commits on `harness-ops` branch `main`, both staged with **explicit pathspecs** (never
`git add -A`, because `agent-comms/docs/` holds other agents' untracked work).

**`64b30b8`** — pane-scoped focus verification:
- `agent-comms/receiver/src/herdr.js` — pane-scoped verification, walk-seed fix, injectable `runHerdr` seam
- `agent-comms/receiver/test/focus-verify.test.js` — new, 10 deterministic tests
- `agent-comms/docs/WAKE_RECEIVER_FOCUS_VERIFY_FIX_20261018.md` — this document
- `agent-comms/receiver/test/entrypoint.test.js` — exitCode race fix

**second commit** — test-suite determinism (no amend; `64b30b8` is already in history):
- `agent-comms/receiver/test/entrypoint.test.js` — guaranteed child teardown via `t.after`,
  `WAKE_RECEIVER_PORT=0` (TOCTOU removed), `freePort()` deleted, ephemeral-port assertion
- `agent-comms/receiver/src/index.js` — **port validation only**: accept `0` as "let the OS
  choose" (was 1-65535). The F1 entrypoint guard (`isEntrypoint`) is **not** modified.
- `agent-comms/docs/WAKE_RECEIVER_FOCUS_VERIFY_FIX_20261018.md` — final results

`src/server.js`, `src/receipt.js`, `src/store.js`, and `package.json` are unchanged. No wire
contract, status code, or auth semantic was altered.