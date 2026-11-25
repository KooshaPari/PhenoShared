# T72B normal-map texture ladder, 2026-11-24 task completed 2026-11-25

## Scope and provenance

This report finishes the normal-map texture ladder using the artifacts already in the work root.
The shipped files under `out/t72b/` were not overwritten. The final GLB set is a separate,
byte-exact copy under `out/t72b/texladder/glbs/`.

The vanished worker's state was mixed, not empty and not complete. It had already:

- modified the eight shipped GLBs in place to carry budget-matched normal maps;
- left tracked scripts (`downsample_normal.py`, `inspect_glb.py`, `check_ladder.mjs`,
  `validate_ladder.mjs`, `albedo_truth.py`, `classify_texels.py`);
- left untracked map, render, metric, UV, context, and validator artifacts;
- not written `TEXTURE_LADDER_2026-11-24.md`;
- not produced any `.glb` in a separate ladder output directory.

All orphan work was preserved first in commit `8015306`. The separate ladder GLBs were added in
`a1a7b8c`, validation in `d4f06c1`, and the fresh frozen-rig render check in `6b9066b`.

## Why these map sizes

The requested ladder is justified by measured UV coverage, not by a guessed visual threshold.

| Level | UV coverage | Texels/tri @2048 | Texels/tri @ladder | Decision |
|---|---:|---:|---:|---|
| COL_10000 | 0.57% | 2.4 | 0.6 | 1024 |
| COL_5000 | 0.76% | 6.5 | 1.6 | 1024 |
| VOX_10000 | 0.94% | 4.0 | 1.0 | 1024 |
| VOX_5000 | 1.98% | 16.6 | 4.2 | 1024 |
| VOX_2000 | 4.23% | 89.0 | 5.5 | 512 |
| VOX_1000 | 19.63% | 830.6 | 51.6 | 512 |
| VOX_500 | 27.24% | 2307.8 | 35.8 | 256 |

The 10k and 5k rungs use 1024. The 2k and 1k rungs use 512. The 500 rung uses 256.
`GLTFPACK_10000` is the packed form of the 10k VOX mesh and uses the same 1024 map as
`VOX_10000`. The evidence for these choices is in `out/t72b/texladder/uv_density.json`,
`out/t72b/texladder/uv_raster.json`, and `out/t72b/texladder/ladder_tables.md`.

Maps were downsampled from the existing baked normals with a box average of unit vectors over
the exact integer source block, then renormalized, excluding exact-black bake background from
the average. No normal map was re-baked. Surface texels remain legal normals:

| Level | Ladder map | Unit within 2% | Mean surface Z | Mean blue | Std R |
|---|---|---:|---:|---:|---:|
| COL_10000 | 1024x1024 | 100.0% | +0.673 | 0.836 | 0.2059 |
| COL_5000 | 1024x1024 | 100.0% | +0.643 | 0.822 | 0.2111 |
| VOX_10000 | 1024x1024 | 100.0% | +0.253 | 0.627 | 0.2361 |
| VOX_5000 | 1024x1024 | 100.0% | +0.225 | 0.612 | 0.2358 |
| VOX_2000 | 512x512 | 100.0% | +0.227 | 0.613 | 0.2225 |
| VOX_1000 | 512x512 | 100.0% | +0.286 | 0.643 | 0.2195 |
| VOX_500 | 256x256 | 100.0% | +0.315 | 0.658 | 0.2078 |
| GLTFPACK_10000 | 1024x1024 | 100.0% | +0.253 | 0.627 | 0.2361 |

The background-inclusive map stats are not used for these checks because 37% to 57% of each
2048 bake is exact-black unused background. Including that background makes mean Z negative and
would misclassify a legal map. The check is over texels that carry a baked normal.

## Size ladder

“Before” is the pre-ladder GLB byte count recorded by `out/t72b/texladder/downsample_normal.json`.
“After” is the byte-exact ladder GLB in `out/t72b/texladder/glbs/`, identical to the shipped GLB
because the vanished worker had already written the ladder maps into the shipped files.

| Level | Map | Map bytes before | Map bytes after | GLB before | GLB after | Saved | Saved % |
|---|---:|---:|---:|---:|---:|---:|---:|
| COL_10000 | 1024x1024 | 4,127,925 | 1,411,254 | 5,118,292 | 2,401,624 | 2,716,668 | 53.1% |
| COL_5000 | 1024x1024 | 3,502,923 | 1,187,236 | 4,097,128 | 1,781,444 | 2,315,684 | 56.5% |
| VOX_10000 | 1024x1024 | 3,440,433 | 1,164,914 | 5,147,448 | 2,871,932 | 2,275,516 | 44.2% |
| VOX_5000 | 1024x1024 | 2,908,222 | 951,673 | 3,763,976 | 1,807,428 | 1,956,548 | 52.0% |
| VOX_2000 | 512x512 | 2,553,104 | 281,407 | 2,897,656 | 625,956 | 2,271,700 | 78.4% |
| VOX_1000 | 512x512 | 3,017,949 | 279,243 | 3,188,724 | 450,020 | 2,738,704 | 85.9% |
| VOX_500 | 256x256 | 3,276,481 | 93,958 | 3,359,916 | 177,392 | 3,182,524 | 94.7% |
| GLTFPACK_10000 | 1024x1024 | 3,440,433 | 1,164,914 | 3,800,924 | 1,525,404 | 2,275,520 | 59.9% |
| **Total** | | | | **31,374,064** | **11,641,200** | **19,732,864** | **62.9%** |

