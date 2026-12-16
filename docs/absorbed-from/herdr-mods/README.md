# herdr-mods -> PhenoShared absorption

**Source repository:** `KooshaPari/herdr-mods` (desk worktree `C:\Users\koosh\CodeProjects\herdr-mods`)
**Source branch:** `feat/plugin-host`
**Disposition:** `ABSORB` into `absorption/herdr-mods/`
**Destination:** `KooshaPari/PhenoShared`
**Decision:** Operator-approved absorption (2026-12-16); no new `KooshaPari/herdr-mods` repository is being created.

## Source commits

| Commit | Author | Author date | Subject |
|---|---|---|---|
| `d969bf331691d839560fcb0a9cb5a5e74646d7b7` | Koosha Paridehpour <42529354+KooshaPari@users.noreply.github.com> | 2026-12-09 03:38:54 -0800 | `feat: add config-driven Herdr plugin host` |
| `db95b919abac6fde40a11e196accdff9debcf4e3` | Koosha Paridehpour <42529354+KooshaPari@users.noreply.github.com> | 2026-12-10 19:30:19 -0800 | `docs: refine plugin host upstream boundary` |
| `2d8d15f29a3494887c85b90e5a98a60786b72638` | Koosha Paridehpour <42529354+KooshaPari@users.noreply.github.com> | 2026-12-10 19:35:57 -0800 | `fix: wire plugin host to live Herdr state APIs` |

## Absorbed files

The source README and plugin host are retained under `absorption/herdr-mods/`. Paths changed by later approved commits were copied from the final commit, preserving the approved history's final state.

| Destination path | Source path | Source revision |
|---|---|---|
| `README.md` | `README.md` | `d969bf3` |
| `docs/plugins-design.md` | `docs/plugins-design.md` | `2d8d15f` |
| `herdr-plugins/core.js` | same | `d969bf3` |
| `herdr-plugins/main.js` | same | `2d8d15f` |
| `herdr-plugins/mod.json` | same | `d969bf3` |
| `herdr-plugins/package.json` | same | `d969bf3` |
| `herdr-plugins/plugins.json` | same | `d969bf3` |
| `herdr-plugins/plugins/revive.js` | same | `d969bf3` |
| `herdr-plugins/plugins/state-sync.js` | same | `2d8d15f` |
| `herdr-plugins/tests/plugins.test.js` | same | `2d8d15f` |

The imported docs describe behavior and upstream boundaries; they are retained as source documentation. The host configuration is the shipped plugin manifest (`plugins.json`), not a Jcode configuration. A bounded scan found no obvious credential patterns or private tailnet addresses in the absorbed tree.

## Source preservation

The source worktree/branch and all three source commits remain intact. This absorption copies their content and does not archive or delete the source repository. No new repository was created.

## Verification on 2026-12-16

All ten canonical imported files were SHA-256 compared with `git show
2d8d15f:<source-path>` on desk Windows and match byte-for-byte. Five JavaScript
syntax checks, three JSON parses and all eight plugin tests passed on desk
Windows (Node v26.12.1). No application or live layout was launched or changed.

The stalled worker also left obsolete root-level copies at `absorption/README.md`,
`absorption/docs/` and `absorption/herdr-plugins/`. These were preserved outside
the worktree in the task scratch directory, not imported a second time. The
canonical import is only `absorption/herdr-mods/`. The retained source README
mentions other source-repository mods that are outside this three-commit import.
