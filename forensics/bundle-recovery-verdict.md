# Bundle Recovery Verdict — git-bundles-20261105

Read-only forensic pass, 2026-11-07. Nothing in the archive or in any source
checkout was modified. All experiments ran in `~/CodeProjects/temp/`.

Archive: `/Users/kooshapari/CodeProjects/Phenotype/archives/git-bundles-20261105/`
12 `*.bundle` files, `RESTORE.md`, `repos.tsv`, `push-results.txt`, plus 24
metadata-only directories (they contain `branch`, `HEAD`, `status.txt`,
`unpushed-log.txt`, `dirty.patch` — **no `.git`**, so they are not restorable
repos themselves).

---

## Headline

**`git bundle verify` is a header-only check and is worthless as a health gate.**
It passes on all 12 bundles ("records a complete history") while all 12 fail
`git clone` with exit 128. RESTORE.md line "Bundles verified: all 12 pass
`git bundle verify`" is factually true and evidentially empty. That single
sentence is the entire basis of the "self-contained and verified" claim, and it
is why the claim is contradicted.

**Root cause (confirmed, not inferred):** every `-rb` source checkout was a
**shallow clone**. `git bundle create` run in a shallow repository writes a
bundle whose header declares no prerequisites, but whose packfile simply stops
at the shallow boundary. `verify` reads only the header; `clone` walks parents
and dies at the boundary.

Shallow boundary counts in the archived sources
(`~/CodeProjects/temp/home-reorg-20261103/work-scratch/.fleet-rebase/*-rb`):
11 of 12 have 1 boundary commit; `phenotype-landing` has 2 (the second is
already satisfied inside the pack — only 1 object is actually missing).

**Each bundle is missing exactly one commit object.** Everything from the
boundary forward is present and intact. The preserved work branches are
**complete** — the loss is pre-boundary ancestry only.

---

## Per-bundle table

Missing object = the single shallow-boundary parent commit that makes the
bundle non-cloneable. `reachable_objs` = objects present in the pack.

| Bundle | Size (B) | `bundle verify` | `clone` | Missing commit | Reachable objs | Ancestor available locally? | Repair path | Confidence |
|---|---:|:--:|:--:|---|---:|---|---|---|
| PhenoFastMCP-rb | 29,540,802 | PASS | exit 128 | `986af54a` | 261 | YES — `repos/PhenoFastMCP` (`main`) | Graft + rebundle | HIGH |
| zz-rich-cli-kit-rb | 13,996,797 | PASS | exit 128 | `562a4560` | 133 | **NO** | Unrecoverable to self-contained; shallow-restore only | HIGH |
| PhenoProc-rb | 11,216,512 | PASS | exit 128 | `f3c7a316` | 101 | **NO** | Unrecoverable to self-contained; shallow-restore only | HIGH |
| phenotype-landing-rb | 2,699,497 | PASS | exit 128 | `a2bcc414` | 106 | YES — `repos/chat2-recovery/landing/six-batch-candidate-20260913` | Graft + rebundle | MEDIUM |
| Tasken-rb | 424,606 | PASS | exit 128 | `65183866` | 105 | YES — `repos/Tasken` (`main`) | Graft + rebundle | HIGH |
| Sidekick-rb | 371,720 | PASS | exit 128 | `8cda463b` | 126 | YES — `repos/Sidekick` (`main`) | Graft + rebundle | HIGH |
| Quillr-rb | 354,528 | PASS | exit 128 | `25542b28` | 156 | YES — `repos/Quillr` (`main`) | Graft + rebundle | HIGH |
| Eventra-rb | 292,330 | PASS | exit 128 | `b4b69a07` | 124 | YES — `repos/zz-merge-unk-Eventra` (`main`) | Graft + rebundle | HIGH |
| PhenoVCS-rb | 282,091 | PASS | exit 128 | `780bb992` | 105 | YES — `repos/PhenoVCS` | Graft + rebundle | **VERIFIED** |
| Pine-rb | 210,126 | PASS | exit 128 | `2ab582da` | 119 | YES — `repos/Pine` (`main`) | Graft + rebundle | HIGH |
| Stashly-rb2 | 152,629 | PASS | exit 128 | `4c90fc5a` | 104 | YES — `repos/Stashly` (`main`) | Graft + rebundle | HIGH |
| Stashly-rb | 151,102 | PASS | exit 128 | `64dcd8c9` | 106 | YES — `repos/Stashly` (`main`) | Graft + rebundle | HIGH |