The eight final files contain exactly one image and one texture each. Every material texture
reference resolves to texture 0 and image source 0. There are no dangling texture references.
No material has a `baseColorTexture`, `metallicRoughnessTexture`, `occlusionTexture`, or
`emissiveTexture` in the ladder GLBs.

## Khronos validation

`node pipeline/texladder/validate_separate_ladder.mjs` was run over all eight final GLBs with
`gltf-validator 2.0.0-dev.3.10`. The requirement was 0 errors and 0 warnings per file, with no
invented acceptance threshold.

| File | Errors | Warnings | Result |
|---|---:|---:|---|
| COL_10000.glb | 0 | 0 | PASS |
| COL_5000.glb | 0 | 0 | PASS |
| GLTFPACK_10000.glb | 0 | 0 | PASS |
| VOX_1000.glb | 0 | 0 | PASS |
| VOX_10000.glb | 0 | 0 | PASS |
| VOX_2000.glb | 0 | 0 | PASS |
| VOX_500.glb | 0 | 0 | PASS |
| VOX_5000.glb | 0 | 0 | PASS |

Full reports are `out/t72b/texladder/validator_separate_*.json`, summarized in
`out/t72b/texladder/validator_separate_summary.json`.

## Visual cost with the frozen rig

The paired render was rerun from `pipeline/texladder/render_pairs_2026_11_25.py` with Blender
5.3.0, the frozen `dlod.setup_rig` / `dlod.frame_camera` camera, the same lights, 1280x720,
and 16 samples. Only the image texture node changed between each pair. HIGH was rendered first.

Frozen HIGH gate:

- HIGH 34front mean luma: 0.2407, target 0.2407, delta +0.0000.
- HIGH vs archived HIGH: IoU 1.000000, SSIM 1.000000, PSNR infinite, RGB mean absolute
  difference 0.000.
- The PNG bytes are not identical (`a098b798...` new, `e3ee4cabe...` archived), which is why the
  metric gate was computed explicitly rather than inferred from a hash.
- Source: `out/t72b/texladder/pair_metrics.json`, `logs/texladder_render_pairs_rerun.txt`.

For every changed level, the reference is that level rendered with its 2048 map and the test is
the same mesh with its ladder map. Metrics use the definitions in
`pipeline/metrics_lod_2026_11_24.py`.

| Level | Ladder map | IoU | PSNR vs 2048 | SSIM vs 2048 | SSIM delta | Mean abs diff | p99 abs diff | Lit pixels >8/255 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| COL_10000 | 1024 | 1.000000 | 34.32 dB | 0.97547 | -0.02453 | 2.19/255 | 23.5 | 6.30% |
| COL_5000 | 1024 | 1.000000 | 32.15 dB | 0.96859 | -0.03141 | 2.99/255 | 29.5 | 9.77% |
| VOX_10000 | 1024 | 1.000000 | 34.36 dB | 0.97274 | -0.02726 | 2.31/255 | 21.8 | 6.90% |
| VOX_5000 | 1024 | 1.000000 | 34.65 dB | 0.97082 | -0.02918 | 2.26/255 | 20.2 | 6.93% |
| VOX_2000 | 512 | 1.000000 | 32.22 dB | 0.95757 | -0.04243 | 3.16/255 | 27.7 | 12.00% |
| VOX_1000 | 512 | 1.000000 | 34.06 dB | 0.95871 | -0.04129 | 2.83/255 | 19.2 | 11.01% |
| VOX_500 | 256 | 1.000000 | 31.60 dB | 0.93997 | -0.06003 | 3.85/255 | 25.2 | 17.00% |

No pass/fail threshold is invented here. The table is the measured saving cost. The silhouette
is unchanged at IoU 1.000000 because a texture swap does not move geometry. The cost is normal
detail and shading, strongest at VOX_500, which has the largest UV coverage and the greatest
byte saving.

## Albedo truth

The earlier albedo claim is false if it asserts an albedo bake exists for T72B. The artifacts say:

1. No albedo/diffuse/base-colour image exists under `assets/` or `out/`. The directory scan found
   only normal-map outputs for T72B. Evidence: `logs/texladder_albedo_truth_rerun.txt`, section
   4, and `out/t72b/texladder/source/`.
2. `assets/sketchfab/t72b_tank_only.glb` has two embedded JPEGs. Both are referenced by
   `emissiveTexture` on source materials 0 and 2. Neither is a tangent-space normal map by pixel
   statistics. Neither is a `baseColorTexture`.
3. No shipped or ladder material points at the normal map where base colour was intended. The
   grey surface is a constant `baseColorFactor`; the baked normal map is bound only to
   `normalTexture` on UV set 1. The material graph check is in
   `out/t72b/texladder/check_ladder.json`.
4. No albedo image was invented to satisfy an older sentence. The final material remains grey
   clay plus normal detail, as documented in `CONSUMER_VALIDATION_2026-11-24.md`.

`T72B_REPORT.md` has no explicit “albedo bake exists” sentence to delete. A changelog line is
added there so the correction is durable and the false interpretation is not reintroduced.

## Changelog

- `8015306` preserve vanished worker's untracked texladder evidence and scripts.
- `a1a7b8c` add the separate byte-exact ladder GLB set and build report.
- `d4f06c1` validate all eight ladder GLBs at 0 errors and 0 warnings.
- `6b9066b` re-render with the frozen rig and recompute IoU/PSNR/SSIM; HIGH gate passes.
- final commit: this report and the T72B_REPORT.md albedo correction.
