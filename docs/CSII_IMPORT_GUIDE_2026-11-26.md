# Cities: Skylines II T72B FBX import guide

Date: 2026-11-26

## Scope and honesty statement

This is a preparation package for a **human GUI import**. The game was not launched. No asset was imported into Cities: Skylines II. No automated or headless CS2 import path was found or used.

We prepared FBX files that follow the naming and layout conventions observed in the game’s bundled example assets and verified them by Blender 5.3.0 FBX export/re-import roundtrip. Whether the Cities II asset editor accepts the asset, binds textures correctly, and preserves the intended LOD selection can only be proven in the GUI.

## Environment evidence

- Game install: `C:\Program Files (x86)\Steam\steamapps\common\Cities Skylines II`
- Steam app: `949230`
- Build ID: `26404411`
- Executable: `Cities2.exe`
- Unity version: `2022.3.71f1`
- Blender used for conversion and roundtrip: `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`, version `5.3.0`
- Read-only example asset root: `C:\Program Files (x86)\Steam\steamapps\common\Cities Skylines II\Cities2_Data\Content\Game\.ModdingToolchain\ExampleAssets`

## Observed game conventions

The scoped enumeration of `ExampleAssets` found 208 files: 111 `.png`, 66 `.fbx`, and 31 `.json`. A full-install search also found 66 `.fbx` files, and the install measured 97,695,568,238 bytes over 4,925 files. The earlier figure of 686 example FBX meshes was a counting error, not a sample used to derive these conventions.

Observed top-level example folders include:

- `ExampleAgingTree`
- `ExampleAlphaLyre`
- `ExampleBakedAlphaFence`
- `ExampleColorMaskFirehouse`
- `ExampleComplexAnimationUnicorn`
- `ExampleEmissiveUfoSign`
- `ExampleGrassManualLODPlanter`
- `ExampleLocalizedStaticObject`
- `ExampleProceduralAnimationManualLODRadar`
- `ExampleProceduralAnimationRadar`
- `ExampleSharedTextureRubiksCube`
- `ExampleSimpleAnimationBillboard`
- `ExampleSurface`
- `ExampleTree`
- `ExampleWaterBucket`

Naming evidence:

- Unsuffixed base mesh is LOD0: `ExampleAlphaLyre.fbx`, `ExampleTree.fbx`, `ExampleWaterBucket.fbx`.
- Explicit LOD meshes use uppercase `_LOD1`, `_LOD2`: `ExampleAlphaLyre_LOD1.fbx`, `ExampleAlphaLyre_LOD2.fbx`.
- No lowercase `_lod` filenames were found.
- Material/channel suffix examples: `ExampleWaterBucket_Wat.fbx`, `ExampleWaterBucket_LOD1_Wat.fbx`, `ExampleGrassManualLODPlanter_LOD1_Gra.fbx`; observed suffixes include `_Gls`, `_Win`, `_Wat`, `_Gra`.
- Axis/unit evidence from FBX 7500 `GlobalSettings\Properties70`: 47 examples used `UpAxis=1`, `FrontAxis=2`, `CoordAxis=0` (Y-up, front +Z, coord +X); 19 used `UpAxis=2`, `FrontAxis=1`, `FrontAxisSign=-1`, `CoordAxis=0` (Z-up, front -Y, coord +X). All 66 had `UnitScaleFactor=1.0` and `OriginalUnitScaleFactor=1.0`.
- Our export matches the majority convention: `axis_forward="Z"`, `axis_up="Y"`, `global_scale=1.0`, `apply_unit_scale=False`, `apply_scale_options="FBX_SCALE_NONE"`.

The convention report is `docs/CSII_FBX_CONVENTIONS_2026-11-26.md`; machine-readable details are in `out/csii_fbx_conventions.json`.

## Prepared files

