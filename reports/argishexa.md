# Argis + HexaKit absorption arc — report (2026-11-30)

Worker role: `argishexa`. No subagents spawned. Absorbed 7 KooshaPari repos into PhenoShared
with a loss-unacceptable policy (duplicates acceptable).

## DONE

1. **Survey** — dest PhenoShared, base `origin/main = 4b5a770e4`. All 7 GitHub repos exist,
   private. Refs captured under arc `refs/<name>.txt`.
2. **Mirror-cloned** all 7 into `refs/<name>.git` (bare).
3. **Refs preserved** — all branches/tags/PR refs fetched into `refs/absorbed/<name>/*` in
   origin, 19 tip SHAs verified present, 0 misses (pushed).
4. **Gem sweep** — blob-level vs origin/main; see table below.
5. **Content absorbed** — full tracked tree of each source committed under
   `absorption/<name>-source-20261129/` with `MANIFEST.json`; 7 commits in required a→d order.
6. **PR opened** — `KooshaPari/PhenoShared` from `absorb/argishexa-20261129` into `main`.
7. **iCloud bundles** — all 7 created + `git bundle verify` OK + restore-clone commit counts
   match master. Dir: `~/Library/Mobile Documents/com~apple~CloudDocs/off-machine-bundles/20261130/`.
8. **Archive** — `argis-extensions` and `hexakit` archived (deletion deferred to operator).

## Gem sweep (blob-level vs origin/main 4b5a770e4)

| ord | source | sha | files | already present | blob-novel | novel real-module |
|-----|--------|-----|-------|-----------------|-----------|-------------------|
| a | argis-extensions-preserved-20261114 | e688474e | 1629 | 1181 | 448 | 445 |
| b | audit-snapshot-argis | 16ed7075 | 1613 | 1173 | 440 | 437 |
| b | audit-snapshot-HexaKit | b4a34e21 | 3308 | 2777 | 531 | 524 |
| c | zz-argis-extensions | 1f50b695 | 304 | 295 | 9 | 9 |
| c | zz-HexaKit | 856c62de | 358 | 341 | 17 | 17 |
| d | argis-extensions | 833be4c4 | 1626 | 1176 | 450 | 447 |
| d | hexakit | 914022e0 | 3794 | 3173 | 621 | 611 |

Reading: zz-* are audit snapshots adding 9/17 novel source files (provenance only). The three
argis fork points each carry ~448 novel files beyond the prior `crates/argis-extensions` partial
absorb. hexakit/audit-snapshot-HexaKit carry ~621/531 novel beyond `crates/hexa-kit`.

## Repo state (all private)

| repo | archived | note |
|------|----------|------|
| argis-extensions | TRUE | archived this arc; delete deferred |
| hexakit | TRUE | archived this arc; delete deferred |
| audit-snapshot-argis | TRUE | pre-existing archive |
| audit-snapshot-HexaKit | TRUE | pre-existing archive |
| argis-extensions-preserved-20261114 | TRUE | archived (live 05:11Z) |
| zz-argis-extensions | TRUE | archived (live 05:11Z) |
| zz-HexaKit | TRUE | archived (live 05:11Z) |

All 7 are now private + archived. Per-repo delete authorisation sheet:
`reports/argishexa-auth-list.md`. No deletion performed; `gh repo delete` stays operator-gated.

## Untouched

Tracera, zz-ref-HeliosLite, zz-aa-dep-AirLock, all rb-archive repos.
