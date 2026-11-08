# Bundle Repair Results — 2026-11-07

Repair of the 12 bundles in `/Users/kooshapari/CodeProjects/Phenotype/archives/git-bundles-20261105/`
using the procedure in `bundle-recovery-verdict.md` (procedure B: extract pack → restore refs →
graft the missing ancestor through a temporary object alternate → re-bundle → verify by fresh clone).

Originals were read-only inputs (`grep -abo`, `tail -c`, `git bundle list-heads`); no original
bundle and no source checkout was modified. No `git gc` / `git prune` was run anywhere.

Output archive: `/Users/kooshapari/CodeProjects/Phenotype/archives/git-bundles-20261107-repaired/`
Scratch: `/Users/kooshapari/CodeProjects/temp/bundle-repair-20261107/`
Script: `temp/bundle-repair-20261107/repair.sh` (per-command timeout 300s, continues past failures)

## Headline

**8 of 12 bundles repaired into fully self-contained bundles and verified** (clone exit 0,
every declared tip present, `git fsck --connectivity-only` clean in the fresh clone).

**4 cannot be made self-contained from local data**: `PhenoProc-rb` and `zz-rich-cli-kit-rb`
(known: remote 404, object absent everywhere) plus **`Tasken-rb` and `Sidekick-rb`**, whose
"ancestor available locally" verdict does not survive the closure test. All 4 remain recoverable
to working shallow repos; only their pre-boundary ancestry is unavailable.

## Results table

| Bundle | Missing commit | Ancestor source | Repaired? | Clone exit | Commits | fsck | Output path | Errors |
|---|---|---|---|---|:--:|---:|---|---|---|
| PhenoFastMCP-rb | `986af54afa028dcf3cfda153689bb8d90b4606f4` | `Phenotype/repos/PhenoFastMCP` | YES | 0 (tips OK) | 3757 | PASS | `.../git-bundles-20261107-repaired/PhenoFastMCP-rb.bundle` | — |
| phenotype-landing-rb | `a2bcc4141ce69557f9d5f6ba795e0cf55ed5f4af` | `Phenotype/repos/chat2-recovery/landing/six-batch-candidate-20260913` | YES | 0 (tips OK) | 156 | PASS | `.../phenotype-landing-rb.bundle` | MEDIUM provenance (chat2-recovery candidate tree), as flagged in the verdict |
| Quillr-rb | `25542b28ae0fd71880c22852e535d155302bd7f2` | `Phenotype/repos/Quillr` | YES | 0 (tips OK) | 226 | PASS | `.../Quillr-rb.bundle` | — |
| Eventra-rb | `b4b69a07c10237b04ef842e76f5cb582565c8a49` | `Phenotype/repos/zz-merge-unk-Eventra` | YES | 0 (tips OK) | 132 | PASS | `.../Eventra-rb.bundle` | — |
| PhenoVCS-rb | `780bb9927808141454d8c484798738f9533da3e8` | `Phenotype/repos/PhenoVCS` | YES | 0 (tips OK) | 208 | PASS | `.../PhenoVCS-rb.bundle` | — |
| Pine-rb | `2ab582da9259e23df1ea50db0244795d4724d6e8` | `Phenotype/repos/Pine` | YES | 0 (tips OK) | 172 | PASS | `.../Pine-rb.bundle` | — |
| Stashly-rb2 | `4c90fc5a4a94827829ed71f7b5ab705ece45c0fd` | `Phenotype/repos/Stashly` | YES | 0 (tips OK) | 117 | PASS | `.../Stashly-rb2.bundle` | — |
| Stashly-rb | `64dcd8c9b9f55da58e7c43f93d5188d5242bb093` | `Phenotype/repos/Stashly` | YES | 0 (tips OK) | 117 | PASS | `.../Stashly-rb.bundle` | — |
| Tasken-rb | `6518386682bb3b2b7624ebfa17caf50ca0706aff` | `Phenotype/repos/Tasken` — **blob:none partial clone, promisor remote 404** | NO | n/a (bundle not emitted) | 106 (shallow repo) | CLEAN (shallow) | — | 323 pre-boundary objects absent locally: 0/323 present in the ancestor, 0/323 in any other local copy |
| Sidekick-rb | `8cda463b18456615467566b35a770705d5aa7e05` | `Phenotype/repos/Sidekick` — **blob:none partial clone, promisor remote 404** | NO | n/a (bundle not emitted) | 127 (shallow repo) | CLEAN (shallow) | — | 61 pre-boundary objects absent locally: 0/61 present in the ancestor, 0/61 in any other local copy |
| PhenoProc-rb | `f3c7a3169a8ef135a429b41cfd492170bf2cbd33` | none | NO (skipped per instruction) | n/a | n/a | n/a | — | Shallow-restore-only. Remote `KooshaPari/PhenoProc` 404; object absent from all 240 scanned `.git` dirs |
| zz-rich-cli-kit-rb | `562a45605151d3836327b019da1a940beb0f1f84` | none | NO (skipped per instruction) | n/a | n/a | n/a | — | Shallow-restore-only. Remote `KooshaPari/zz-rich-cli-kit` 404; object absent from all 240 scanned `.git` dirs |

`Clone exit` = `git clone <repaired.bundle>` exit code in `temp/bundle-repair-20261107/verify/<name>`;
`tips OK` = every ref from the original `git bundle list-heads` resolves to that same SHA in the clone.

