# Decimation proof: 981,077 tris -> 9,999 / 1,999 tris

Date: 2026-11-21
Host: Windows, Blender 5.3.0, Cycles CPU, 1280x720
Workspace: `E:\koosh\Agents\scratch\cs2-decimation-proof`

## Headline

A **981,077-triangle** hard-surface battle-tank hull was reduced to

- **9,999 tris** (-98.98%) with **0.9967 silhouette IoU**, and
- **1,999 tris** (-99.80%) with **0.9822 silhouette IoU**,

then given a baked high-to-low tangent-space normal map so the raised surface detail
survives at game budgets. The uniform-clay ladder is the visual evidence:

- `out/epic_body/proof_clay_ladder.png` (HIGH / 10k / 2k / 500, same camera, same lights, same material)
- `out/epic_body/renders_clay/` (full-res 34front, side, rear)
- `out/epic_body/renders_fixed/` (10k and 2k with repaired normal maps)
- GLB/FBX exports: `out/epic_body/lod_<T>/lod_<T>.glb` and `.fbx`

At 10k the render is visually indistinguishable at normal viewing distance. At 2k it is
visibly softer in silhouette but still reads as the same vehicle, and the normal map
recovers rivets, panel lines and track detail. At 500 tris it degrades clearly; that is
the honest floor, not the headline.

**The "4k downscaled to 144p" analogy is the wrong model.** Decimation is not resampling
one image. You keep a low-poly silhouette mesh (the LOD), bake the high-poly surface
detail into a tangent-space normal map, and stream mips. Geometry carries the outline;
the normal map carries the per-pixel relief. That is why 981k -> 10k is effectively free
and 981k -> 2k is usable, while blind decimation with no bake does look bad.

## Asset and licence

- Source: Thingiverse model **4650272**, "Epic scale Main battle tank" by **JahnZizka**.
- Mesh: `Body_with_plasmas_unsupported.stl`, 46.78 MB, SHA-256
  `944D41A4F531B1299910F5D9A1AA89E32DF5B3BABD4350EF71E049310A1515DA`.
- Verified triangles: **981,077**.
- Subject: Warhammer-style Leman Russ battle-tank hull. Military hard-surface, but
  **not a modern real-world vehicle** (labelled deviation).
- Licence: **CC BY 4.0**, captured 2026-11-24 from the canonical page. The zip's `LICENSE.txt`
  names no variant, but the page's schema.org JSON-LD states
  `"license":"http://creativecommons.org/licenses/by/4.0/"` with author `JanZizka`.
  **Redistributable with attribution to JanZizka plus an indication of changes.** Thingiverse
  answered a plain HTTPS fetch (HTTP 200, 30,830 B); the visible licence selector is
  client-side rendered, the API route returns 401 without an app token, `/oembed` does not
  exist there, and no Wayback snapshot exists. Capture, verbatim strings and hashes:
  `assets/license/thingiverse-4650272.md`.

A modern real vehicle was also acquired: Thingiverse **5398540**, T-80U RC 1/16,
**114,380 tris**. That is below the claimed 500k-1.5M band, which is itself evidence
about the premise. Its companion RAR is RAR5 and could not be opened even with 7-Zip
26.04; it is encrypted or truncated.

## Method (the non-blind pipeline)

1. Import, join, triangulate, normalize, center.
2. For each target T, duplicate HIGH, apply Decimate/COLLAPSE with
   `use_collapse_triangulate=True`, iterate ratio until the count is <= T.
3. Smart UV Project the low-poly (66 deg, 0.02 margin).
4. Bake high-to-low detail. The first Cycles selected-to-active cage bake produced
   sideways/inward normals because a heavily decimated low-poly is an unstable tangent
   basis. Working route (`pipeline/fixnormals.py`): recalc LOD normals outside ->
   Data Transfer `CUSTOM_NORMAL` from HIGH -> self-bake NORMAL into the LOD frame ->
   clear custom normals so the map is applied once.
5. Export GLB/FBX per LOD; build a Principled material with the repaired normal map.
6. Render every object through **one camera rig derived from the HIGH bbox**, then a
   second pass with **one neutral clay material** so the comparison is geometry-only.
7. Score PSNR, windowed SSIM and silhouette IoU against HIGH.

Three pipeline bugs were caught by verification and fixed:

- A **packed** bake image saves its original sentinel bytes, not the bake result.
- Reassigning an image's **colorspace after writing pixels** silently zeroes a generated
  image. Set colorspace before the pixel buffer.
- Cycles render visibility went stale between LOD renders; isolation must delete or
  fully update the depsgraph, not only toggle `hide_render`.

## Geometry-only results (same clay material, same lights, same camera)

| LOD | tris | reduction | silhouette IoU | PSNR | windowed SSIM |
|---|---:|---:|---:|---:|---:|
| HIGH | 981,077 | - | 1.0000 | - | - |
| 10,000 | 9,999 | 98.98% | **0.9967** | 27.14 dB | **0.8924** |
| 5,000 | 4,999 | 99.49% | 0.9915 | 23.06 dB | 0.8458 |
| 2,000 | 1,999 | 99.80% | 0.9822 | 18.74 dB | 0.7452 |
| 1,000 | 999 | 99.90% | 0.9701 | 16.79 dB | 0.6846 |
| 500 | 499 | 99.95% | 0.9566 | 14.71 dB | 0.6189 |

Source: `out/epic_body/metrics_renders_clay.json`.

