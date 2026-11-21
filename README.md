# CS2 decimation proof

981,077-triangle hard-surface tank reduced to 499-9,999 triangles, with matched renders
and metrics, plus the exact agent/OSS gaps hit along the way.

## Read this first

- **`reports/PROOF.md`** - the argument, results table, limitations, reproduction.
- **`out/epic_body/contact_sheet.png`** - 981k vs 10k/5k/2k/1k/500 tris, 3 views,
  identical camera and lights, clay shading so only geometry differs.
- **`out/epic_body/blind_vs_normalmap_2k.png`** - same 1,999-tri mesh, same camera and
  lights: blind geometry on the left, repaired baked normal map on the right.
- **`reports/GAPS.md`** - where an agent is blocked without the operator, and why this
  is not fully OSS.

## Headline numbers

| LOD | tris | reduction | SSIM | silhouette IoU |
|---|---:|---:|---:|---:|
| HIGH | 981,077 | - | - | - |
| 10k | 9,999 | 98.98% | 0.991 | 0.996 |
| 5k | 4,999 | 99.49% | 0.983 | 0.991 |
| 2k | 1,999 | 99.80% | 0.970 | 0.982 |
| 1k | 999 | 99.90% | 0.953 | 0.970 |
| 500 | 499 | 99.95% | 0.940 | 0.956 |

Also: in 144 downloadable military-ish Sketchfab models, median was 25,983 tris and
only 8 were >= 500k. "Public models are 500k-1.5M" describes the tail, not the class.

## Layout

```
assets/            downloaded source archives + licence evidence
  LICENSE-EVIDENCE.md
  raw/epic/files/  Body_with_plasmas_unsupported.stl (981,077 tris)
pipeline/          Blender + Python scripts
out/epic_body/     LOD exports, renders, contact sheet, metrics
reports/           PROOF.md, GAPS.md, asset.md, pipeline.md, oss.md, recon.md
BRIEF.md           the task contract given to workers
```

## Honest caveats

- The 981k asset is a Warhammer-style tank hull, not a modern T-80/Abrams. The modern
  T-80U found was 114k tris, and the 500k+ Sketchfab modern models need an auth token.
- The asset's licence says only "cc" with no variant. Do not redistribute it.
- The first normal-map bake was defective (dark/faceted). It was repaired for the 10k
  and 2k LODs with Data Transfer custom normals + self-bake; 5k/1k/500 were not re-baked.
  That defect is itself part of the "finicky" point.
- No CS2 install on this host, so the engine triangle budget is an external claim.
