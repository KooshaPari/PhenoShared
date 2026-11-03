# Defect: the W02 note in the canonical dossier is W01's note (2026-11-03)

Status: **OPEN. Recorded, not silently patched.**
Found by: writing `tests/test_apply_correction_data.py`, which reads the six
`apply_*` scripts statically. Two cases are marked `xfail` for this defect, so
the suite stays green while the defect stays visible rather than being either
hidden or turned into a fake pass.

## The defect

`scripts/apply_w01_w02_findings_20261028.py` defines two note constants:

```
44: W01_NOTE = (          <- the component/digest inventory findings
63: W02_NOTE = (          <- the licence / BOM findings
84:     'Implementation': W01_NOTE,
85:     'Usability':      W01_NOTE,
86:     'Validation':     W01_NOTE,
87:     'Assurance':      W01_NOTE,
```

`W02_NOTE` is assigned and **never read**. All four W02 dimensions are populated
with `W01_NOTE`, so the licence/BOM findings that this script was written to
record are dead text inside the script and were never written to the dossier.

## The effect on the tracked artifact

Measured directly against `reports/state-forward-v1/dossier.json`:

| check | result |
|---|---|
| W01 `Implementation` note vs W02 `Implementation` note | **byte-identical** |
| W02 note mentions "component inventory" (W01's concern) | True |
| W02 note mentions licence or BOM (W02's concern) | **False** |

So a reader of the canonical dossier sees the same sentence for W01 and W02, and
W02's own subject — licence and BOM reconstruction, which is what O02 asks for —
is not described anywhere in that row.

## Why this matters beyond a typo

The row is still `UNKNOWN` for all four dimensions, so no false PASS was
recorded: the verdicts are honest. What is wrong is the *evidence note*. A cell
that says "Partial. A reproducible component inventory..." under W02 misdescribes
what W02 is about, and the whole point of the note field is to say what the
evidence does and does not establish for **that** criterion.

This is the same class as the A1/A2 defect that `apply_a1a2_verdict_correction`
was written to fix: a cell whose stated verdict or note is contradicted by its
own subject. That one was caught; this one was not.

## Why it is not being patched here

Correcting it means rewriting a section of the canonical dossier and
regenerating every derived artifact (verdict tree, ASSESSMENT.md/html, PDF,
sidecars, source lock). In this repository that is done by an explicit
correction script whose old-string → new-string edits a reviewer can read
without executing anything, and which asserts that it changed exactly what it
intended. A quiet edit to `dossier.json` would break that convention and would
also invalidate the source lock without a recorded reason.

So the correction is scoped as a follow-up: a new
`apply_w02_note_correction_<date>.py` that rewrites only the four W02 cell
notes, asserts every other row is byte-identical before and after, and re-runs
the generators. Until then the defect is recorded here and pinned by two
`xfail` tests.

## What is pinned by tests

`tests/test_apply_correction_data.py`:

- `test_w01_w02_gives_each_row_its_own_note` — `xfail`, naming this defect.
- `test_w02_note_constant_is_reachable` — `xfail`, asserting `W02_NOTE` is
  assigned but never read.

Both are `xfail` with an explicit reason, so if the correction lands and the
tests start passing they will report XPASS and force this receipt to be updated.
A silently-deleted assertion would have been the worse outcome.
