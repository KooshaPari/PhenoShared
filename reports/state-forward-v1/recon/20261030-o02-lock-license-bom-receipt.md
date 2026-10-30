# Dependency lock, license/BOM and configuration receipt — O02 (2026-10-30)

Obligation: **O02 — Transitive pins, reproducible build and licenses**
Closure oracle (positive): recreate pinned environment with artifact/license/BOM
and explicit local/cloud configuration.
Closure oracle (negative): modified binaries, unsupported dependencies and
cloud-default config rejected.

## What changed

The prior lock (`dependency-lock-runner-20261029.txt`) recorded resolved
*versions* only. It fixed the version graph but left a tampered wheel at the same
version undetectable, which is exactly the "modified binaries" case the negative
oracle rejects.

New artifact: `dependency-lock-runner-hash-strict-20261030.txt` — five
distributions, each pinned to an exact wheel sha256, in the format
`pip install --require-hashes` enforces.

## How the hashes were derived

Not remembered, not copied from a previous run:

1. Resolve for the kit's target only — CPython 3.14, linux x86_64, manylinux,
   `--only-binary=:all:` — via `pip install --dry-run --report`.
2. Download each resolved wheel and recompute sha256 independently.
3. Compare to the resolver's reported hash. **All 5 matched.**

| distribution | version | sha256 (first 16) | match |
|---|---|---|---|
| greenlet | 3.5.6 | 9a09d59bef1db94f | OK |
| playwright | 1.58.0 | c95568ba1eda8381 | OK |
| pyee | 13.0.1 | af2f8fede4171ef6 | OK |
| typing_extensions | 4.16.0 | 481caa481374e813 | OK |
| websocket-client | 1.8.0 | 17b44cc997f5c498 | OK |

## Controls

**Positive: hash-strict install succeeds offline.** In an isolated venv:

```
pip install --no-index --find-links whl --require-hashes -r sub.lock
→ exit 0; pyee==13.0.1 typing_extensions==4.16.0 websocket-client==1.8.0
```

`--no-index` proves it installed the pinned artifacts and could not have reached
a network index to substitute others.

**Negative: a one-nibble tamper is rejected.** Last hex digit changed
(`…9228` → `…9229`):

```
pip install --no-index --find-links whl --require-hashes -r bad.lock
ERROR: THESE PACKAGES DO NOT MATCH THE HASHES FROM THE REQUIREMENTS FILE …
       someone may have tampered with them.
→ exit 1
```

The mechanism discriminates. This is the "modified binaries rejected" half of
the negative oracle, demonstrated rather than asserted.

Positive and negative controls were run on the three pure-Python wheels
(`pyee`, `typing_extensions`, `websocket-client`) because the local interpreter
is 3.13 while the kit targets 3.14; the `greenlet` and `playwright` wheels
require the real target and were hash-verified but not installed locally. Stated
as a limit, not glossed over.

## License / BOM

Read from each wheel's own `dist-info` METADATA and LICENSE files, **not** from
PyPI's JSON summary — which reports no license at all for `greenlet`,
`playwright` and `typing_extensions`, so a PyPI-based BOM would have three
blanks.

| distribution | license expression | license files in wheel |
|---|---|---|
| greenlet | MIT AND PSF-2.0 | `LICENSE`, `LICENSE.PSF` |
| playwright | Apache-2.0 | `LICENSE`, `driver/package/LICENSE`, `driver/package/NOTICE`, `driver/package/ThirdPartyNotices.txt` |
| pyee | MIT | `LICENSE` |
| typing_extensions | PSF-2.0 | `LICENSE` |
| websocket-client | Apache-2.0 | `LICENSE` |

## Explicit configuration (the "no cloud default" half)

| setting | required value | why a default is rejected |
|---|---|---|
| artifact source | upstream index with `--require-hashes`, or an internal mirror serving the **same bytes** | a mirror serving different bytes fails the hash check, which is the point |
| `PLAYWRIGHT_BROWSERS_PATH` | the kit's own browser directory | unset, playwright resolves a per-user cache: undocumented local state |
| `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD` | `1` | otherwise install-time code fetches a browser the lock does not cover |
| credentials | none sourced from ambient cloud config | cloud-default config is exactly what the oracle rejects |

## What this does NOT cover

- **The browser binary.** Chrome for Testing 145.0.7632.6 and agent-browser
  0.38.2 are separate artifacts with their own digests; they are not in this
  lock. Playwright's bundled driver and its `ThirdPartyNotices` ride inside the
  pinned wheel and are covered transitively.
- **The other two venvs.** `browser-use` and `skyvern` still do not exist
  (`setup.sh` never completed), so they have no lock to make strict.
- **Redistribution.** Whether the kit must *redistribute* the notices above is a
  distribution question and it is unresolved. No local license file was found in
  the kit tree for any of the five. The licenses are established; the
  redistribution obligation is not discharged.
- **Platform generality.** The `greenlet` hash is the cp314 manylinux x86_64
  wheel. A different interpreter or platform resolves to a different artifact and
  is not covered.

## Verdict

O02 advances. The version graph is now an artifact graph with proven hash
enforcement, a BOM read from the artifacts themselves, and configuration that
must be explicit. Two items keep it open: the browser binaries are outside the
lock, and the redistribution question is unaddressed. This is a real narrowing of
"full dependency/image/license chain is unqualified" — not a closure.
