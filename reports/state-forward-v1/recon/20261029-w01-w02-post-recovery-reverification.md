# W01/W02 re-verification after the desk disk-corruption episode

Observed 2026-10-29T04:48Z. Read-only against the kit: nothing in the
qualification tree was created, modified, moved or deleted by this check.

## Why this receipt exists

On 2026-10-29T03:30Z the desk host refused WSL outright:

```
Wsl/Service/CreateInstance/WSL_E_DISK_CORRUPTED
The distribution failed to start because its virtual disk is corrupted.
```

The virtual disk sits on `D:`, and `D:` measured **0 GB free of 931 GB used**,
while `C:` had 25.5 GB and `E:` had 1134 GB. The volume-full to corruption link
is an inference, not a proven cause.

Everything this project needs lives inside that image: the kit, the runner venv,
the browser binary. So the honest question was not only "is the host back" but
"**did the image come back with the same bytes**". A corrupted-then-recovered
filesystem that reports success is exactly the case where a digest comparison
earns its keep.

## Current state of the host

```
$ ssh desk 'wsl -e bash -lc "df -h / | tail -1"'
/dev/sdc  1007G  600G  357G  63% /
```

WSL starts, the root filesystem has 357 GB free, and the kit is present.

## Byte comparison against the pre-corruption record

The pre-corruption values are the ones recorded in
`recon/20261028-w01-w02-inventory.md`, committed before the incident.

| Item | Recorded 2026-10-28 | Measured 2026-10-29 | Verdict |
|---|---|---|---|
| Browser sha256 | `481fea1516a1f2b76454664272f12cd9dd1f20117b21e1f1498e08bc7f872c00` | identical | **MATCH** |
| Browser size | 269,778,136 B | identical | **MATCH** |
| Browser version | 145.0.7632.6 | identical | **MATCH** |
| Kit file count | 1,115 files | 1,115 files | **MATCH** |
| Runner interpreter | (not recorded) | Python 3.14.3 | newly recorded |

So the kit and the browser binary are byte-identical after the incident. The
recovery preserved the evidence base. This is the strongest statement available
and it is deliberately narrow: it covers the browser binary and the kit file
count, not a digest of all 1,115 files.

## Browser version: the discrepancy is now pinned, not resolved

The installed browser is Chrome for Testing **145.0.7632.6**, and it now has an
independently measured digest (above). The qualification record still claims
**155.0.8059.39**, and every `sha256` field in `chrome-versions.json` is `null`.

What this does and does not settle:

- **Settled:** which binary is on disk, its bytes, and its version.
- **NOT settled:** why the qualification record claims a different version. That
  record is not from this installation, so it cannot be corrected from here by
  guessing. It must be either re-issued against the real binary or marked
  stale by whoever owns it.
- **NOT claimed:** that 155.0.8059.39 was never downloaded. Absence of evidence
  in this kit is not evidence of absence. It may have been fetched elsewhere and
  replaced, which the kit's missing VCS metadata makes unattributable.

## Dependency lock: 3 of 5 unconstrained, now recorded

`requirements-runner.txt` pins only the top level. The live venv contained
exactly five distributions, none floating:

```
greenlet==3.5.6
playwright==1.58.0
pyee==13.0.1
typing_extensions==4.16.0
websocket-client==1.8.0
```

Recorded as `dependency-lock-runner-20261029.txt`. This closes the *recorded*
gap, not the *structural* one: the file has no per-artifact hashes, so it fixes
the version graph but cannot detect a tampered wheel at the same version. The
next action to make it strict is written into the lock file itself.

## Licence evidence: still absent, confirmed again

| Component | Result |
|---|---|
| `chrome-linux64/` LICENSE or NOTICE | **0 files** (counted, not assumed) |
| `chrome-linux64/ABOUT` | present — a copyright line plus "see chrome://credits" |
| `chrome-linux64/WidevineCdm/LICENSE` | present, but covers the Widevine CDM only |
| agent-browser LICENSE | **0 files** under its tree |

Chrome for Testing is redistributed here without its licence file. That is a
real redistribution gap and it is unchanged by this check.

## What this does NOT establish

- No manifest covering **every** kit file was produced at first; only the
  browser binary and the file count were compared. That is now closed - see the
  input manifest section below - so this line is retained only to show what the
  first pass did not do.
- No resolution of the 155.0.8059.39 claim.
- No hashes in the dependency lock.
- No browser-use or skyvern venv exists, so neither adapter environment is
  covered.
