# Archive of recovered content — 2026-11-08

Source: `~/CodeProjects/temp` and `~/CodeProjects/Exports` on this Mac.
Reason: the operator asked for all constrained work in those two directories
to be wrapped up and pushed to cloud so the directories could be cleared off device.

## What is here

| Path | What it is | Why it had to be kept |
|---|---|---|
| `git-bundles/Sidekick-rb.bundle` | cloneable bundle of `Sidekick-rb` | Only cloneable copy of the `pr-work` branch (`a861cfe3b`). Upstream `KooshaPari/Sidekick` is gone; the `Sidekick-archive-20261106` mirror does not contain that branch; the durable worktree tarball has 0 `.git` entries. |
| `git-bundles/Tasken-rb.bundle` | cloneable bundle of `Tasken-rb` | Same situation for the `pr-99-work` branch (`fd22d2120`); upstream `KooshaPari/Tasken` is gone. |
| `git-bundles/Authvault-backup.bundle` | bare bundle | No source repo was identified for it, so no other durable copy exists. |
| `stashes/` | stash patches from `stash-preserved-20261106` | Stash patches were never pushed anywhere by git. |
| `forensics/` | bundle-repair verdicts, preservation manifests, desk triage | These are the documents that establish what the bundles are and why the 20251105 bundles do not clone. |
| `exports-small/` | small Exports subtrees and session walkthrough HTML | Rendered evidence and preserved exports that fit in git. |

## What is NOT here, and where it went instead

Anything over 100 MB, or holding credentials, went to the private Cloudflare R2
bucket `phenotype-preservation` under prefix `exports-20261108/`:

| R2 object prefix | Content |
|---|---|
| `harvest-mac-20261014/` | the 5.3 G prompt harvest (index.sqlite + prompts.ndjson + redaction_report.json) |
| `gemini-20261010/`, `claude-20261010/` | the Takeout exports the research ledger was built from |
| `sessionA-cockpit/` | cockpit render plus the nested `phenoreg` repo |
| `session_ledger.sqlite` | the live session ledger |
| `chatgpt-index/` | the ChatGPT conversation index |
| `temp-lob-archives/` | 2.0 G of 2026-08-10 lobe archives, not regenerable from any live repo |
| `temp-fleet-rebase/` | the 20 source clones behind all 12 preserved work branches |
| `temp-stash-preserved/`, `temp-imessage-asks/`, `temp-config-backups/` | stashes, message data, and config backups (the last contains key material) |

Each R2 prefix holds 256 MiB parts, a `SHA256SUMS` manifest, and a per-file
inventory. Every part was verified by sha256 against the manifest, and each
upload was confirmed by a byte-for-byte round trip.

## Restoring a bundle

```bash
git clone https://github.com/KooshaPari/exports-temp-archive-20261108.git
cd exports-temp-archive-20261108
git clone git-bundles/Sidekick-rb.bundle Sidekick-rb
```

The 2025-11-05 bundles under `KooshaPari/work-archive-20251105` are a
different set: all 12 pass `git bundle verify` but all 12 fail `git clone`
with exit 128, because each source was a shallow clone missing exactly one
shallow-boundary parent commit. See `forensics/bundle-recovery-verdict.md`.

## Provenance

Classification report: `exports-temp-archive-20261108-classification` in
`KooshaPari/analysis-archive` at `reports/temp-classification.md`.
