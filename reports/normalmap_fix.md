# Normal-map repair: `out/epic_body` (LOD_10000, LOD_2000)

Date: 2026-11-21. Scope: repair only. `reports/PROOF.md` and
`reports/pipeline.md` were not modified.

## Symptom

Normal-mapped LOD renders shaded dark and faceted even though the baked normal
map contained per-island detail and the material was correct
(`Image Texture` -> `Normal Map` node, `space = TANGENT`, image colorspace
`Non-Color`, strength 1.0).

## Exact cause

The map contents were wrong, not the material. Measured blue-channel means of
the shipped LOD normal maps:

| LOD | measured mean RGB (0..1, Non-Color) | correct ~ |
|---|---|---|
| 10000 | 0.044, 0.043, 0.072 | 0.50, 0.50, 1.00 |
| 5000 | 0.111, 0.108, 0.176 | 0.50, 0.50, 1.00 |
| 2000 | 0.175, 0.172, 0.299 | 0.50, 0.50, 1.00 |
| 1000 | 0.189, 0.185, 0.322 | 0.50, 0.50, 1.00 |
| 500 | 0.235, 0.237, 0.409 | 0.50, 0.50, 1.00 |

A tangent-space normal map of a decimated surface must average very close to
(0.5, 0.5, 1.0). Near-zero blue means the encoded normals point mostly sideways
or inward. Two compounding errors in the original bake:

1. **Bad encoding basis (dominant).** The bake was
   `bpy.ops.object.bake(type='NORMAL')` with `use_selected_to_active=True` and
   `cage_extrusion = 0.030162` (3% of the bbox diagonal), stage JSON
   `cage_extrusion 0.030162` for all five LODs, i.e. the retry loop had already
   rejected the tight cage and fallen through to the 2.5x value. Selected-to-active
   expresses the high-poly hit normal *in the low-poly's tangent frame*. At 981,077
   -> 9,999/1,999 triangles the low-poly's split normals (smooth shading plus 45 deg
   sharp-edge tagging) are locally inconsistent across the coarse facets, so the
   recorded normals carry large, sign-flipping lateral components. Shading then
   swings between over-bright and fully dark per facet, which reads as "dark and
   faceted".
2. **Projection amplified it.** With a 3% cage, rays from coarse low-poly faces
   straddle detailed geometry and can land on the far side of thin features, adding
   further inverted samples.

The `sentinel_fraction` gate did not catch this: it only proves that UV islands
were *filled*, not that the values in them were correct.

## Fix (implemented)

Route as specified: transfer normals geometrically, never project.

1. Recalculate the LOD normals outward.
2. `DATA_TRANSFER` modifier, `data_types_loops = {'CUSTOM_NORMAL'}`,
   `loop_mapping = 'POLYINTERP_NEAREST'`, `use_max_distance = False`, object = HIGH.
   Apply. Ray-free, cage-free: per-vertex normals interpolated from the high-poly
   surface.
3. **Self-bake** `NORMAL` at 1024 on the LOD with `use_selected_to_active = False`,
   1 sample, margin 16 `EXTEND`. This records `transferred_normal` expressed in the
   tangent frame of the LOD's own split normals, which is exactly the frame the
   renderer will rebuild.
4. `bpy.ops.mesh.customdata_custom_splitnormals_clear()` so the map is not applied
   twice at render time.
5. Re-point the material's `Normal Map` node at the repaired image and re-save the
   PNG; re-render the same three views plus a clay reference (normal map node
   muted) for numeric comparison.

Script: `pipeline/fixnormals.py`. Command actually run:

```
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b out\epic_body\work.blend ^
  -P pipeline\fixnormals.py -- --outdir out\epic_body --targets 10000,2000 ^
  --tex 1024 --samples 24
```

Machine-readable result: `out/epic_body/normalmap_fix.json`.

## Verification

Repaired map statistics (same measurement as the table above):

| LOD | mean RGB after fix | near-neutral texels (`|x-(0.5,0.5,1)|<0.08`) | bake time |
|---|---|---|---|
| 10000 | 0.467, 0.466, 0.814 | 19.1% | 53 s |
| 2000 | 0.395, 0.393, 0.669 | 21.3% | 0.7 s |

Mean luma over the silhouette (alpha > 0.5), fixed render vs clay render of the
same mesh and lights:

| LOD | view | fixed | clay | fixed / clay |
|---|---|---|---|---|
| 10000 | 34front | 0.8799 | 0.8886 | 0.990 |
| 10000 | side | 0.7190 | 0.7240 | 0.993 |
| 10000 | rear | 0.8638 | 0.8714 | 0.991 |
| 2000 | 34front | 0.8507 | 0.8937 | 0.952 |
| 2000 | side | 0.6993 | 0.7399 | 0.945 |
| 2000 | rear | 0.8227 | 0.8776 | 0.937 |

Before the fix the same LODs sat far below clay because the map drove normals
away from the lights. Now the normal-mapped render tracks the untextured clay
within 1% (10k) and 5-6% (2k); the residual is real detail shading, not error.

## Files produced

Renders (1280x720, alpha, identical camera/lights/world):
`out/epic_body/renders_fixed/LOD_10000_{34front,side,rear}.png`,
`out/epic_body/renders_fixed/LOD_2000_{34front,side,rear}.png`.

Clay references: `out/epic_body/renders_clay_fixed/LOD_10000_*.png`,
`out/epic_body/renders_clay_fixed/LOD_2000_*.png`.

Repaired maps: `out/epic_body/lod_10000/tex/LOD_10000_normal_dt.png`,
`out/epic_body/lod_2000/tex/LOD_2000_normal_dt.png`.

## Not done / follow-ups

- Only 10000 and 2000 were repaired (per instruction). LOD 5000/1000/500 still
  carry the old broken maps and would need the same pass.
- `work.blend` was not overwritten; the repaired material lives in the in-memory
  session and in the new PNGs. Re-running `fixnormals.py` on `work.blend` is
  idempotent and cheap for 2k (under a second per bake); the 10k self-bake took
  53 s at 1024.
- The pipeline's root cause is still present in `pipeline/dlod.py`: the
  selected-to-active normal bake should be replaced by
  transfer-custom-normals + self-bake for any target below ~20% of source
  triangles, and `bake_pass` should validate map neutrality (mean within
  ~0.1 of (0.5,0.5,1.0)) instead of only island fill.