Exact clone failure on every bundle, identical shape:

```
error: Could not read <missing-sha>
fatal: Failed to traverse parents of commit <boundary-sha>
fatal: remote did not send all necessary objects
```

Tally: **1 cloneable bundle = 0. 12 uncloneable. 10 repairable to fully
self-contained. 2 not repairable from local data.** No bundle is
hyperbolically "corrupt" — the packfiles index cleanly and every declared ref
resolves; they are simply not self-contained.

---

## Two distinct outcomes (do not conflate them)

### A. The preserved work is NOT lost — for any of the 12

Proven on `Eventra-rb`. Reconstruct the objects, then mark the boundary commit
as shallow:

```bash
# 1. extract and index the pack from the bundle
off=$(LC_ALL=C grep -abo -m1 'PACK' Eventra-rb.bundle | cut -d: -f1)
tail -c +$((off+1)) Eventra-rb.bundle > p.pack
git init -q --bare r.git
cp p.pack r.git/objects/pack/pack-src.pack
git -C r.git index-pack r.git/objects/pack/pack-src.pack

# 2. restore every declared ref
git bundle list-heads Eventra-rb.bundle |
  while read -r sha ref; do git -C r.git update-ref "$ref" "$sha"; done

# 3. declare the boundary commit shallow (its parent is the missing object)
echo <boundary-sha> > r.git/shallow
```

Result (measured):

| Check | Before shallow marker | After shallow marker |
|---|---|---|
| `git fsck --connectivity-only` | `broken link ... missing commit b4b69a07` | **empty (clean)** |
| `git clone` from reconstructed repo | n/a | **exit 0, 125 commits** |
| `work-79` tip | present | **`0d03630 Merge branch 'main' into work-79`** |
| files at tip | 130 | 130 |

This procedure is generic and applies to all 12 bundles. It produces a
**working shallow repo** with all refs and all file content, not a
self-contained bundle.

### B. Only 10 of 12 can become self-contained bundles again

For those 10, the missing ancestor exists in a live checkout. Graft it in with
a **temporary object alternate** (a plain `git fetch` does NOT work — see
gotcha below), then re-bundle:

```bash
echo "$PWD/../../../Phenotype/repos/PhenoVCS/.git/objects" > r.git/objects/info/alternates
git -C r.git rev-list --objects --all --missing=print | grep -c '^?'   # -> 0
git -C r.git bundle create PhenoVCS-repaired.bundle --all
: > r.git/objects/info/alternates            # drop the dependency
```

Measured on `PhenoVCS-rb`:

* `missing` count: 1 → **0**
* re-bundled size: **394,866 B** (vs 282,091 B original)
* `git clone PhenoVCS-repaired.bundle` → **exit 0, 208 commits**
* `work-147` tip → **`dae89b6 Merge branch 'main' into work-147`**
* `git fsck` in the clone → **clean**
* fsck in the reconstruct repo reports only dangling commits (harmless)

So yes, the exact repair is validated round-trip, including a clean fsck in the
restored clone. Commit SHAs are preserved; nothing is rewritten.

`phenotype-landing` is MEDIUM confidence only because its ancestor was found in
a `chat2-recovery` candidate tree rather than a canonical checkout — the object
is present, but provenance of that tree should be sanity-checked before trusting
it as the authoritative ancestor.

### C. Two bundles cannot be made self-contained from local data

| Bundle | Missing commit | Remote |
|---|---|---|
| PhenoProc-rb | `f3c7a3169a8ef135a429b41cfd492170bf2cbd33` | `KooshaPari/PhenoProc` → **Repository not found** |
| zz-rich-cli-kit-rb | `562a45605151d3836327b019da1a940beb0f1f84` | `KooshaPari/zz-rich-cli-kit` → **Repository not found** |

Scanned 240 `.git` directories under `Phenotype/repos` and `temp` (depth 5):
**no local copy of either object.** They were never present in any non-shallow
clone on this machine, so no amount of local work recovers them. The 78 and 2
unpushed commits respectively are still fully recoverable (procedure A); only
the pre-boundary ancestry is gone. To make these two self-contained you need an
**external backup** — a machine that held a full (non-shallow) clone before the
2026-11-04 shallow-clone sweep, or a recovered GitHub repo (rename/transfer, not
deletion), or a GitHub Support undelete.

---

## Remote status (measured today, `git ls-remote`)

