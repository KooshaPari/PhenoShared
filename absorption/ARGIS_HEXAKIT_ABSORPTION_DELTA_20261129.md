# argis-extensions + hexakit: final absorption delta (2026-11-29)

Provenance record for retiring the standalone repos `KooshaPari/argis-extensions` and
`KooshaPari/hexakit` into PhenoShared. Both were first absorbed on 2026-09-15 (commit
`52abbd5`, `crates/argis-extensions`, `crates/hexa-kit`). A later audit found the
absorption was **partial**: most content is present in PhenoShared (frequently newer, after
`cargo fmt` and dependabot), but a set of files existed **only** in the standalone repos, and
some files had **diverged** (PhenoShared version differs).

This directory preserves every such file verbatim (byte-for-byte `git cat-file -p` of the
standalone HEAD blob) so nothing is lost when the standalone repos are retired.

## What was preserved

| Repo | Blobs at HEAD | Preserved here | Excluded (generated/infra) |
|---|---|---|---|
| argis-extensions | 1625 | 49 | 56 |
| hexakit | 3794 | 47 | 54 |

`excluded` = lockfiles, `*.lock`/`*.sum`, root `.gitignore`/`.gitattributes`, root `.github/`,
and `node_modules` — regenerable or not source. A blob was also skipped if an
identical-after-whitespace-normalisation copy already existed in PhenoShared.

The preserved trees live at:

- `absorption/argis-extensions-source-20261129/`
- `absorption/hexakit-source-20261129/`

Both are in the `[workspace] exclude` list in `Cargo.toml` because they carry stray
manifests that are not workspace members.

## Notable divergent content (read these if reconciling)

hexakit:
- `crates/phenotype-compliance-scanner/phenotype-compliance-scanner/src/lib.rs` — standalone
  is 246 lines; PhenoShared's copy is 123. **Standalone is the more complete version.**
- `libs/nexus/src/lib.rs` — standalone 1 line vs PhenoShared 28.
- `scripts/audit-tools/` (`pheno_drift_detector.py`, `pheno_framework_lint.py`,
  `pheno_predict.py`, `tests/`, READMEs, SPECs) — not present in PhenoShared.
- `tools/golangci-ext/` (`.golangci.yml`, `Makefile`, `README.md`, `codecov.yml`).
- `templates/hexagon/typescript/package.json`, `templates/typescript/package.json`.
- `docs/governance/ADR-002`, `ADR-003`; `docs/absorption/zen/ARCHIVED-zen.md`.
- A set of `scripts/*.sh` / `*.py` (bootstrap, dev-up, evidence, governance validation,
  worktree health, orb up/down, extract-intent-prompts).

argis-extensions:
- `slm-server/scripts/install-windows.ps1`.
- Per-subcrate `.github/` (workflows, CODEOWNERS, ISSUE/PULL templates, dependabot) under
  `pheno-config/`, `pheno-errors/`, `pheno-port-adapter/`, etc.
- `argis-monitor/src/{alerts,poller}.rs`, `deny.toml.bak`, `.grade-reports/*.raw`,
  `templates/.github/workflows/*`, top-level `README.md`, `docs/INDEX.md`, `.gitmodules`.

## Retirement status

- **Archive (reversible):** pending — `gh repo archive` for both standalone repos.
- **Delete (irreversible):** deliberately NOT done here; escalated for explicit operator
  confirmation. The standalone repos are also the provenance for
  `zz-argis-extensions` / `zz-HexaKit` / `audit-snapshot-*` /
  `argis-extensions-preserved-20261114`, which are untouched.