- Nothing about runtime behaviour: this is a static re-verification only, and no
  task was run. `W01` and `W02` remain **UNKNOWN** as complete goals.

---

# Addendum: immutable input manifest (same day, later)

The first pass above compared one binary and a file count. That was the weaker
half of `O01`'s positive oracle. An immutable input manifest now exists:

    recon/kit-input-manifest-20261029.tsv
    1,120 entries = 1,115 regular files + 5 symlinks
    total recorded regular-file bytes: 161,077,906
    manifest sha256: 4e2e07907e7243c59e234ddb1f7c18582228a537621b263b2dea62b7121c44d3

Generated on the host, not restated: paths and digests came from
`find`/`sha256sum`/`stat` inside the kit. The file was then transferred and its
digest recomputed locally, matching byte-for-byte, so the manifest itself has a
verified provenance.

Symlinks are recorded with their targets (`LINK:<target>`) rather than ignored.
They are part of the input: `.venv-runner/bin/python` points at `python3`,
`lib64` points at `lib`, and one interpreter alias is named `𝜋thon`. A swapped
link target changes behaviour without changing any file content, so dropping
symlinks would have hidden a real failure mode.

## The verifier is proven to discriminate

`scripts/verify_kit_manifest.py` makes the manifest usable. A verifier that
always passes is worthless, so six controls were run against the live kit:

| Control | Expected | Observed |
|---|---|---|
| real kit vs real manifest | MATCH, rc 0 | MATCH, rc 0, all counters 0 |
| one digest corrupted | DRIFT, rc 1 | DRIFT, digest mismatch 1, rc 1 |
| one symlink target altered | DRIFT, rc 1 | DRIFT, digest mismatch 1, rc 1 |
| a nonexistent path recorded | DRIFT, rc 1 | DRIFT, missing 1, rc 1 |
| malformed manifest line | FATAL, rc 2 | FATAL, rc 2 |
| manifest file absent | FATAL, rc 2 | FATAL, rc 2 |

Two defects in the first attempt were found by running it rather than by
reading it:

1. The manifest was built with `find -type f` while the verifier counted
   symlinks as files, so the first run reported DRIFT against the very tree it
   was built from. Fixed by recording symlinks explicitly on both sides.
2. The first control harness piped output through `tail`, so `rc` was `tail`'s
   exit code and reported 0 on a DRIFT run. Re-measured without pipes. This is
   the same `PIPESTATUS` mistake recorded earlier in this project; measuring an
   exit status through a pipe measures the wrong process.

## What this changes, precisely

- `O01` positive oracle: an immutable input manifest now exists and is
  verifiable. The goal is still **UNKNOWN** because O01 also requires
  historical provenance the kit cannot supply: its own `SHA256SUMS.json` records
  `run.py`, `worker.py` and `verifier.py` at 2026-10-09 digests while the live
  files are the 2026-10-13 hardened versions, and the kit carries no VCS
  metadata, so those edits remain unattributable.
- `W02`: the venv is now covered by the manifest, so the environment is
  digest-pinned in addition to the version lock. The licence gap is unchanged.
- Still not established: no rebuild-from-manifest has been attempted, so
  reproducibility is unproven; and nothing runtime was exercised.

---

# Addendum 2: the kit's own unit suite, run without contaminating it

The kit venv contains exactly five distributions and **no pytest**, so the
suite had never been executed in place. Installing pytest into that venv would
have changed the very environment the manifest above pins, so a throwaway venv
was built at `/tmp/testenv-kit` and the suite run with `PYTHONPATH` pointed at
the kit.

```
15 passed, 5 subtests passed in 1.92s
PYTEST_RC=0
```

Kit venv after the run, unchanged:

```
greenlet==3.5.6  playwright==1.58.0  pyee==13.0.1
typing_extensions==4.16.0  websocket-client==1.8.0
```

The suite is `tests/test_public_suite.py` (12 tests) and `tests/test_kit.py`
(3 tests). The 12 are the "control cases" referred to when the worker scope
guard was described as verified before deployment. Their subjects, by name,
cover exclusive account writing, fork isolation, an expired writer still
blocking until cleanup, and a synthetic end-to-end that must NOT yield a false
verification.

## What this does and does not prove

- **Does:** the guards behave as specified at unit level, from a clean run, on
  the recorded tree.
- **Does NOT:** close `O03`'s negative oracle. That oracle requires a live
  attempt to attach to the wrong target, or to launch a second browser, and to
  observe the refusal. A unit test proves the decision function; it does not
  prove the running worker reaches it. `W03` and `O03` stay **UNKNOWN**.
