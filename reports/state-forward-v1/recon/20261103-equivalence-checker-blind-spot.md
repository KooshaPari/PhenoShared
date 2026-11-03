# The equivalence checker was blind to 41% of the output (2026-11-03)

Instrument: `scripts/verify_refactor_equivalence.py`
Subject: the 2026-11-02 refactor of `scripts/init_master_dossier.py` and
`scripts/sync_master_traceability.py` (commit `6fe0f76`).

## Result

**The verdict was right, but the checker that produced it was not measuring
what it claimed.** Three defects in the comparator let it report "EQUIVALENT"
when a real behaviour change was present. All three are fixed, and the verdict
is re-confirmed on the real run's preserved data with the corrected checker.

The headline defect: **41% of leaf values were never compared at all**, and
the checker did not know it.

## Why this mattered

`6fe0f76` refactored a 300-line script whose output is a tracked artifact
(`reports/master-dossier-20261017`, 75 files). The commit message says:

> A 300-line change to a script whose output is a tracked artifact cannot be
> accepted on 'I preserved behaviour'. So it is checked, not asserted.

That is the right standard, and the instrument built to meet it had a blind
spot the size of the artifact's most list-heavy files. A checker that cannot
say NO is not a check.

## Defect 1 — list elements collapsed onto one key (the big one)

`leaves()` mapped every element of a list to the same path segment `"/[]"`:

```python
elif isinstance(value, list):
    for v in value:
        yield from leaves(v, prefix + "/[]")
```

The caller did `dict(leaves(o))`. A dict keeps ONE value per key, and the LAST
one wins. So for a list of N elements, only element N-1 survived; elements
0..N-2 were dropped from the comparison and **never reported as a
difference**.

Measured on the real 66-file output tree of the actual run:

| quantity | value |
|---|---|
| leaf values in the tree | 2242 |
| leaf values actually compared | 1322 |
| leaf values **never compared** | **920 (41%)** |
| measurement instances in `assignment.json` | 26 |
| instances whose scope was compared | 1 (the last one) |

25 of 26 measurement instances were invisible to the diff.

**Demonstration on the real tree.** Mutating `instances[0].scope` in the
preserved `old` tree and diffing against an unmutated copy:

```
mutated instances[0].scope -> differing=[]   DETECTED=False
mutated instances[25].scope -> differing=['/instances/[]/scope']  DETECTED=True
```

The first is a false PASS on a real behaviour change. The second is the only
instance the collapsed comparator could see.

## Defect 2 — deleted key indistinguishable from null

`tree_diff` compared with `.get()` on both sides:

```python
if ol.get(key) != nl.get(key):
```

`.get()` returns `None` for an absent key and `None` for a present key whose
value is `null`. A field that was **deleted** and a field that became
**null** therefore compared equal, and neither was reported. A deleted field
is a behaviour change.

## Defect 3 — the instrument crashed on a non-JSON artifact

`load()` called `json.loads` unguarded on every file in the output tree. A
non-JSON artifact (the dossier tree also contains `ASSESSMENT.md`,
`ASSESSMENT.html`, `views/assessment.yaml` and `views/records.jsonl`) raised a
raw `JSONDecodeError` traceback. The instrument that measures differences
crashed on a difference, instead of reporting it.

## The fix

| defect | fix |
|---|---|
| list collapse | list elements are **indexed** (`/instances/[0]/scope`), so every element is addressable |
| deleted vs null | key **presence** is compared separately from value |
| non-JSON crash | `load()` raises `SystemExit` naming the file, not a traceback |

The digest allowance had to move with the paths. It was a set of exact paths
(`"/subject_digest"`); with indexed paths a digest nested in a list is
`"/rows/[0]/result_records/[0]/subject_digest"`. The allowance is now matched
on the leaf's own **field name**, which is what the allowance always meant: the
same field, whether it sits at the top level of a file or inside a list
element.

The control that backs the allowance is unchanged in meaning and now also
works for a nested digest: the SAME script run twice must differ on
`subject_digest`, or the allowance is unsound.

## Re-verification on the real run's preserved data

The preserved sandbox (`tmp/verify/`, gitignored) is the real old/new pair
from the original run: `old/scripts/init_master_dossier.py` is byte-identical
to `git show 6fe0f76^:scripts/init_master_dossier.py`, and
`new/scripts/init_master_dossier.py` is byte-identical to the working tree at
`6fe0f76`.

With the corrected checker, over **all** leaves rather than 59% of them:

```
files compared: 66
differing leaves: /assignment_digest, /evaluator_digest, /subject_digest
control (old vs old2): /assignment_digest, /subject_digest
unexpected: NONE
VERDICT: EQUIVALENT
```

**The verdict is unchanged.** The refactor did preserve behaviour — that claim
now rests on a comparison that actually compared everything. The three
differing leaves are exactly the three the tool documents as legitimately
run-seeded or refactor-inherent, and the control independently confirms
`subject_digest` is run-seeded.

## Not verified

The re-verification above reuses the **preserved output trees** of the
original run. It was not re-executed end to end against the kit, because the
kit lives on `desk` (`/home/kooshapari/browser-qualification/20261028-enabled-kit`)
and `desk` currently offers **no command transport**: port 22 times out
(3389 RDP is open). Per the O32 runbook an SSH handshake timeout is not
evidence the host is down, so this is a TRANSPORT blocker, not a host-down
finding.

So: the comparator is now sound, and the real verdict holds on the real data.
A fresh end-to-end run against the kit is still owed when transport returns.

## Mutation control on the new tests

`tests/test_verify_refactor_equivalence.py` (33 tests). Each of the three
fixes was reverted in a scratch copy of the tool and the suite re-run, to
confirm the tests fail when the property is removed rather than passing
vacuously:

| reverted fix | tests that failed |
|---|---|
| list indexing | 9 failed, 24 passed |
| key presence | 1 failed, 32 passed (the null-vs-missing case) |
| non-JSON handling | 3 failed, 30 passed |

## Suite

403 passed, 58 skipped, stable across three consecutive full runs. The
tracked suite is green. (A concurrently-added untracked file from another lane,
`tests/test_apply_correction_data.py`, has 7 failures; it is not this lane's
work and does not touch the equivalence tool.)
