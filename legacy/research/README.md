# herdr-research: preservation verdict

## Verdict

**PRESERVE-TO-GITHUB**, as a Git bundle recorded here as the artifact of record; the bundle file
itself is **NOT committed** to this repository (it is a binary packfile - see `legacy/README.md`
and `legacy/ARCHIVES.md`). The bundle remains on the `E:` volume at
`E:\koosh\CodeProjects\herdr-fleet\legacy\research\herdr-research.bundle`.

## The subject

`C:\Users\koosh\Agents\herdr-research` â€” a standalone git repository with its own
nested `.git`, sitting in the agent scratch area on KOOSHAPARI-DESK.

| Property | Value |
| --- | --- |
| Total files (incl. `.git`) | 124 |
| Total bytes (incl. `.git`) | 4,264,381 |
| Worktree files (excl. `.git`) | 54 |
| Worktree bytes (excl. `.git`) | 3,881,838 |
| Nested `.git` files / bytes | 70 / 382,543 |
| Commits | 2 |
| Branch | `master` |
| Nested HEAD | `e999d3bd7a71f8290758f03605c984fd217a382a` |
| Tracked files | 41 (795,311 bytes) |
| Ignored/untracked files | 13 (3086527 bytes) |
| Working tree state | clean (no modified, no untracked-but-not-ignored) |

The two commits are:

```
e999d3bd7a71f8290758f03605c984fd217a382a 2026-11-21T00:50:37-08:00 02: add companion cross-reference to 03-harness-extension
adfa1b6fee45063fe719d8402d031defc6064ebf 2026-11-21T00:48:36-08:00 research: harness/OS extension surface survey; Herdr plugin index demoted to appendix A
```

## Reasoning

**Why it is preserved.**

1. **It predates the directive.** The last commit is 2026-11-21; the operator directive
   retiring legacy herdr is 2026-11-26T07:26:46.559Z. This corpus was gathered as
   *live research into the product being retired*, not as part of the removal, so it
   is not in scope of "uninstall legacy herdr from all devices" and is **not a removal
   target**. Nothing in the removal brief lists it.
2. **It is a separate repository with real history.** Two commits of curated research
   notes about the herdr harness and OS extension surface. That history is the value;
   a flat file dump would lose it.
3. **It sits in volatile scratch.** `C:\Users\koosh\Agents\herdr-research` is under the
   agent scratch root, which is explicitly volatile and may be emptied at any time.
   GitHub is the storage of record.
4. **It is small.** The full history bundles to 282668 bytes, which is cheap to keep
   forever and far cheaper than losing it.

**Why a bundle and not a plain file copy.** A bundle preserves the commit graph,
the blobs and the branch refs in one file, and it is verifiable:

```
git bundle verify legacy/research/herdr-research.bundle
```

**Known limitation, stated plainly.** The nested `.gitignore` excludes
`index.json`, `*.tsv`, `*.csv` and several scraped HTML/JSON files. Those
13 ignored files (3086527 bytes) were never committed to the nested repo and
therefore **cannot** be represented in a git bundle. They remain only in the local
scratch directory.

The largest of them is `index.json` (1,885,995 bytes) and `rows.csv` (557,149 bytes).
These are scrape artifacts: fetched HTML pages and the TSV/CSV tables derived
from them by the corpus's own `gen-tables.ps1` / `analyze*.ps1` scripts. They are
regenerable from the upstream URLs, and the generator scripts plus the
committed summaries are in the bundle. **This is the part of the corpus that is
NOT preserved**, and it is recorded here rather than passed over in silence.

## The preserved artifact

| Property | Value |
| --- | --- |
| Path | `legacy/research/herdr-research.bundle` |
| Bytes | 282668 |
| SHA-256 | `8a892879e5bf8ab09f43f7d451369852a309c5047542a4dc759a5321664c1049` |
| Storage | NOT committed (binary packfile; kept on E: only - see `legacy/README.md`) |
| Created by | `git -C C:\Users\koosh\Agents\herdr-research bundle create <out> --all` |

## Credential scan

An unbounded `sk-` scan over the whole worktree returned 2 candidate files
(`awesome-herdr.md`, `r2-herdr-agent-usage.md`). Both were inspected and are
**false positives**: Markdown anchor slugs such as
`#task-delegation-to-other-coding-agents` and `#ask-an-agent-to-finish-setup`,
where the literal substring `sk-` is produced by the tail of the word
`task-`. No credential is present in the corpus.

## Live-source note

This corpus documents the **legacy** herdr product line. It is historical
evidence about a retired product, kept for provenance. It is not a
configuration to deploy and nothing in it should be re-applied to a live host.