Final consolidated pass over all 8 verify clones: connectivity clean in 8/8. The only non-empty
fsck output anywhere is in `verify/Stashly-rb`, which reports a single
`dangling commit c49fd4cb...` — a reachability note, not a connectivity defect (no `error`,
`fatal`, `missing`, or `broken` lines). No `git gc`/`prune` was run, so dangling objects remain
by design.

## Repaired bundle sizes (original → repaired)

| Bundle | Original | Repaired |
|---|---:|---:|
| PhenoFastMCP-rb | 29,540,802 | 50,890,233 |
| phenotype-landing-rb | 2,699,497 | 2,764,485 |
| Quillr-rb | 354,528 | 409,816 |
| Eventra-rb | 292,330 | 318,356 |
| PhenoVCS-rb | 282,091 | 394,866 |
| Pine-rb | 210,126 | 251,751 |
| Stashly-rb2 | 152,629 | 162,295 |
| Stashly-rb | 151,102 | 160,484 |

Growth is the grafted ancestry. Commit SHAs are preserved exactly; nothing was rewritten.

## Shallow-restore-only bundles (4)

These have a working shallow reconstruction under `temp/bundle-repair-20261107/`, verified by a
local clone that exits 0 with a clean `git fsck --connectivity-only`. They cannot become
self-contained without an external source (a non-shallow clone predating the 2026-11-04 sweep,
a recovered GitHub repo, or a GitHub Support undelete).

| Bundle | True shallow boundary (commit whose parent is missing) | Missing parent | Shallow repo commits |
|---|---|---|---:|
| Tasken-rb | `e2ae9c5b951f1b6f52bc7aa252a64acda314fbb0` | `6518386682bb3b2b7624ebfa17caf50ca0706aff` | 106 |
| Sidekick-rb | `b2b0debda51af89dd38f26a5fa319afa35dac35b` | `8cda463b18456615467566b35a770705d5aa7e05` | 127 |
| PhenoProc-rb | — (not reconstructed; skipped per instruction) | `f3c7a3169a8ef135a429b41cfd492170bf2cbd33` | — |
| zz-rich-cli-kit-rb | — (not reconstructed; skipped per instruction) | `562a45605151d3836327b019da1a940beb0f1f84` | — |

## Where the verdict's "ancestor available locally: YES" breaks down

`Phenotype/repos/Tasken` and `Phenotype/repos/Sidekick` are **partial clones**
(`remote.origin.promisor=true`, `partialclonefilter=blob:none`) whose promisor remote
(`https://github.com/KooshaPari/{Tasken,Sidekick}.git`) returns *Repository not found*.
The single boundary commit object happens to be present, so a `cat-file -e <boundary-sha>` check
passes — but the ancestor's *closure* is not on disk, and the dead promisor remote cannot supply it
(`fatal: could not fetch <sha> from promisor remote`).

Measured with `git cat-file --batch-check` under `GIT_NO_LAZY_FETCH=1` against every plausible
local copy (the live checkout, `temp/recovery-20261106/*-rb-repo`, `temp/recovery-20261106/verify/*`,
`temp/recovery-clean-20261106/*-rb-repo`, the original shallow `-rb` repos, the
`chat2-portfolio-audit` read-only tree): **0 of 323 Tasken objects and 0 of 61 Sidekick objects
exist anywhere locally.** No other `.bundle` or `.pack` in `Phenotype/archives`, `docs/_archive`,
or `temp` (depth 4) is a candidate source.

So a bundle-only inclusion test (`does the missing commit exist?`) is not a sufficient repair gate.
The gate that matters is **closure**: `git rev-list --objects --all --missing=print` must be empty
*with the alternate attached*. That check passed for 8 and failed for 2.

## Gotchas confirmed while doing this

1. **Mark the boundary commit in `.git/shallow`, not the missing SHA.** Writing the missing SHA
   leaves `broken link from commit <boundary> to commit <missing>`. The boundary is the commit whose
   parent is missing (found from the fsck "broken link ... to ..." line, field after the second
   `commit`).
2. **The temporary alternate must come from `git rev-parse --path-format=absolute --git-path objects`**,
   not hardcoded `<repo>/.git/objects` — the chat2-recovery candidate and worktrees resolve elsewhere.
3. **Clear `objects/info/alternates` immediately after `git bundle create`**, before verification, or
   the clone can be satisfied by objects that are not in the bundle (a false PASS). Verified bundles
   here cloned with the alternate already emptied.
4. **`git bundle verify` was not used as a gate.** The gate was clone + per-ref tip check + fsck.

## Commands used

```bash
off=$(LC_ALL=C grep -abo -m1 'PACK' "$bundle" | cut -d: -f1)
tail -c +$((off+1)) "$bundle" > pack-src.pack
git init -q --bare r.git && mv pack-src.pack r.git/objects/pack/ && git -C r.git index-pack r.git/objects/pack/pack-src.pack
git bundle list-heads "$bundle" | while read -r sha ref; do git -C r.git update-ref "$ref" "$sha"; done
printf '%s\n' "$(git -C "$anc" rev-parse --path-format=absolute --git-path objects)" > r.git/objects/info/alternates
git -C r.git rev-list --objects --all --missing=print   # must be empty
git -C r.git bundle create "$out" --all
printf '' > r.git/objects/info/alternates
git clone "$out" verify/$name && git -C verify/$name fsck --connectivity-only
```
