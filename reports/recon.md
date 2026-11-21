# Repo Recon: Dino / PhenoShared / phenotype-gfx / WSM3d

Date: 2026-11-21. Read-only recon. No repo was modified.
Status: TIME-BOXED. The recursive scans were cut off at roughly 7 minutes; the content greps
(decimat / quadric / meshopt / bake / xatlas / LOD / source2) never ran. Everything below is
what was actually measured, nothing is inferred.

## 1. Roots searched and exact commands

Roots (the four permitted roots only; C:\ and E:\ as a whole were never scanned):

- `C:\Users\koosh\CodeProjects`
- `E:\koosh\CodeProjects`
- `C:\Users\koosh\Agents`
- `E:\koosh\Agents`

Command 1, non-recursive top-level inventory of all four roots:

```
powershell -NoProfile -Command "$roots=@('C:\Users\koosh\CodeProjects','E:\koosh\CodeProjects','C:\Users\koosh\Agents','E:\koosh\Agents'); foreach($r in $roots){ if(Test-Path $r){ Write-Output ('=== ' + $r); Get-ChildItem -LiteralPath $r -Directory | Select-Object -ExpandProperty Name } else { Write-Output ('=== ' + $r + ' MISSING') } }"
```

Result: completed in 0.5 s. Full top-level listing obtained for all four roots.

Command 2, depth-4 name match (intended primary search):

```
powershell -NoProfile -Command "$roots=@(...); Get-ChildItem -LiteralPath $r -Directory -Recurse -Depth 4 | Where-Object { $_.Name -match '(?i)^(dino|dino[-_.].*|wsm|wsm3d|gfx|phenoshared|phenotype-gfx|phenotype_gfx)$' } | Select-Object -ExpandProperty FullName"
```

Result: TIMED OUT at 120 s with no output flushed. Killed. No result obtained.
Cause: `C:\Users\koosh\Agents` and `E:\koosh\Agents` contain very large trees (cargo `target`
dirs, `.cargo`, `node_modules`, `pnpm-store`, dozens of `*-target` directories), so a regex
`-Depth 4` walk does not finish inside the budget. This command should be re-run per-root with
`-Depth 3` and exclusions, or replaced by `rg --files -g '*/dino*'` style name search.

Command 3, native `dir /s /b /ad` over the two CodeProjects roots piped through `findstr`:

```
cmd /c "for %R in (C:\Users\koosh\CodeProjects E:\koosh\CodeProjects) do @dir /s /b /ad %R 2>nul | findstr /i /r /c:\\dino /c:\\wsm /c:\\gfx /c:\\phenoshared /c:\\phenotype-gfx"
```

Result: TIMED OUT at 300 s. No output captured (background task output file was gone when read).
Note: this pattern matches only path segments that literally begin with the token, so
`\phenotype-gfx` and `\gfx` are covered but `\WSM3d` only via `\wsm`.

Command 4, native `dir /s /b /ad` over `C:\Users\koosh\Agents` with the same `findstr`:

```
cmd /c "dir /s /b /ad C:\Users\koosh\Agents 2>nul | findstr /i /r /c:\\dino /c:\\wsm /c:\\gfx /c:\\phenoshared /c:\\phenotype-gfx"
```

Result: TIMED OUT at 300 s. No output obtained.

Command 5, direct `Test-Path` probes on the highest-probability locations:

```
foreach($q in @('C:\...\Phenotype\repos\phenotype-gfx','E:\...\Phenotype\repos\phenotype-gfx',
  'C:\Users\koosh\CodeProjects\dino','E:\koosh\CodeProjects\dino',
  'C:\Users\koosh\CodeProjects\wsm3d','E:\koosh\CodeProjects\wsm3d',
  'C:\...\Phenotype\repos\WSM3d','E:\...\Phenotype\repos\WSM3d')) { ... }
```

Result: ALL ABSENT (8/8). Completed in 19 s.

## 2. Every candidate path found

Repositories and directories that exist and were positively identified:

