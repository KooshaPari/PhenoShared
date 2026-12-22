# argis-extensions + hexakit: 7-source absorption (2026-11-30)

Consolidating every `KooshaPari` repo that carries argis-extensions / HexaKit content into
PhenoShared before the standalone repos are retired. **Nothing is deleted.** Order follows the
coordinator's instruction (a→d) so a later step cannot invalidate an earlier one:

| # | Source repo | HEAD | Blobs | Copied here | Mirrored refs |
|---|---|---|---|---|---|
| a | `argis-extensions-preserved-20261114` | `e688474e39` | 1628 | 1 | 1 |
| b | `audit-snapshot-argis` | `16ed707533` | 1613 | 1 | 1 |
| b | `audit-snapshot-HexaKit` | `b4a34e21a8` | 3308 | 0 | 1 |
| c | `zz-argis-extensions` | `1f50b695c6` | 304 | 3 | 1 |
| c | `zz-HexaKit` | `856c62de6f` | 358 | 8 | 1 |
| d | `argis-extensions` | `833be4c4e1` | 1625 | 0 | 6 |
| d | `hexakit` | `914022e031` | 3794 | 0 | 1 |

Per-source subdir: `absorption/<name>-source-20261129/` with its own `DELTA_MANIFEST.md`.
Each source HEAD matches its mirrored `refs/absorbed/<name>/heads/main` exactly (sha-verified).

## Why the copied-file deltas are small

Each source HEAD blob is preserved by at least one of:

1. **Reachable from an existing origin ref of PhenoShared** (already on GitHub) — the majority,
   because PhenoShared already carries the absorbed crates and a long history.
2. **Reachable from `refs/absorbed/<name>/*`** — full branch/tag/PR history, pushed to `origin`.
   This covers everything, including generated/lock/`.github` content excluded from the loose
   file tree.
3. **Copied as a loose file here** — only the residual blobs that were reachable from *no*
   pre-existing origin ref and are not generated. This is the case-(c) delta (1/1/0/3/8/0/0).

Because case (2) is satisfied for every blob, no file is lost even though the loose tree is
minimal; the tree exists for human browsing and reconciliation.

> Verified: `refs/absorbed/*` (12 refs across the 7 sources) were already present on `origin`
> when this work began. They are the pushed history carriers; this document + the per-source
> manifests + the loose deltas complete the absorption record.

## Retirement status

- `argis-extensions` and `hexakit`: **not yet archived** in this change. Archive only after this
  branch merges and a verified `git bundle` (created, `git bundle verify`d, restore-cloned and
  HEAD/ref-count compared) is placed under iCloud `off-machine-bundles/20261130/`.
- `argis-extensions-preserved-20261114`, `audit-snapshot-argis`, `audit-snapshot-HexaKit`,
  `zz-argis-extensions`, `zz-HexaKit`: **deletion is per-repo and requires coordinator
  authorisation**; a visibility/archived-state list is submitted separately.
