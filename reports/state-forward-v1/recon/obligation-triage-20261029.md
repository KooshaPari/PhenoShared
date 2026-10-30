# Obligation triage — 36 open obligations, classed by what they actually need

Produced 2026-10-29. Read-only analysis of
`reports/state-forward-v1/unfinished-obligations.json` against the evidence in
`recon/`.

## The constraint being respected

Two hard facts shape this triage:

1. **The browser host is unreliable.** Its WSL virtual disk fills and the Linux
   side dies with I/O errors; this happened twice on 2026-10-29. Nothing that
   needs a live browser is dependable right now.
2. **Any browser task needs an operator-issued single-use grant.** A consumed
   grant is not continuing authority, so a run cannot be improvised.

So "blocked" here means genuinely blocked, not unattempted.

## Classes

| Class | Meaning | Count |
|---|---|---|
| A | CLOSABLE_NOW_STATIC — advanceable from files on disk, no browser, no grant | 7 |
| B | NEEDS_BROWSER_GRANT — requires a dispatched task or a live browser | 26 |
| C | NEEDS_OPERATOR — requires a human decision or access we do not have | 3 |
| | **total** | **36** |

## Class A progress (updated 2026-10-30)

All 7 class-A obligations now have a written receipt. **None is closed** — each
receipt states what its evidence supports and where it stops.

| id | receipt | outcome |
|---|---|---|
| O01 | `20261030-o01-provenance-and-rebuild.md` | Provenance proven (live kit matches all 1,120 entries, 0 drift; 4 discriminating controls on a copy incl. a same-length tamper; archive hash 78eb30… matches on both hosts and in the record). Rebuild **measured and structurally blocked**: the recorded archive reproduces 1 of 1,120 paths, 0 content-identical, because it is the upstream original and the kit is a transformed derivative. Needs a content-bearing kit archive that does not exist. |
| O02 | `20261030-o02-lock-license-bom-receipt.md` | Lock is now hash-strict; offline install succeeds, one-nibble tamper rejected. BOM read from the wheels, not PyPI (which omits license for 3 of 5). Open: browser binaries outside the lock; redistribution unresolved. |
| O17 | `20261030-o17-instrument-qualification.md` | Manifest verifier qualified for manifest integrity only. The task verifier O17 actually asks for does not exist; `example_placeholder` certifies nothing. |
| O22 | `20261030-o22-coverage-statement.md` | Measured coverage: 162 tests, but 19 of 21 scripts untested, `relock_source_lock.py` 17% in-process. 85% floor not met repo-wide. |
| O30 | `20261030-o30-clean-clone-smoke.md` | Clean clone at the then-HEAD: 152 passed, SHA256SUMS OK, source lock 62/62 no drift. Two controls: no path leakage, subject load-bearing (deleting the script fails all 14 tests). One OS only. |
| O32 | `20261030-o32-wsl-runbook.md` | Owned-cleanup rules and recovery order recorded. Correlated logging, secret hygiene, verified recovery still unqualified. |
| O33 | `20261030-o33-artifact-provenance.md` | 15 artifacts stamped with observed-bytes sidecars + drift check (10 tests, mutation-caught). **Producing commit still unknown for all 15** — the sidecar says so itself rather than inventing one. |