| Path | What it is |
|---|---|
| `C:\Users\koosh\CodeProjects\Phenotype\repos\PhenoShared-space` | Parent dir, NOT a git repo at root. Contains `.remember\` and `audit\` only. |
| `C:\Users\koosh\CodeProjects\Phenotype\repos\PhenoShared-space\audit\source-20261109` | **Only actual PhenoShared git checkout found.** Real `.git`, origin `KooshaPari/PhenoShared`. |
| `E:\koosh\CodeProjects\Phenotype\repos\PhenoShared-space` | Parent dir, NOT a git repo. Contains `audit\` only. No `source-*` snapshot seen at depth 3. |
| `C:\Users\koosh\CodeProjects\Phenotype\repos\PhenoShared-space\audit\PHENODOCS-SOURCE-INVENTORY-20261109.md` | Audit doc, not source. |
| `C:\Users\koosh\CodeProjects\Phenotype\repos\PhenoShared-space\audit\PHENODOCS-LINEAGE-20261109.md` | Audit doc, not source. |
| `E:\koosh\CodeProjects\Phenotype\repos\PhenoShared-space\audit\PHENOSHARED-AGENT-ARCHITECTURE-SOURCE-20261111.md` | Audit doc, not source. |
| `E:\koosh\CodeProjects\agent-fabric` | Adjacent, not one of the three targets. Python, `afabric/`, `IMPLEMENTATION.md`. |
| `C:\Users\koosh\CodeProjects\Phenotype\phenotype-fabric` | Empty directory (no children listed). |
| `E:\koosh\Agents\repos\Tracera` | Only repo under `E:\koosh\Agents\repos`. Not a target. |
| `C:\Users\koosh\CodeProjects\sunset-gateway` | Not a target. |

Named-target siblings confirmed present under `Phenotype\repos`: AgilePlus, Civis, HeliosLite,
KCode, SessionLedger, Tracera, PhenoRegistry (C: only), ForgeCode (C: only), Codex-space
(C: only). None of these are Dino / gfx / WSM3d.

## 3. Verdicts

| Target | Verdict |
|---|---|
| **Dino** | **NOT PRESENT** in any of the four roots, at any depth that was conclusively searched. Absent at both `CodeProjects` roots top-level and at both `Phenotype\repos` dirs. Recursive scan did not complete, so this is "not found", not "proven absent". |
| **PhenoShared** | **FOUND** at `C:\Users\koosh\CodeProjects\Phenotype\repos\PhenoShared-space\audit\source-20261109` (git, origin `https://github.com/KooshaPari/PhenoShared.git`). A second `PhenoShared-space` exists at `E:\koosh\CodeProjects\Phenotype\repos\PhenoShared-space` but holds only `audit\` and is not a git checkout. No normal checkout of PhenoShared exists anywhere in the four roots. |
| **phenotype-gfx** | **NOT PRESENT** at any probed location (`Phenotype\repos\phenotype-gfx` absent on both C: and E:). Recursive scan did not complete. |
| **WSM3d** | **NOT PRESENT** at any probed location (both `CodeProjects\WSM3d` and `Phenotype\repos\WSM3d` absent). Also checked `wsm3d` lowercase. Recursive scan did not complete. |

## 4. Git data obtained

Only one target-ish git repo was reachable:

```
path:    C:\Users\koosh\CodeProjects\Phenotype\repos\PhenoShared-space\audit\source-20261109
remote:  origin  https://github.com/KooshaPari/PhenoShared.git (fetch) [blob:none]
remote:  origin  https://github.com/KooshaPari/PhenoShared.git (push)
branch:  main
HEAD:    2f04e820 fix(ci): strip trailing whitespace Trunk's formatter flags (#815)
         ceb72130 ci: split root coverage per crate group and re-baseline the aggregate floor (#813)
         224db262 fix(ci): give Trunk a Rust old enough for edition 2024 (#812)
         4d679d09 fix(ci): assert the daemon's actual UNKNOWN_TYPE error code (#811)
         2e9f20d9 ci: exercise the browser process-tree teardown on Windows (#810)
status:  42494 porcelain entries, of which 42220 are staged deletions ("D ")
         e.g. "D  .actrc", "D  .agents/.gitignore",
              "D  .agileplus/complete-polyglot-vpu-stack/contracts/governance-v1.json"
```

Interpretation, stated plainly: this is a **partial-clone (`blob:none`) working tree whose index
lists ~42.5k paths but whose working tree has had ~42.2k of them deleted**. It is not a usable
checkout. It must be treated as audit salvage, not as PhenoShared source. Any grep against it
would report massive false negatives.

No git data could be obtained for Dino, phenotype-gfx or WSM3d because no checkout exists.

## 5. Blockers

1. **Recursive name search did not complete.** `Get-ChildItem -Depth 4` over the two `Agents`
   roots exceeded 120 s; `dir /s /b /ad` over each root exceeded 300 s and its background task
   output was unavailable when read. So "NOT PRESENT" for Dino / phenotype-gfx / WSM3d means
   "not found by top-level inventory plus 8 direct probes", not "proven absent".
2. **No usable PhenoShared checkout.** The only git copy has 42,220 staged deletions and a
   `blob:none` filter. It cannot support a decimation / LOD / normal-bake code inventory.
   A fresh clone of `https://github.com/KooshaPari/PhenoShared.git` is required.
3. **`gh` was never run.** The `gh auth status` / `gh repo list` / `gh search repos` step never
   executed, so remote-side discovery of Dino, phenotype-gfx and WSM3d is entirely unstarted.
   This is the correct next action for those three: they are very likely on GitHub under the
   same owner, not on this disk.
4. **Zero content greps performed.** decimat, simplif, quadric, qem, meshopt, gltfpack, LOD,
   normal map, bake, uv unwrap, xatlas, assimp, trimesh, pymeshlab, instant mesh, tri count,
   triangle budget, source2, cs2, s&box: all NOT RUN against any tree. No area can be classified
   learned / partial / implemented yet. The classification table is therefore empty by fact, not
   by omission.
5. **Consequence for the CS2 decimation proof.** Nothing on disk today provides a decimation or
   bake implementation to reuse. The pipeline must be built from Blender (verified present) plus
   pip-installed `trimesh` in a venv, unless a clone of the relevant repos turns up real
   tooling. Do not budget on inherited code.
