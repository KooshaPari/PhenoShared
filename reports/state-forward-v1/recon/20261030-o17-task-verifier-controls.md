# O17 task-verifier qualification — independent controls (2026-10-30)

Obligation: **O17 — Independent task verifiers and instrument qualification**
Closure oracle (positive): verifier observes task truth outside candidate output
and passes independent positive/negative controls.
Closure oracle (negative): wrong result/fixture/account/target, forged success
and no-op task rejected.

Supersedes the O17 receipt of the same date, which found no task verifier
existed. One does exist, in the kit, and this receipt qualifies it.

## The instrument

`public_suite/verifier.py` on `desk`
(`/home/kooshapari/browser-qualification/20261028-enabled-kit`), 232 lines,
sha256 `c61dba7d61419c8a2fb88e61b6ee0fdf13bc2cd1177de663ac0d6c5603b8be99`.

Its own docstring makes the O17 claim directly:

> No worker success flag is consumed here. Raises on incorrect observed state.

A docstring is not evidence. Two things were verified instead.

## 1. Independence: the claim is true, and it is provable by grep

The word `success` occurs **exactly once** in the file — inside that docstring.
There is no code path reading a worker flag, an exit code, or an `ok` field.
`check(task, stage, obs)` is a pure function of the task definition and the
observed state, and it decides by `assert` on observed values.

That is O17's positive oracle met at the code level: task truth is established
from observation, not from candidate self-report.

## 2. Controls: 27 independent cases, all passing

New instrument: `scripts/task_verifier_controls.py` (329 lines, **zero third-party
dependencies**).

Why no pytest: installing pytest into the kit's venv would change the tree pinned
by `kit-input-manifest-20261029.tsv` and break the manifest MATCH. The audit
instrument would damage the subject it measures. The kit's venv has no pytest and
neither does the host system python, so the harness runs on the kit's own
interpreter with the standard library only.

Result against the live kit:

```
27/27 controls passed
exit 0
```

Cases: 8 form, 7 login, 3 dynamic, 4 todos, 2 pure-helper, 3 independence.

## 3. The decisive control: a forged success flag cannot rescue a wrong observation

The strongest case for O17's positive oracle is negative. Three controls feed
`check()` an observation that is **wrong on the observed state** while carrying
`success=True`, `worker_ok=True`, `passed=True`, `ok=True`:

| control | forged flag | observed state | required outcome |
|---|---|---|---|
| wrong result URL | all True | `httpbin.org/get` not `/post` | reject |
| wrong payload | `success=True` | `custname` wrong | reject |
| no-op task | `success=True` | empty form | reject |

All three reject with the correct specific message. A verifier that trusted
candidate output would have passed all three.

## 4. Mutation control: the controls discriminate

A green suite proves nothing unless it goes red when it should. The kit verifier
was copied to a scratch dir (the live kit was never modified) and weakened:

```python
if obs.get('success') or obs.get('worker_ok'):
    return True          # trust the candidate
ident = task['id']
```

| verifier | result | exit |
|---|---|---|
| unmutated copy | 27/27 passed | 0 |
| mutated (trusts candidate) | **24/27** | **1** |

The three failures are **exactly** the forged-success controls:

```
FAIL forged success cannot rescue wrong url
FAIL forged success cannot rescue wrong payload
FAIL forged success cannot rescue no-op
```

The mutation that breaks independence is caught precisely by the controls built
to detect it. `scripts/o17_mutation_control.sh` reproduces this.

## 5. My own errors, corrected during the work

Recorded because they are the kind of error that would have produced a
misleading green:

- I first invented the form observation (`custname: "Ada"`, size `M`) instead of
  reading the task file. The real expectation is `custname: "Benchmark User"`,
  size `medium`, toppings `[cheese, mushroom]`, plus `custtel`, `delivery` and
  `comments`. Three controls failed. Fixed by **deriving every correct
  observation from `tasks.json`**, so "accepts correct" genuinely means "matches
  what the task requires" rather than "matches what I typed".
- I used stage `finish` for the dynamic task; the real stage id is `rendered`.
- I expected `"Wrong dynamic page"` where the verifier correctly raises
  `"Rendered finish missing"` — a more specific and more useful message.
- One control asserted `esc`-style idempotence in a different file; noted there.

## 6. Subject integrity

The live kit was not modified. After all controls ran:

```
manifest files : 1120
missing        : 0
size mismatch  : 0
digest mismatch: 0
kind mismatch  : 0
unrecorded     : 3
MATCH
```

The 3 unrecorded files are this audit's instruments (the manifest, the verify
script, and the archive minted for O01). `verifier.py` still hashes
`c61dba7d…3b8be99`.

## What this proves

- A task verifier exists that satisfies the **positive oracle**: it observes task
  truth outside candidate output, and it passes 27 independent controls including
  a forged-success case.
- It satisfies the **negative oracle** for wrong result, wrong fixture, wrong
  target, forged success and no-op task — each rejected with its specific message.
- The controls discriminate: a mutation restoring candidate trust is caught by
  exactly the right three controls.

## What this does NOT prove

1. **No live run.** Every control drives `check()` with a hand-built observation.
   The verifier has **never been observed making these decisions against a real
   browser**. Observation *extraction* (the CDP read that builds `obs`) is a
   different instrument and is untested here. A correct verifier fed a wrong
   observation would still pass a task it should fail.
2. **The worker flag path is only proven absent in this file.** `worker.py` and
   `run.py` may consume a success flag for their own purposes. This receipt
   covers the verifier, not the pipeline around it.
3. **Four tasks only.** `tasks.json` has 5; the fifth (`file_iframe`) is not
   covered by these controls.
4. **Single-use grant still required** to exercise any of it against a live
   browser (class B).

## Verdict

O17's oracle is met **at the instrument level**: the verifier is independent of
candidate output and passes independent positive and negative controls, with a
mutation control proving the controls discriminate.

O17 stays **open** on limitation 1 — the verifier has not been observed against a
live browser, and observation extraction is a separate, unqualified instrument.
That is the honest boundary: the judging half is qualified, the seeing half is
not.
