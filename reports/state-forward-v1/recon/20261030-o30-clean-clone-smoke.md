# Clean-clone smoke receipt — O30 (2026-10-30)

Obligation: **O30 — Packaging, clean install and developer/agent contract**
Closure oracle (positive): a clean machine can obtain, install and run the
artifact from the record alone.
Closure oracle (negative): an install that needs undocumented local state, or a
green result that depends on a pre-existing environment, is rejected.

## Why this receipt exists

The clean-clone smoke had been run ad hoc several times before today and never
recorded. An unrecorded pass is indistinguishable from a remembered pass, and
this repo's whole method is that a claim without a receipt is UNKNOWN. This is
the receipt.

## Method

Fresh `git clone` into `/tmp/pc-smoke` - no reuse of the working tree, no
inherited venv, no inherited environment variables.

```
cd /tmp && rm -rf pc-smoke
git clone https://github.com/KooshaPari/phenoreg-browser-audit.git pc-smoke
cd pc-smoke
/opt/homebrew/bin/python3.13 -m venv .v
. .v/bin/activate
pip install -q pytest
python -m pytest -q
```

Deliberately minimal: the only installed package is `pytest`. If the suite
needed anything else, that is a packaging defect and this run would show it.

## Observed

Clone HEAD: `c8520de` (matches `origin/main` at time of run).

```
152 passed, 1 skipped, 46 subtests passed in 6.43s
```

SHA256SUMS integrity, run in the same clone:

```
shasum -a 256 -c SHA256SUMS.txt
01-INDEX.md: OK
02-FULL-STATE.md: OK
03-GOALS-AND-REQUIREMENTS.md: OK
04-GAPS-AND-TIMING.md: OK
05-FORWARD-PATH-AND-ACCEPTANCE.md: OK
06-EVIDENCE-AND-SOURCE.md: OK
exit 0
```

Source-lock drift check, run in the same clone:

```
python scripts/relock_source_lock.py --dry-run --all-repinable
dry run: 62 entries inspected, nothing written
```

No `changed` lines: every re-pinnable entry matched its recorded digest and byte
count. The 63rd lock entry is the `LIVE_STATE_EXPECTED_TO_DRIFT` class, which the
tool correctly excludes from re-pinning.

## What this proves

- The repo installs and tests from a clean clone with only `pytest` added.
- The five published top-level documents match their recorded digests.
- The source lock has not drifted: 62 of 62 re-pinnable entries identical.

## Negative controls run against this smoke

A green suite is only evidence if it would go red when it should. Two controls:

**1. No path leakage.** `pytest --collect-only` was scanned for any resolved
path under `/Users/kooshapari` (the working tree). Result: none. Every test
module resolves inside `/tmp/pc-smoke`, so this run measured the clone and not
a local copy.

**2. The subject is load-bearing.** `scripts/verify_kit_manifest.py` was
deleted from the clone and its test file re-run:

```
14 failed in 2.22s
```

All 14 failed. The tests genuinely execute the clone's script; they do not pass
against an absent subject. The script was then restored from a backup.

Together these rule out the two ways a clean-clone smoke lies: measuring the
wrong tree, and passing while measuring nothing.

## What this does NOT prove

- **The skip is still a skip.** 1 skipped is the whole of
  `test_authorized_scope.py`, which needs `KIT_ROOT` and measures nothing here.
  A clean clone without the kit does not exercise the scope guard.
- **The kit is not present in the clone.** `verify_kit_manifest.py` is exercised
  only on synthetic trees here; the real-kit MATCH is a separate observation
  recorded elsewhere, not reproduced by this smoke.
- **One machine, one OS.** macOS arm64, python 3.13. No Linux or Windows run.
- **No clean-machine claim beyond the repo.** This says the audit repo installs
  cleanly, not that the qualification kit does.

## Verdict

O30 advances but does not close. The packaged artifact is reproducible from the
record with one dependency and no local state, which is the core of the oracle.
The obligation's broader scope - the developer/agent contract for the kit itself
- is untouched.
"
