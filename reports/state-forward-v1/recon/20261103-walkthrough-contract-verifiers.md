# The walkthrough contract verifiers, now measured (2026-11-03)

Obligation: **O22 — Coverage, negative controls and meaningful assurance.**

## Result

`scripts/verify_walkthrough_html.cjs` and `scripts/verify_walkthrough_dom.cjs`
were the **last two scripts in this repository with no tests at all**. Both are
now covered: **27 tests**, 20 for the hermetic verifier and 7 for the
browser-driven one.

They are the instruments that decide whether the walkthrough page is honest,
so an unverified verifier was the worst place for a gap: a future edit could
quietly weaken a check and nothing would notice.

## The hard part, and how it was solved without faking anything

`verify_walkthrough_html.cjs` **reads a file and evals its inline script**, so
the subject must be a real page with a real inline `<script>`. A hand-written
HTML fixture would prove only that the verifier agrees with whoever wrote the
stub.

So the fixture is built by the repository's **own generator**
(`scripts/build_session_walkthrough_html.py`), with the three genuinely live
inputs replaced by deterministic stubs:

| stubbed | why it is host state, not repository content |
|---|---|
| `herdr_matrix()` | reads the live tmux/herdr workspace via a subprocess |
| `build_timeline()` | merges `git log` with the evidence artifacts; changes every commit |
| `operator_prompts()` | reads the jcode session records from `~/.jcode`, which rotate |

Every claim the verifiers actually check comes from committed repository
content — the dossier, the verdict tree, the template, the evidence files — and
is exercised for real. The fixture also never touches the operator's
`~/Exports` artifact; it is written into `tmp_path`.

`verify_walkthrough_dom.cjs` launches a real headless Chrome. Chrome is on the
developer machine and absent on many CI boxes, so:

- the **browser leg skips** where there is no browser. A skip is "not measured
  here", never a pass. (This statement has already had to be corrected once
  for counting a skip as a pass.)
- the **no-browser preflight runs everywhere**: missing file, missing browser,
  and a page with no graph must all fail rather than pass.

## The controls

### Layer 1 — the instrument works

The verifier passes the real fixture, 39/39, exit 0. The count is asserted at
39, so a future edit that silently drops checks is loud rather than quiet.

### Layer 2 — the instrument is not vacuous

Each of the page's honesty claims is broken **in the page**, and the verifier
must report **the specific check** that fired. Asserting the exit code alone
would pass for a verifier that failed for an unrelated reason; "it failed
somehow" is not evidence.

| page mutation | check that must fire |
|---|---|
| fabricated DONE badge | `no DONE/ACTIVE/GATED horizon badge` |
| broken S1..S7 spine | `flow spine is exactly S1..S7` |
| invented association edge | `no fabricated association edges` |
| unstamped derived edge | `derived edges carry the dossier stamp` |
| removed caveat | `caveat block present` |
| UNCLEAR smoothed to FINE | `authorization uncertainty stated` |
| prompt rows unrendered | `prompt timeline has rows` |
| pane box missing from the map | `pane boxes match pane rows` |
| hardcoded "my pane" claim | `no hardcoded "my pane" claim` |
| a stage dropped | `stage nodes present` |
| render truncated | `render node count matches data` |

Every one was caught by exactly the check that owns it, and by no other.

The mutation helper refuses to apply a mutation that does not match, so a
control cannot silently measure nothing if the page's shape changes.

### Layer 3 — the instrument cannot be trivially neutered

Two copies of the verifier are mutated **in the verifier itself**:

- **neutered**: its failure collection is emptied. It then prints
  "CONTRACT PASS 39/39" and exits 0 *while the per-check FAIL lines are still
  on screen*. The suite must be able to tell it apart from the real one.
- **always failing**: its failure collection is inverted. It then prints
  "CONTRACT FAIL 0/39 checks passed" and exits 1 *while every per-check line
  still says PASS*.

Both shapes are the dangerous ones: a summary that contradicts the lines above
it. The suite keys on the summary **and** the exit code, never on the exit
code alone.

## A real defect this found

`verify_walkthrough_dom.cjs` had no handler for a browser that could not be
started. With a stale `CHROME_BIN` it spawned a non-existent path and died
with an unhandled Node `'error'` event:

```
Error: spawn /nonexistent ENOENT
    at ChildProcess._handle.onexit (node:internal/child_process:286:19)
```

A stack trace pointing into Node internals, and **not one word about
browsers**. The operator would have had no idea what was wrong.

It now refuses cleanly and names the binary:

```
FAIL test harness ran without error   browser did not start: spawn /nonexistent ENOENT
```

and it fails fast instead of spinning for the full ten-second devtools wait.

## What this establishes, and what it does not

**Established:** both verifiers now have tests that break their subject and
assert the specific check that fires; a neutered or always-failing verifier is
distinguishable from the real one; the DOM verifier's missing-browser path is
a clean, named refusal; and the DOM verifier's 15 browser checks pass against
a real generated page on a host with Chrome.

**Not established, and not claimed:**

- **The browser leg is host-dependent.** On a machine with no Chrome, 4 of the
  7 DOM tests skip. That is honest ("not measured here"), and the other 3
  still run.
- **The fixture is not the published page.** It is the published page's
  generator run against stubbed host state. The published artifact embeds a
  live pane and prompt snapshot, which no test can reproduce without the
  operator's own session records.
- **No line coverage is claimed.** `coverage` is not installed here, and the
  statement this file updates already records that as the reason no
  percentage is quoted.
- **O22 does not close.** The 85% floor is still not met repo-wide, and
  integration/branch coverage is still unmeasured. What changed is that two
  more instruments are no longer unverified.
