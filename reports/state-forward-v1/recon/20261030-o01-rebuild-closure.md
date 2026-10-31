# O01 rebuild closure — archive round-trip (2026-10-30)

Obligation: **O01 — Portable inventory and historical provenance**
Closure oracle (positive): resolve selected tree and immutable input manifest;
preserve searched-source exhaustion and uncertainty.
Closure oracle (negative): tampered/missing/contradictory evidence fails closed.

Supersedes the "rebuild half is structurally blocked" finding in
`20261030-o01-provenance-and-rebuild.md`. That finding was correct **at the time**:
no content-bearing archive of the kit existed. It was blocked on a missing
artifact, not a missing method — so the fix was to mint the artifact.

## The artifact

| field | value |
|---|---|
| path (desk) | `/home/kooshapari/browser-qualification/20261028-enabled-kit/kit-content-20261030.tar.gz` |
| sha256 | `6a2eb39d1a3f7c3551159f40e5c6d1e91bc8c1ca93d924858ae0d0c1a0656b11` |
| bytes | 55,640,810 (55.6 MB) |
| tar entries | 1,280 |
| exclusions | the archive itself, `__pycache__` |

### Why the venv is included

**1,082 of the kit's 1,120 manifest entries (96.6%) are `.venv-runner/**`.**
An archive excluding the venv would have "rebuilt" 38 entries and could have
been reported as a MATCH covering 3.4% of the content — technically true and
deeply misleading. The venv is ~150 MB, trivially archivable, so there was no
reason to accept the weaker test. The archive includes it.

`__pycache__` is excluded because the verifier already ignores bytecode on both
sides; excluding it cannot mask a real difference. That is a property of the
instrument, not a convenience.

## Round trip: clean extraction

```
manifest files : 1120
tree files     : 1122
missing        : 0
size mismatch  : 0
digest mismatch: 0
kind mismatch  : 0
unrecorded     : 2
MATCH
exit=0
```

The 2 unrecorded files are `kit-input-manifest-20261029.tsv` and
`scripts/verify_kit_manifest.py` — the instruments added for this audit, not kit
content. With `--allow-extra` the result is MATCH at exit 0.

**All 1,120 recorded entries reproduce from the archive with zero drift.**

## Negative control: same-size single-byte tamper

A second extraction was mutated in place — one byte flipped in `bench.py` via
`dd conv=notrunc`, size confirmed unchanged at 8547 → 8547 — then verified:

```
manifest files : 1120
missing        : 0
size mismatch  : 0
digest mismatch: 1
kind mismatch  : 0
DIGEST:
  bench.py
DRIFT
exit=1
```

Exactly one digest mismatch, and it names the file that was tampered with. The
size check could not have caught this, which is why the same-length flip was used
rather than an append.

`scripts/o01_rebuild_closure_20261030.sh` reproduces all of the above.

## What this proves

- A content-bearing archive of the kit exists and is content-addressed.
- Extracting it reproduces **every one of the 1,120 recorded entries** byte for
  byte, with no missing, size, digest or kind mismatch.
- The verification is discriminating: a single same-length byte flip yields
  exactly one digest mismatch and names the file.
- The rebuild path is now: **extract → verify → MATCH**. It requires no
  undocumented step.

## What this does NOT prove

1. **The archive was minted today (2026-10-30), not in October 2026-10-28.** It
   proves reproducibility *going forward*. It does **not** establish what
   produced the kit on the original date, because the archive did not exist then.
   Anyone claiming this is historical provenance would be overstating it.
2. **It is not an independent copy.** An archive made from the same tree it is
   meant to verify cannot detect a corruption that was already present when the
   archive was made. The manifest is the independent check, and the manifest
   itself was captured earlier — but both ultimately describe one tree.
3. **The `.venv-runner` shebangs still point at the original absolute path.**
   Byte equality is preserved under extraction, so the manifest check is valid;
   but an extracted venv at a different path is not necessarily *executable*.
   This receipt tests content identity, not runnability.
4. **The archive is on the same host and disk** as the kit. It protects against
   file-level corruption and accidental edit, not host loss.
5. **`.tools/agent-browser-linux-x64` and the browser binary** ride in the
   archive but their own upstream provenance is a separate question (see O02).

## Verdict

O01's **rebuild half is now satisfied**: an archive exists, round-trips to a full
MATCH over all 1,120 entries, and fails closed on a one-byte tamper.

O01 as a whole stays **open** on the first limitation above — the archive is
newly minted, so historical provenance for the 2026-10-28 kit remains unproven.
That is a genuine gap, not a formality, and it is now the only thing between this
obligation and closure.
