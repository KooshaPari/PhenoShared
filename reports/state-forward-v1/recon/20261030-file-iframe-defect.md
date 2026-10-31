# `file_iframe` cannot be verified — missing task keys (2026-10-30)

Defect in the qualification kit's task set. Found while extending the O17 control
harness to cover the fifth task.

**Severity: the task is unverifiable.** Every observation for its download stage
raises `KeyError`, correct or not.

## The defect

`public_suite/tasks.json` entry `file_iframe` defines these top-level keys:

```
['enabled', 'id', 'mode', 'profile', 'site', 'stages', 'timeout_s', 'verifier']
```

`public_suite/verifier.py::check()` reads three keys that are **not** there:

```python
assert not obs['partial_files'], 'Partial download remains'
matches = [f for f in obs['files']
           if f['sha256'] == task['download_sha256']      # KeyError
           and f['size'] == task['download_size']]        # KeyError
```

| key | defined? | referenced at |
|---|---|---|
| `download_sha256` | **NO** | `verifier.py` download stage |
| `download_size` | **NO** | `verifier.py` download stage |
| `download_name` | **NO** | stage goal text, as an unsubstituted `{download_name}` placeholder |

Reproduced:

```
task keys: ['enabled', 'id', 'mode', 'profile', 'site', 'stages', 'timeout_s', 'verifier']

--- download stage with a syntactically valid observation ---
!!! UNINTENDED KeyError : 'download_sha256'
```

## Why it matters (and why it is not a crash)

`main()` catches broad `Exception`, so the `KeyError` does not propagate. It is
recorded and the loop retries:

```python
while time.monotonic()-start < args.timeout:
    try:
        obs = await observe(...)
        outcome.update(assess(...))
        break
    except Exception as e:
        outcome['error'] = f'{type(e).__name__}: {e}'
    await asyncio.sleep(.1)
```

Three consequences, in order of importance:

1. **A permanent configuration defect is indistinguishable from a transient
   observation problem.** Both land in the same `error` field. "KeyError:
   'download_sha256'" sits where "No authorized target page found yet" would,
   and the receipt gives a reader no way to tell that one of them can never
   resolve.
2. **It burns the full stage timeout.** `file_iframe` has `timeout_s: 300`, and
   the loop retries every 0.1 s. That is ~3,000 futile iterations per run for a
   defect no amount of waiting fixes.
3. **It inverts the verifier's stated contract.** The docstring says "Raises on
   incorrect observed state" — implying `AssertionError`, meaning *the observed
   state is wrong*. A `KeyError` means *the verifier cannot evaluate this at
   all*. Those must not be conflated.

## What is NOT affected

The **iframe stage works correctly** and is independent of candidate output in
exactly the way O17 asks:

```python
expected = normalized(obs['iframe_text'])            # LIVE frame text
assert any(expected in normalized(s)
           for s in strings(obs['candidate_read'])), \
       'Candidate read does not match live iframe text'
```

Truth comes from the live frame; the candidate must agree with it. Nine controls
were added and all pass: accepts a matching read, rejects a forged read, rejects
empty live text, rejects a missing frame, rejects the wrong page and wrong host,
and compares whitespace-insensitively.

So `file_iframe` is **half verifiable**: the iframe stage is sound, the download
stage is dead.

## Controls now tracking this

Two controls in `scripts/task_verifier_controls.py` encode the defect:

- `download missing-keys defect (tracked)` — asserts the `KeyError` is still
  raised, and its message names one of the missing keys. When the task gains the
  keys, **this test fails loudly**, which is the signal to delete it and add the
  positive control instead.
- `download defect is not an assertion` — asserts the failure *class* is
  `KeyError` and not `AssertionError`, so a partial fix that merely renames the
  failure does not read as a pass.

Both are failures-as-documentation: they exist so the defect cannot be quietly
forgotten or silently "fixed" into a weaker check.

## What a fix needs

1. The locked reference values: `download_name`, `download_sha256`,
   `download_size` for the intended benchmark file. These are **not derivable**
   from anything in the kit — `config.example.json` carries the same
   `{download_name}` placeholder and defines no digest. They must come from
   whoever locked the benchmark file.
2. Substitute `{download_name}` in the stage goal text.
3. Decide whether a missing key should be a hard configuration error (fail fast,
   before the timeout loop) rather than a retried observation error. My
   recommendation is a fail-fast validation pass over `tasks.json` at startup:
   every task's referenced keys verified present before any browser work begins.

That third item is the substantive one — it is the same class of defect as a
missing fixture, and it should be caught by a schema check, not by a 300-second
retry loop.

## Verdict

`file_iframe` download stage: **broken, cause identified, not fixable from the
kit alone.** Recorded as a tracked defect with controls that will announce a fix.
The task cannot be counted as covered by the O17 qualification until the three
reference values exist.