- **Worth noting:** `enforce_authorized_scope` is defined at
  `public_suite/worker.py:99` and referenced nowhere else in the kit, so no test
  calls it by name. The guard's behaviour is therefore covered only indirectly,
  through the public-suite tests, not by a direct unit test of that function.
  That is a concrete, closable gap for the next pass.

---

# Addendum 3: the scope guard is now directly tested, and proven to fail when weakened

Addendum 2 found that `enforce_authorized_scope` was referenced nowhere else in
the kit, so no test called it. `tests/test_authorized_scope.py` closes that.

It lives in the AUDIT repository, not the kit, on purpose: adding it to the kit
would change the tree pinned by the manifest above. An instrument must be able
to measure its subject without altering it. It skips cleanly when no kit is
importable, so it costs CI nothing and never claims a pass it did not measure.

## Results

| Run | Result |
|---|---|
| real guard, real kit | **25 passed**, rc 0 |
| guard mutated to a no-op | **15 failed, 10 passed**, rc 1 |

The mutation control is the point. With the guard replaced by `return None`, all
15 rejection tests fail while the 10 acceptance tests still pass. So the suite
detects a guard that accepts everything, and it equally detects one that refuses
everything, because every rejection is paired with an acceptance.

Coverage of the contract as written at `public_suite/worker.py:99`:

- unknown task id refused
- `task['site']` host outside the granted map refused
- verb outside the per-task allowlist refused
- `open` target host outside the granted map refused (including `127.0.0.1`,
  an SSRF-shaped input)
- every `press` key outside `{1,8,3,0}` refused, with `Enter` called out
  explicitly because a bare Enter would submit the form early
- `get`, `screenshot`, `capture` refused as capture
- good verb with bad target, and bad verb with good target, both still refused

## What this still does not prove

It proves the decision function. It does not prove the running worker reaches
it, because nothing was dispatched. `O03`'s negative oracle requires a live
attempt to attach to the wrong target or launch a second browser and observing
the refusal - that needs a grant and a runtime, and remains unproven. `W03` and
`O03` stay **UNKNOWN**.

One thing this makes cheaper to verify later: the guard takes `(task, argv)` and
raises, with no browser, no network and no filesystem dependency, so the
live-negative test can reuse these same forbidden inputs rather than inventing
new ones.

---

# Addendum 4: the kit survived the SECOND outage, and the verifier is now guarded in CI

At 08:42Z the host failed again, with a different symptom: process creation
raising `getpwuid(1000) failed 5` and `fopen(/etc/default/locale) failed 5`.
The cause was the same vhdx growth that caused the morning outage - `D:` down to
8.5 MB free with `ext4.vhdx` at 610.8 GB.

Once the host returned (D: back to 2.6 GB free, enough to start), the manifest
was re-run against the live kit:

```
manifest files : 1120
tree files     : 1120
missing        : 0
size mismatch  : 0
digest mismatch: 0
kind mismatch  : 0
unrecorded     : 0
MATCH
```

and the browser binary still hashes to
`481fea1516a1f2b76454664272f12cd9dd1f20117b21e1f1498e08bc7f872c00`.

So the kit is byte-identical after **two** separate host failures in one day.
That is the strongest statement the evidence supports, and it is still narrow:
it covers the 1,120 recorded entries, not the correctness of what those bytes do.

## The verifier now has its own tests

Proving an instrument by hand once is a one-time observation: the next edit can
weaken it and nothing notices. `tests/test_verify_kit_manifest.py` adds 14 tests
that run on synthetic trees in a tmp dir - no kit, no network, no host - so they
run in CI:

- clean tree matches
- bytecode caches ignored on both sides
- corrupted digest, size change, deleted file, extra file each detected
- `--allow-extra` permits an extra file
- changed symlink target detected
- a regular file replaced by a symlink detected as a KIND mismatch
- malformed manifest is fatal rc 2, not drift rc 1, because a broken instrument
  must not be reported as a broken subject
- missing manifest and missing kit root are fatal rc 2
- a manifest line that escapes the root is rejected
- a short sha is rejected

Each negative test asserts the specific counter rather than "nonzero exit", so a
test still passes if the right check fires for the wrong reason - it does not.

One test failed on first run and the failure was mine, not the tool's: the report
pads its column labels (`size mismatch  : 1`) and my assertion had a single
space. Assertions now read counters through a padding-insensitive pattern.
