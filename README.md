# zz-archive-tmp-orphans-20261130

Preservation archive created 2026-11-30 while auditing `C:\tmp` on the Windows desk host
before that scratch directory is cleaned up.

Every branch here holds work that **could not be pushed to its original remote**, because
the original repository no longer exists (HTTP 404) or its history was force-rewritten so the
local clone has no common ancestor with it any more. In those cases each branch is a single
**snapshot commit carrying the exact tree** of the original commit, so no file content is lost.
The original commit SHA, original branch name and reason are recorded in that commit's message.

## Branch map

| Branch here | Source path | Original SHA | Original branch | Why not pushed to origin |
|---|---|---|---|---|
| `phenotype-otel/main` | `C:\tmp\cifix-terrain-otel-otel` | `a0938731` | main | `KooshaPari/phenotype-otel` returns 404 |
| `phenotype-otel/wip/2026-07-24-crlf-dirty` | `C:\tmp\cifix-terrain-otel-otel` | `544e8069` | wip/2026-07-24-crlf-dirty | repo 404 |
| `Benchora/main` | `C:\tmp\dev\Benchora-clone` | `4f8b7d67` | main | `KooshaPari/Benchora` returns 404 |
| `Benchora/fix-audit-action-pin` | `C:\tmp\dev\Benchora-clone` | `994b5437` | fix/audit-action-pin | repo 404 |
| `Eventra/main` | `C:\tmp\dev\Eventra-clone` | `98f3ea9c` | main | `KooshaPari/Eventra` returns 404 |
| `Eventra/fix-gitleaks-allowlist-historical` | `C:\tmp\dev\Eventra-clone` | `4450d4bf` | fix/gitleaks-allowlist-historical | repo 404 |
| `kmobile/main` | `C:\tmp\kmobile-clone` | `46d0b064` | main | `KooshaPari/kmobile` returns 404 |
| `kmobile/wip-2026-07-24-crlf-dirty` | `C:\tmp\kmobile-clone` | `377d0f68` | wip/2026-07-24-crlf-dirty | repo 404 |
| `heliosBench/main` | `C:\tmp\heliosBench` | `c7580191` | main | `KooshaPari/heliosBench` returns 404 |
| `kmobile-cifix/main` | `C:\tmp\kmobile-cifix-kmobile` | `eb0665c9` | main | repo 404, but this clone was complete so full history was pushed |
| `kmobile-cifix/wip/2026-07-24-crlf-dirty` | `C:\tmp\kmobile-cifix-kmobile` | `285025db` | wip/2026-07-24-crlf-dirty | repo 404, full history pushed |

## Verification performed

Each snapshot tree was compared against the source tree SHA after pushing.
All 14 comparisons matched (local tree == remote tree). No content loss.

## Preservation placed in project remotes instead

Where the project repository still exists, the work was preserved there rather than here:

- `KooshaPari/BytePort`: `preserve/2026-07-05-e2e-missing-exports`,
  `preserve/2026-07-05-skiplink-jsdoc-escape`, `preserve/main-pre-rewrite-ebe09d1b`
- `KooshaPari/Quillr`: `preserve/dependabot-eslint-8-62-1-d8ba5a4c`
- `KooshaPari/phenoDesign`: `preserve/wip-2026-07-24-dirty-local-20261130`
- `KooshaPari/Stashly`: `preserve/2026-11-30-dirty-work`,
  `preserve/2026-07-24-cargo-toml-duplicate-key`
- `KooshaPari/AgilePlus`: `fix/vitepress-custom-domain-base`,
  `fix/phenoshared-dead-dep` (pushed as real history, not snapshots)
- `KooshaPari/Tracera`: `wip/2026-07-24-dirty`, `wip/2026-07-24-crlf-dirty`
  (pushed as real history)

## Not recovered

`C:\tmp\stashly-final` was a clone with a missing `refs/` directory. Its `.git` was repaired
and the missing objects re-fetched from `KooshaPari/Stashly`; its branch
`fix/cargo-toml-duplicate-key` is now published as
`Stashly preserve/2026-07-24-cargo-toml-duplicate-key`.

## Caveat

These snapshots preserve final tree state, not the intermediate commit chain, wherever the
original ancestry had been destroyed by a force-push. That is stated in each commit message so
nobody later mistakes a snapshot for the original history.