| Remote | Result |
|---|---|
| `KooshaPari/Pine` | **REACHABLE** — HEAD `c8e6f01c79` |
| Eventra, PhenoFastMCP, PhenoProc, phenotype-landing, PhenoVCS, Quillr, Sidekick, Stashly, Tasken, zz-rich-cli-kit | `ERROR: Repository not found` (exit 128) |

`push-results.txt` recorded the same 404s on 2026-11-04; they are still 404.
So for 10 of 12 bundles the remote is **not** a repair path — only Pine has a
live remote, and Pine's missing ancestor is already local anyway.

---

## Answers to the specific questions asked

**What would be needed to make each bundle self-contained again?**
Add the one missing commit object plus its ancestry, then re-bundle.

* 10 bundles: the object exists in a local canonical checkout → graft via a
  temporary alternate, re-bundle. Proven end-to-end on PhenoVCS.
* PhenoProc, zz-rich-cli-kit: object exists nowhere locally and the remote is
  404 → needs external backup / GitHub undelete. Not obtainable from this
  machine.

**Would `git bundle create` from the local checkout be a valid replacement?**

**No — not on its own, for any of the 12.** Every bundle tip is **absent** from
the corresponding live checkout:

```
PhenoFastMCP  e7a778c2  TIP_ABSENT        Quillr     73554aa1  TIP_ABSENT
PhenoVCS      dae89b67  TIP_ABSENT        Sidekick   a861cfe3  TIP_ABSENT
Pine          ba1f28b8  TIP_ABSENT        Stashly    e30eab1b  TIP_ABSENT
Tasken        fd22d212  TIP_ABSENT        Stashly2   b32c3e32  TIP_ABSENT
                                          Eventra    0d036303  TIP_ABSENT (in zz-merge-unk-Eventra)
```

The work branches (`work-79`, `work-4`, `pr-work`, `pr-99-work`, …) exist
**only** inside the bundles and the shallow `-rb` checkouts. A blanket
`git bundle create --all` in the live checkout would produce a pristine
main-only bundle with **zero** of the preserved work. The bundle objects must
be the base, and the local checkout contributes only the graft.

---

## Gotchas worth recording

1. **`git bundle verify` is not a health check.** Use `git clone --bare` +
   `git fsck --connectivity-only` (or pack-import + `rev-list --missing=print`).
   Any archive claim resting on `bundle verify` should be re-derived.
2. **`git fetch <local-path> <raw-sha>` does not graft an unreachable ancestor.**
   It failed with `fatal: bad object` / `did not send all necessary objects`
   even though the object was reachable from `refs/heads/main`. A refspec fetch
   of all heads also left `missing=1`. The **object alternate** approach is the
   one that works.
3. **Restoring a shallow-origin bundle requires writing `.git/shallow`** with
   the *boundary* commit (the one whose parent is missing), not the missing SHA
   itself. Using the wrong SHA leaves the same `missing commit` fsck error.
4. The boundary commit is not discoverable from the bundle header. Read it from
   the clone error (`Failed to traverse parents of commit X`) or from
   `rev-list --all --missing=print` while walking the parent of the reported
   missing object.
5. Archive directories named `work-scratch__*-rb` are **metadata, not repos**.
   The actual shallow repos live at
   `temp/home-reorg-20261103/work-scratch/.fleet-rebase/*-rb`.
6. `temp/recovery-20261106/*-rb-repo` and `temp/recovery-clean-20261106/*-rb-repo`
   are **copies of the same broken object sets** (`shallow=n` but byte-identical
   ref counts to the bundles). They are *not* a repair source; the `shallow=n`
   flag is misleading because the copy dropped the shallow file without
   acquiring the boundary commit.

---

## Recommended remediation order

1. Fix RESTORE.md first — it currently asserts a false integrity claim and
   would cause a future operator to delete the one good copy of the work.
2. Run procedure A for all 12 into a fresh location. This is lossless and
   independent of remote availability. Verify each with
   `git fsck && git log --oneline -1 <work-branch>`.
3. Run procedure B for the 10 with local ancestors → 10 genuinely
   self-contained bundles, verified by a fresh clone + fsck.
4. For PhenoProc and zz-rich-cli-kit: mark them `SELF-CONTAINED: NO` in
   RESTORE.md, and pursue an external backup source. Their work content is
   already safe after step 2.
5. Add a real gate to any future archive step: a bundle is only "verified" if
   `git clone --bare` succeeds **and** `git fsck` in the clone is clean.
