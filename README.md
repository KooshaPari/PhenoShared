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
- There is no single "the asset" with a single licence. Four different third-party
  sources back different parts of this proof and they do not share a licence. See
  the licence table below before republishing anything.
- The first normal-map bake was defective (dark/faceted). It was repaired for the 10k
  and 2k LODs with Data Transfer custom normals + self-bake; 5k/1k/500 were not re-baked.
  That defect is itself part of the "finicky" point.
- No CS2 install on this host, so the engine triangle budget is an external claim.

## Licences and redistribution status

Full evidence, verbatim quotes and the per-file hashes are in
`assets/LICENSE-EVIDENCE.md`. This table is the short form and it is the one to read
before publishing a render or an LOD. "DISPUTED" means the available evidence
conflicts and a human has to resolve it. No redistribution right is claimed for a
disputed or unversioned licence.

| Asset (role in this repo) | Author / source | Licence the evidence actually supports | Redistribution status |
|---|---|---|---|
| `Body_with_plasmas_unsupported.stl`, 981,077 tris. The headline 981k -> 500 ladder, all of `out/epic_body/`. | JanZizka, Thingiverse thing:4650272, "Epic scale Main battle tank" | **CC BY 4.0.** The zip's `LICENSE.txt` names no version, but the canonical page's schema.org JSON-LD carries `"license":"http://creativecommons.org/licenses/by/4.0/"` with author `JanZizka`. Captured 2026-11-24: `assets/license/thingiverse-4650272.page.html` (HTTP 200, SHA-256 `724e8c48...57ca36`), sidecar `assets/license/thingiverse-4650272.md`. | **Redistributable with attribution.** Credit JanZizka and indicate changes. Caveats: the visible licence selector is client-side rendered so only the JSON-LD was capturable; there is no Wayback snapshot; the item is a declared remix of four other Thingiverse items whose licences are not established here. The API route needs an app token (401) and `/oembed` is not an endpoint. |
| `1/16 RC TANK T-80U`, thing:5398540 (t80u ladder, `out/t80u/`) | xiao yang (`xz305913316`) | CC0 1.0. Archive.org item metadata `licenseurl` = `https://creativecommons.org/publicdomain/zero/1.0/`, with the CC0 legalcode saved and the zip size and SHA-256 matching the archive listing. | **Redistributable.** CC0 waives copyright, attribution is not required (it is given here anyway). Caveat: the evidence is the archive.org mirror's metadata, not a live capture of the Thingiverse page. |
| `t72b_destroyed.glb`, `t72b_tank_only.glb` (t72b ladder, `out/t72b/`) | 3dtomchuk, Sketchfab "Destroyed Russian tank T-72b" | CC BY 4.0, read from the `asset.extras` block embedded by Sketchfab's own exporter (`Sketchfab-13.17.0`), which carries author, licence URL and source URL. `t72b_tank_only.glb` is proven to be a local derivative of `t72b_destroyed.glb` by measurement, not by filename. | **Attribution required.** Redistributable under CC BY 4.0 with attribution to 3dtomchuk and an indication that changes were made. The download chain of custody for the parent file is still unrecorded (see `LICENSE-EVIDENCE.md` section 2.4). |
| `military_landvehicle_kit.glb`, 133.11 MB (layout recon only, `out/kit_34.png`, `out/kit_top.png`) | britdawgmasterfunk, Sketchfab "Military Landvehicle Kit 1.2 (CC0)", model UID `91f495435f624d8b97a768f692aa6ce9` | **CC BY 4.0.** Settled 2026-11-24 from the GLB's own JSON chunk: `asset.extras` has exactly four keys and `"license": "CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)"`. Confirmed by the Sketchfab model API (HTTP 200, `"slug": "by"`, `"url": "http://creativecommons.org/licenses/by/4.0/"`) and by the model page (`License: CC Attribution`). The `"(CC0)"` in the title is free text and is contradicted by the machine-readable field; the author's description explains it as a Sketchfab upload-form limitation. Captures and hashes: `assets/license/military-landvehicle-kit.md`. | **Attribution required.** Credit britdawgmasterfunk and indicate changes. Not public domain. The geometry itself is not committed (see `.gitignore`). |

Not used by the pipeline, kept for comparison only: Thingiverse thing:5144419
(V3 scutum) and thing:3332336 (Battle Tank). Those are labelled CC-BY-4.0 in
`LICENSE-EVIDENCE.md`, are under the gitignored `assets/raw/`, and are not needed to
reproduce anything here.

