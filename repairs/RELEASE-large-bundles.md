# Large KEEP-repo bundles live in a GitHub Release, not in git

**Release:** https://github.com/KooshaPari/phenotype-archives-20261108/releases/tag/estate-preservation-20261110
**Assets:** 66 files, 4,026 MiB total (65 bundle-part assets + 2 manifests, one manifest uploaded under a
disambiguated name because two distinct `MANIFEST-large.md` files exist in the tree).

## Why a release

The 8 largest KEEP-repo bundles are 4.0 GB across 48 `.partNN` files. Pushing them as a single git
commit does not work and never will on this connection:

```
send-pack: unexpected disconnect while reading sideband packet
fatal: the remote end hung up unexpectedly
```

That failure took 45 minutes to reach, and `git push` cannot resume. A release asset uploads
per file, so a failure costs one file, not the whole transfer. It also keeps this repo clonable:
a 5 GB pack per clone is not a viable long-term home for an archive that is read rarely.

## Where the bytes are

| Location | What it holds | Status |
|---|---|---|
| Release `estate-preservation-20261110` | all 65 bundle parts + both manifests | **off-machine canonical copy** |
| Local branch `archive-local-bundles-20261111` | the same 4.0 GB as git objects | local provenance copy; do not delete until the release is re-verified |
| This branch (`main`) | manifests + this document, no bundle blobs | versioned record |

The bundles are **not** in `main`'s history. `repairs/bundles-kkeep/large/.gitignore` keeps
`*.part*` out of git so nobody re-adds 4 GB by accident.

## Restore

Each `.bundle` is a full git bundle carrying every branch of its repo at the tip oid recorded in the
manifest. Multi-part bundles must be reassembled in part order first:

```bash
gh release download estate-preservation-20261110 \
  --repo KooshaPari/phenotype-archives-20261108 \
  --pattern 'PhenoMLX-temp.bundle.part*' --dir .
cat PhenoMLX-temp.bundle.part* > PhenoMLX-temp.bundle
git bundle verify PhenoMLX-temp.bundle
git clone PhenoMLX-temp.bundle PhenoMLX-temp
```

Verification performed on upload: every asset's byte size was compared against its local source
file. Restore rehearsal runs `git bundle verify` and a real `git clone` on bundles downloaded
straight from the release, so "present" is never mistaken for "usable".

## Artifact note

The large set was originally built into the working tree and committed locally. Switching branches
to publish `main` removed those files from the working tree (they were tracked on the old branch).
No content was lost: the blobs remain in the object store (verified by size and content hash) and
the release holds an independent copy.