Host note (2026-10-30): the D:→E: robocopy on `desk` finished (D: free 5.99 →

Each obligation is in exactly one class. No obligation is counted twice; O01 is
class A and its already-evidenced half is described under the A entry rather than
being given a second class.

## Per obligation

### Class A — closable now, statically (7)

| id | obligation | next concrete action |
|---|---|---|
| O01 | Portable inventory and historical provenance | Manifest exists (`recon/kit-input-manifest-20261029.tsv`, 1,120 entries, verifier tested). Remaining: attempt one rebuild-from-manifest and record the diff. **No rebuild attempted yet**, so provenance half is done and rebuild half is not. |
| O02 | Transitive pins, reproducible build and licenses | Lock exists (`recon/dependency-lock-runner-20261029.txt`, 5 pins). Next: make it hash-strict with `pip freeze --require-hashes`, and record the licence gap as an accepted or rejected risk rather than an open unknown. |
| O17 | Independent task verifiers and instrument qualification | The instruments are now themselves tested: manifest verifier (14 tests + 6 live controls), scope guard (10 tests, but they SKIP without `KIT_ROOT`, so they measure nothing in plain CI). Next: write the qualification receipt that names each instrument, its positive control and its negative control in one place. Done 2026-10-30: `20261030-o17-instrument-qualification.md`. |
| O22 | Coverage, negative controls and meaningful assurance | Negative controls exist for two instruments. Next: state the 85% floor honestly against measured coverage of `scripts/`, and list which modules are uncovered. |
| O30 | Packaging, clean install and developer/agent contract | Next: a clean-machine smoke of the audit repo itself (`git clone` + `pytest`), which was done ad hoc several times but never recorded as a receipt. |
| O32 | Operations, sanitized logs and failed dependency recovery | Next: a runbook for the WSL-disk failure mode now observed twice, with the exact recovery order (this document's sibling memory note is the draft). |
| O33 | Tracking, releases and source-of-truth continuity | Next: record which commit each published artifact was built from, since the docket PDF and `verdict-tree.json` are generated and their provenance is currently implicit. |

### Class B — needs a browser grant (25)

O03 O04 O05 O06 O07 O08 O09 O10 O11 O12 O13 O14 O15 O16 O18 O19 O20 O21 O23
O24 O25 O26 O27 O28 O29 O31

(26 obligations. O35 is not here: it is class C, because a real operator using a
real artifact cannot be synthesised and the oracle explicitly rejects fabricated
user sessions.)

These all require a dispatched task against a live browser: exact-target attach,
sandbox isolation, resource accounting, auth restart, viewer takeover, tenant
scope, profile generations, key lifecycle, lease expiry, CDP fencing, ambiguous
writes, generation CAS, atomic artifacts, retention, todo persistence, the two
real adapters, crash recovery, matched comparison, soak, intervention timing,
workflow replay, retrieval alternatives, native handoff, cost accounting, and
accessibility of the real flow.

Highest-value first within this class, if a grant is issued:

1. **O03** — a live wrong-target / second-launch REFUSAL. The decision function
   is already unit-tested and mutation-proven; this closes the gap between "the
   guard decides correctly" and "the running worker reaches the guard". It also
   needs no site write, so it is the cheapest real result available.
2. **O21** — cancellation/crash recovery, because it is the thing most likely to
   bite an operator in practice.
3. **O15** — atomic durable artifact, because without it every other result is
   harder to trust.

### Class C — needs the operator (3)

| id | obligation | what is needed |
|---|---|---|
| O34 | Platform ownership and build/adopt lineage | A decision: which repo is the implementation home for the browser subsystem, and an accepted ADR. `A1` records PhenoShared as the destination, but O34 asks for the adopt/build decision to be accepted, not merely named. |
| O35 | Real useful CVP and user feedback | A real operator task on a real site, then the operator using the output. Cannot be synthesised, and fabricated user sessions are explicitly rejected by the oracle. |
| O36 | Heartbeat completion, stop and explicit sunset | A stop or sunset decision. The oracle forbids retiring on an unchanged blocker, a timeout, a generic "go", or missing logs. |

### The one evidenced half (not a class of its own)

O01's positive half - an immutable input manifest - is evidenced: 1,120 entries,
independently re-verified after two host failures with zero drift, with a
verifier proven across six controls including an altered symlink target. The
rebuild half is not evidenced, which is why O01 stays in class A rather than
being marked done. Splitting a half-evidenced obligation into "done" and "open"
would be honest; calling the whole thing evidenced would not.

## Ordered next 10 — integrity gained per risk taken

| # | id | class | why here |
|---|---|---|---|
| 1 | O22 | A | Coverage and negative controls are the cheapest honesty win: it says what we do not measure. Zero risk. |
| 2 | O17 | A | Consolidating instrument qualification into one receipt makes the existing tests legible instead of scattered. Zero risk. |
| 3 | O32 | A | The WSL failure mode has now cost two outages in one day; a runbook converts a repeated surprise into a known procedure. Zero risk. |
| 4 | O02 | A | Hash-strict lock; the current lock fixes versions but cannot detect a swapped wheel. Low risk. |
| 5 | O01 | A | Rebuild-from-manifest attempt; the only way to turn integrity into reproducibility. Low risk, real chance of a negative result, which is itself useful. |
| 6 | O30 | A | Clean-clone smoke recorded as a receipt. Low risk. |
| 7 | O33 | A | Generated-artifact provenance. Low risk. |
| 8 | O03 | B | The cheapest live negative control, no site write. Needs a grant. |
| 9 | O21 | B | Crash/cancel recovery. Needs a grant and a working host. |
| 10 | O15 | B | Atomic durable artifact. Needs a grant and a working host. |

## What this triage does not claim

- It does not re-grade any verdict. All 36 remain open; this is a routing view,
  not a closure.
- Class B is not "will be done": 25 of 36 obligations need a grant, a working
  host, or both, and neither is currently dependable.
- Class A items are *advanceable*, not *closable*, from static work alone. Most
  of them will end at a documented gap rather than a pass, and that is the
  correct outcome for a real one.