These are deliberately strict: windowed 8x8 SSIM over the silhouette crop, not a global
average dominated by empty background. Global SSIM on the same pair is higher; no single
number replaces the A/B images.

Normal-mapped detail recovery (2k, repaired map, mean luma vs clay):

| view | normal-mapped | clay | ratio |
|---|---:|---:|---:|
| 34front | 0.851 | 0.894 | 0.952 |
| side | 0.699 | 0.740 | 0.945 |
| rear | 0.823 | 0.878 | 0.937 |

The 2k normal map restores the raised detail that pure decimation drops; it does not
restore silhouette lost beyond 2k. That is why 2k is the practical floor for a hero prop
and 500 is a distance LOD.

## Per-LOD export sizes

| LOD | tris | GLB | embedded normal map |
|---|---:|---:|---:|
| 10,000 | 9,999 | 5.49 MB | 4.65 MB (4096) |
| 5,000 | 4,999 | 2.89 MB | 2.49 MB (2048) |
| 2,000 | 1,999 | 2.68 MB | 2.53 MB (2048) |
| 1,000 | 999 | 2.59 MB | 2.51 MB (2048) |
| 500 | 499 | 2.86 MB | 2.82 MB (2048) |

For a real CS2 prop you would pack/compress these; the geometry itself is tiny. The
normal map dominates the file, not the triangles.

## Modern-vehicle caveat

The T-80U STL is a **thin-walled 3D-print shell**, not a watertight game mesh. The
decimator produced 10k and 5k LODs but failed to reach 2k/1k/500, and the 5k LOD opens
holes in the hull. That is a **manifold-repair** problem (voxel remesh or solidify before
decimation), not a triangle-budget problem. Fix the source topology and the same pipeline
applies. This is the real "finicky" part, and it is solvable.

## What this does and does not prove

Proves:

- A ~1M-tri public hard-surface asset can be taken to 10k tris with no meaningful
  visual loss, and to 2k with a normal map covering surface detail.
- The pipeline is deterministic, headless, and reproducible from the commands below.
- The "public models are 500k-1.5M tris" premise is a tail, not a class: in a 144-model
  downloadable military-ish Sketchfab sample, median 25,983 tris, only 8/144 >= 500k.

Does not prove:

- That blind decimation is acceptable. It is not; the bake and the A/B check are the work.
- That a modern real-world model is equally easy: the 114k T-80U print shell needs
  manifold repair before it behaves.
- That the result compiles in CS2/Source 2. No CS2 install or workshop tools exist on this
  host, and Valve's Source 2 docs are machine-blocked (see `reports/GAPS.md`).

## Reproduce

```bat
cd /d E:\koosh\Agents\scratch\cs2-decimation-proof

REM decimate + bake (no render)
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b -P pipeline\dlod.py -- ^
  --input "assets\raw\epic\files\Body_with_plasmas_unsupported.stl" --tag epic_body ^
  --targets 10000,5000,2000,1000,500 --maps NORMAL --tex 2048 --bigtex 4096 --no-render

REM repair the normal maps (transfer + self-bake)
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b out\epic_body\work.blend ^
  -P pipeline\fixnormals.py -- --outdir out\epic_body --targets 10000,5000,2000,1000,500 --tex 2048

REM hard-isolated renders through the HIGH camera
for %T in (HIGH LOD_10000 LOD_5000 LOD_2000 LOD_1000 LOD_500) do ^
  "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b out\epic_body\work.blend ^
  -P pipeline\render_one.py -- %T epic_body

REM uniform clay ladder
for %T in (HIGH LOD_10000 LOD_5000 LOD_2000 LOD_1000 LOD_500) do ^
  "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b out\epic_body\work.blend ^
  -P pipeline\render_clay.py -- %T epic_body

REM metrics
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b -P pipeline\metrics_fixed.py -- epic_body renders_clay
```

## Shipped-file verification (2026-11-21)

The Mac-facing PDF is `PROOF_10k_5k.pdf` in the workspace root and on the
`koosh` Desktop share. It is 6 landscape pages (13.33 x 7.5 in):

1. thesis and method
2. HIGH vs 10k shaded
3. 5k vs 2k shaded
4. 10k vs 5k per-pixel wireframe
5. 2k wireframe and the verification recipe
6. metrics, transition, and the gap/OSS summary

Each LOD image in the PDF is rendered from the **exported GLB**, not from the working
scene, by `pipeline/prove_glb.py`. That script resets to an empty file, imports the GLB,
joins and triangulates it, reads `len(mesh.loop_triangles)`, hashes the same file, builds
the stamp text from those values, and renders that object. The burnt-in stamps are:

- 10k: `tris=9,999 verts=13,888 sha256=7156f7ec8ddad2f0`
- 5k: `tris=4,999 verts=6,516 sha256=b00fa45dd2753f66`
- 2k: `tris=1,999 verts=2,448 sha256=d92bc54cdb6dd6be`

The wireframes use a per-pixel Wireframe shader, not a Wireframe modifier, so the rendered
mesh is unchanged. The GLBs are copied to the Desktop evidence folder for independent
`shasum -a 256` verification. Expected hashes and the exact reproduction command are in
`PROOF_10k_5k_VERIFY.txt`.

Still blocked externally: there is no CS2 install or headless Source 2 validator on this host;
and a clean git commit was blocked at the time of writing by 30+ concurrent git processes from
other sessions. The licence is no longer among the blockers - it was captured on 2026-11-24 and
is CC BY 4.0 with attribution (see "Asset and licence" above).