Directory: `out\t72b\csii_fbx\`

| File | Source GLB | Triangles | FBX bytes | Intended role |
|---|---|---:|---:|---|
| `T72B.fbx` | `out/t72b/candidate/meshopt_se_10000.glb` | 9775 | 343196 | LOD0, unsuffixed base |
| `T72B_LOD1.fbx` | `out/t72b/candidate/meshopt_se_5000.glb` | 4941 | 181420 | LOD1 |
| `T72B_LOD2.fbx` | `out/t72b/candidate/meshopt_se_2000.glb` | 1958 | 81260 | LOD2 |
| `T72B_LOD3.fbx` | `out/t72b/candidate/meshopt_se_1000.glb` | 967 | 47820 | LOD3 |
| `T72B_LOD4.fbx` | `out/t72b/candidate/voxel_500.glb` | 498 | 108844 | LOD4 |
| `T72B_SHIPPED_10K.fbx` | `out/t72b/gltfpack/t72b_10k.glb` | 9999 | 2029468 | Reference: shipped/collapse 10K source |
| `T72B_SHIPPED_COL_5000.fbx` | `out/t72b/lod_col_5000/lod_5000.glb` | 4937 | 1103532 | Reference: shipped/collapse 5000 source |

The authoritative counts and final file sizes are in `out/t72b/csii_fbx/export_textured_manifest.json`; `out/t72b/csii_fbx/export_manifest.json` records the earlier untextured export.

Texture companions:

- `out\t72b\csii_fbx\textures\T72B_VOX_500_normal.png` (102664 bytes)
- `out\t72b\csii_fbx\textures\T72B_VOX_10000_normal.png` (1315858 bytes)
- `out\t72b\csii_fbx\textures\T72B_COL_5000_normal.png` (1340997 bytes)

The four candidate clay meshes (`T72B.fbx`, `T72B_LOD1.fbx`, `T72B_LOD2.fbx`, `T72B_LOD3.fbx`) have no image textures in their source GLBs. The three textured levels (`T72B_LOD4.fbx` and the two reference exports) contain packed normal-map images that were extracted to PNG and linked with relative paths. Keep the `textures` folder beside the FBX files when copying the package.

## Conversion validation

Report: `docs/CSII_FBX_VALIDATION_2026-11-26.md`. Machine-readable detail: `out/csii_fbx_roundtrip.json`.

Summary:

- All 7 FBX files re-import into Blender 5.3.0.
- Triangle delta is exactly 0 for every level.
- Maximum per-axis bounds delta is 2e-6 Blender units, consistent with FBX float serialization.
- Material names match for all levels.
- Normal-map links are resolved on re-import for `T72B_LOD4.fbx`, `T72B_SHIPPED_10K.fbx`, and `T72B_SHIPPED_COL_5000.fbx`.
- No level is flagged for geometry or material loss.

What was lost or changed during conversion:

- The first export attempt used FBX `path_mode="AUTO"` and left dangling `textures/packed/...` references. The final export uses `path_mode="RELATIVE"` with extracted PNGs, so this is fixed for the delivered files.
- Packed GLB image data is not embedded in FBX. It is delivered as sibling PNG files.
- FBX serialization introduces tiny floating-point bounds differences, at most 2e-6 Blender units.
- The game’s shader/material channel binding cannot be proven by Blender roundtrip. The editor may require manual texture reassignment.

## Human GUI import steps

These steps describe the intended manual workflow. Exact menu labels should be treated as visual-identification targets, not as a claim that this session opened the editor.

1. Keep the game install unchanged. Work from a copy of `out\t72b\csii_fbx` on the local project drive. Preserve `textures\` next to the FBX files.
2. Launch Cities: Skylines II normally and open the asset/import editor used for custom FBX assets.
3. Start or open a static-object style asset. If the editor asks for a tree, surface, or prefab-specific importer, choose the closest static-object/mesh import surface and compare with `ExampleWaterBucket` or `ExampleAlphaLyre` in `ExampleAssets`.
4. Import `T72B.fbx` as the base/LOD0 mesh. Confirm that the editor recognises the file and shows a mesh rather than an empty prefab.
5. Import or assign `T72B_LOD1.fbx`, `T72B_LOD2.fbx`, `T72B_LOD3.fbx`, and `T72B_LOD4.fbx` as the explicit LOD meshes in ascending order. If the editor expects filenames rather than in-editor assignment, keep the exact names `T72B_LOD1.fbx` through `T72B_LOD4.fbx`.
6. Check the imported scale and orientation in the editor viewport. Expected source bounds in Blender units are listed in `docs/CSII_FBX_VALIDATION_2026-11-26.md`. If the asset appears rotated or hugely scaled, do not alter the game files. Investigate the editor’s import axis setting first.
7. Check LOD switching in the editor viewport at increasing camera distance. Expected triangle counts are 9775, 4941, 1958, 967, and 498 for LOD0 through LOD4.
8. Check materials. For candidate LOD0 through LOD3, the expected material name is `MAT_CLAY`. For `T72B_LOD4.fbx`, `T72B_SHIPPED_10K.fbx`, and `T72B_SHIPPED_COL_5000.fbx`, ensure the normal map resolves to the matching PNG in `textures\`. If the editor drops the normal-map channel, reassign it manually to the matching PNG and record the result.
9. Do not import all seven FBX files into one asset simultaneously. The two `T72B_SHIPPED_*` files are reference exports from the shipped/collapse sources, not alternate LOD slots in the candidate ladder.
10. Save/export the asset in the editor’s normal workflow. Record the resulting asset package path and any warnings.

## What remains unprovable without the GUI

- Whether the CS2 importer accepts these FBX files without additional editor-side metadata.
- Whether the editor interprets `_LOD1` through `_LOD4` as automatic LOD meshes or requires manual assignment.
- Whether the observed majority axis convention (`Y`-up, forward `Z`) is the correct choice for this particular asset type.
- Whether `MAT_CLAY` and the normal-map PNGs bind to the expected CS2 shader channels.
- Whether LOD distances, culling, and visual quality are acceptable in-game.
- Whether the game creates any additional cache files or rewrites paths on import.
- Whether the human import succeeds at all. This package is preparation evidence, not import proof.

## Follow-up if GUI import fails

- Compare the failed asset directly against `ExampleWaterBucket.fbx` and `ExampleWaterBucket_LOD1_Wat.fbx` in `ExampleAssets`.
- Try a single unsuffixed `T72B.fbx` with no LODs to isolate base-mesh acceptance.
- Try re-exporting with the minority example convention: `axis_up="Z"`, `axis_forward="-Y"` and re-run `pipeline/verify_csii_fbx.py`.
- Try embedding textures instead of relative paths, but only as a separate experiment; the delivered package intentionally uses external PNGs because that is what survived Blender roundtrip.
- Record exact editor warnings verbatim in the final report.

## Provenance

- Baseline commit: `2d2586d`
- Convention inspection commit: `58171ff`
- FBX export commit: `c510200`
- Validation commit: `7be0333`
- This guide is committed separately after creation.
