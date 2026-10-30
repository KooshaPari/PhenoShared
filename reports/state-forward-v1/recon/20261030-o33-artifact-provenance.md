# Generated-artifact provenance — O33 (2026-10-30)

Obligation: **O33 — Tracking, releases and source-of-truth continuity**
Closure oracle (positive): actual supported tracking contract ingestion/release/handoff
receipts with exact source build identity.
Closure oracle (negative): invented engine state, schema-only pass and
branch/PR/merge/install conflation rejected.

## The gap being closed

The docket PDF, `verdict-tree.json`, `dossier.json` and 11 other artifacts are
generated. None recorded which commit they were built from. `build.json` records
`generator_sha256`, `source_sha256`, `python_version` and per-output digests —
good provenance — but not HEAD. So "which commit produced this PDF" was
unanswerable, and re-running a generator would overwrite the file with no way to
notice.

## New instrument: `scripts/stamp_provenance.py`

Writes a `*.provenance.json` sidecar next to each artifact. Sidecars are
`OBSERVED_EVIDENCE_RECEIPT` class: evidence *about* an artifact, never a change
to it.

### What it records, and what it does NOT

```json
{
  "artifact_path": "output/pdf/browser-state-forward-docket.pdf",
  "artifact_sha256": "4b180e5c5102a9…b466",
  "git_sha": "a6b5f18c9889…1e61",
  "git_short": "a6b5f18",
  "git_dirty": true,
  "observed_at_utc": "2026-10-30T23:46:46.714049+00:00",
  "git_sha_semantics": "HEAD at observation time, not the producing commit"
}
```

**`git_sha` is the HEAD at the time these bytes were observed, NOT the commit
that produced them.** This distinction matters and is stated in the sidecar
itself. The artifacts predate today — `build.json` carries
`snapshot_id: browser-sfd-20261017T2237Z` — so stamping them now cannot possibly
know what produced them. Recording `a6b5f18` as "the producing commit" would be
an invention, which is exactly what O33's negative oracle rejects.

What the sidecar honestly gives is the pairing `git_sha` + `artifact_sha256`:
*"at commit X, this artifact was exactly these bytes"*. That answers the question
that actually matters — has this artifact silently changed since we inspected it
— without pretending to answer who built it.

`git_dirty: true` is recorded, not suppressed. All 15 artifacts were stamped from
a tree with uncommitted changes, so the sidecar says so rather than implying a
clean provenance it does not have.

## Tests: 10, with a mutation control

`tests/test_stamp_provenance.py`, 10 tests, synthetic artifacts in tmp dirs, no
network, no git write.

The instrument's entire value is `--verify` going red when an artifact changes
underneath its sidecar. A stamper that always reports OK would launder a stale
artifact into a clean record. So the tests include:

- a changed artifact is detected as DRIFT
- a **same-size single-byte** change is detected as DRIFT (a size check would miss it)
- a missing sidecar is a failure, not a pass
- CLI exit code is 1 on drift, 0 when clean

**Mutation control run:** the drift comparison
(`if rec["artifact_sha256"] != now_sha`) was replaced with `if False:` and the
suite re-run. Exactly the three drift-detection tests failed (3 failed, 7 passed).
Restored, 10 passed. The tests discriminate; they do not pass for the wrong reason.

### A design flaw the tests found

First run failed 8 of 10: `git_sha()` used `cwd=ROOT`, so redirecting `ROOT` at a
tmp dir in tests broke git lookups. That is a real defect, not a test artifact —
it meant artifact-root and identity-root were conflated. Fixed by separating
`GIT_CWD` (always the repo this script lives in) from `ROOT` (artifact paths).
Git identity can no longer be lost or fabricated by relocating artifacts.

## Applied

All 15 artifacts stamped and verified OK at `a6b5f18`:

`verdict-tree.json`, `dossier.json`, `build.json`, `closeout-validation.json`,
`link-validation.json`, `owner-tree-validation.json`, `owner-verify.json`,
`inspection.json`, `heartbeat-update.json`, `independent-postrun-review.json`,
`claims.json`, `output/pdf/browser-state-forward-docket.pdf`, `ASSESSMENT.md`,
`ASSESSMENT.html`, `VERDICT-TREE.md`.

## What is still missing (O33 stays open)

1. **The producing commit is still unknown for all 15 artifacts.** This receipt
   does not recover it; it makes the omission visible and prevents future silent
   drift. To actually close that, each generator must capture HEAD at build time.
2. **`build_docket.py` still does not record HEAD.** The one-line fix is to add
   the git sha to its `out = {...}` dict. Not done here because re-running the
   generator would rewrite the PDF and change its hash, which would invalidate
   the very stamping just performed. Sequencing matters: fix the generator, then
   regenerate, then re-stamp.
3. **Tracking-contract ingestion is untouched.** O33's positive oracle asks for
   "actual supported tracking contract ingestion/release/handoff receipts".
   Per the obligation record, AgilePlus refused / CLI absent at inspection and
   Tracera was not inspected. Nothing here changes that.
4. **No CI snapshot exists** for the packaging repair — external billing block,
   recorded elsewhere.

## Verdict

O33 advances narrowly: generated artifacts now have an observed-bytes receipt
with a discriminating drift check, and the semantic limit of that receipt is
written into the artifact rather than left to be assumed. The build-identity half
of the oracle is **not** satisfied, and the receipt says so.
