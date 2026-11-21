# Pipeline report

## Environment

- Blender 5.3.0, headless (`-b --factory-startup -P`)
- Cycles CPU
- Python 3.14 venv at `pipeline/venv` (numpy 2.5.5, Pillow 13.0.0)
- Windows, E: scratch volume (slow I/O: venv numpy/PIL import takes ~100 s)

## Scripts

| File | Purpose |
|---|---|
| `pipeline/dlod.py` | main Blender pipeline: import, join, triangulate, decimate, UV, bake, export, render |
| `pipeline/rerender.py` | isolated re-render of HIGH/LODs from `work.blend` with each object's own material |
| `pipeline/rerender_clay.py` | fair comparison: same clay material on every object, geometry-only |
| `pipeline/rebake_normals.py` | re-bake LOD normal maps into the existing image datablocks |
| `pipeline/compare_sheet.py` | contact sheet + PSNR/SSIM/silhouette IoU |
| `pipeline/metrics.py` | original metrics pass (slower; superseded by compare_sheet.py for the clay set) |
| `pipeline/bake_test.py` | diagnostic that proved selected-to-active baking works and isolated the sRGB issue |
| `pipeline/sf_search.py` | Sketchfab API search and tri-count distribution |

## Fixes applied during the run

1. Added `.stl` and multi-file (`a.stl|b.stl`) import support. The original pipeline
   only handled glb/gltf/fbx/obj.
2. Render isolation: the first render pass left HIGH visible for every LOD, so every
   image showed the union of all objects. `render_views` now hides every mesh except
   the object under test.
3. Normal-map colorspace: normal images are now created as `Non-Color` before baking
   to avoid the sRGB transfer being applied twice.
4. Added the clay re-render, because comparing materials and normal maps at the same
   time muddies a geometry claim.

## Run results (epic_body)

- HIGH: 981,077 tris / 490,535 verts
- LOD 10,000: 9,999 tris / 4,996 verts, 98.98% reduction, 4096 normal, GLB 1,035 KB
- LOD 5,000: 4,999 tris / 2,496 verts, 99.49% reduction, 2048 normal, GLB 442 KB
- LOD 2,000: 1,999 tris / 996 verts, 99.80% reduction, 2048 normal, GLB 202 KB
- LOD 1,000: 999 tris / 496 verts, 99.90% reduction, 2048 normal, GLB 133 KB
- LOD 500: 499 tris / 246 verts, 99.95% reduction, 2048 normal, GLB 99 KB
- Errors: 0
- Blender stage wall time: 306.6 s
- Clay re-render: ~151 s

Bake coverage reported 100% island fill for the 10k/5k/2k LODs, but the first
selected-to-active maps were wrong: their blue channel averaged far below 1.0, so the
normals pointed sideways or inward and the render shaded dark and faceted. This was
repaired for 10k and 2k with `pipeline/fixnormals.py`: recalculate LOD normals, Data
Transfer `CUSTOM_NORMAL` from HIGH, self-bake NORMAL in the LOD's own tangent frame,
then clear the custom normals. Repaired map means moved to (0.467, 0.466, 0.814) at 10k
and (0.395, 0.393, 0.669) at 2k; mean luma now tracks clay within 1% / 5-6%.
Full detail: `reports/normalmap_fix.md`.

## Metrics (clay renders, mean of 3 views)

| LOD | tris | PSNR | SSIM | IoU |
|---|---:|---:|---:|---:|
| 10,000 | 9,999 | 32.05 dB | 0.991 | 0.996 |
| 5,000 | 4,999 | 29.26 dB | 0.983 | 0.991 |
| 2,000 | 1,999 | 26.74 dB | 0.970 | 0.982 |
| 1,000 | 999 | 24.77 dB | 0.953 | 0.970 |
| 500 | 499 | 23.57 dB | 0.940 | 0.956 |

Full per-view data: `out/epic_body/metrics.json`.

## Artifacts

- `out/epic_body/contact_sheet.png`
- `out/epic_body/renders_clay/` (fair geometry comparison)
- `out/epic_body/renders/` (old, broken normal maps; retained for the diagnosis)
- `out/epic_body/renders_fixed/` (repaired 10k/2k normal maps)
- `out/epic_body/renders_fixed_matched/` (repaired maps, exact clay camera for the A/B)
- `out/epic_body/lod_<T>/lod_<T>.glb|.fbx` and `tex/`
- `out/epic_body/work.blend` (31 MB, all objects + rig)
- Logs: `out/epic_body.log`, `out/epic_body_clay.log`, `out/rebake_normals2.log`

## Re-run

```
pipeline\run.cmd "assets\raw\epic\files\Body_with_plasmas_unsupported.stl" epic_body fast
```

`run.cmd` uses the original bake settings and will hit the same normal-map defect.
For the fair proof, run `rerender_clay.py` then `compare_sheet.py` as in PROOF.md.
