# Decimation Proof: 981,077 tris -> 499-9,999 tris

Date: 2026-11-21
Machine: Windows, Blender 5.3.0, CPU Cycles
Workspace: `E:\koosh\Agents\scratch\cs2-decimation-proof`

## TL;DR

A 981,077-triangle hard-surface tank body was reduced to **9,999 triangles (-98.98%)**
with **0.991 mean SSIM** and **0.996 mean silhouette IoU** against the source, using
quadric-error decimation. At 10k tris the clay renders are visually near-identical.
At 4,999 tris the result is still close. At 1,999 tris it is visibly softer but the
silhouette holds (IoU 0.982). At 499 tris it is clearly degraded, as expected.

With a repaired tangent-space normal map, the 2,000-tri LOD recovers the raised surface
detail that pure decimation loses: mean luma tracks the untextured clay render within
5-6%, and the matched A/B is `out/epic_body/blind_vs_normalmap_2k.png`. This is the
difference between blind decimation and a pipeline.

This refutes "500k -> 2k will look terrible like 4k downscaled to 144p" as a blanket
claim. It does **not** refute that blind reduction to 2k loses surface detail; it shows
the loss is graceful and that 10k is effectively free. It also refutes the premise that
public models are mostly 500k-1.5M tris: in a sample of 144 downloadable military-ish
Sketchfab models, the median was 25,983 tris and only 8 exceeded 500k.

## Asset actually used

- Source: Thingiverse model **4650272**, "Epic scale Main battle tank" by **JahnZizka**
- File: `Body_with_plasmas_unsupported.stl`, 46.78 MB
- Verified triangles: **981,077** (binary STL header and file size agree)
- Subject: Warhammer-style Leman Russ battle tank hull. It is military hard-surface,
  but it is **not a modern real-world vehicle**. This is a labelled deviation.
- License: the archive README says "licensed under cc" with **no variant specified**.
  The Thingiverse page is behind a Cloudflare challenge for headless clients, so the
  exact CC variant could not be verified. Not redistributable until clarified.

A real modern vehicle was also acquired: a T-80U STL from Thingiverse model 5398540,
verified **114,380 triangles**. That is below the 500k-1.5M range, which is itself
evidence about the premise. The 76 MB companion RAR was RAR5 and unreadable with the
tools present initially.

## Method

1. Import and join mesh, triangulate, normalize to ~2 units, center.
2. For each target T, duplicate the HIGH mesh and apply a Decimate/COLLAPSE modifier
   with `use_collapse_triangulate=True`, iterating the ratio until the result is <= T.
3. Smart UV Project the low-poly (66 degree angle limit, 0.02 island margin).
4. Bake high-to-low tangent-space normals. The first selected-to-active pass produced
   maps whose normals pointed sideways/inward (blue channel far below 1.0). The working
   route is: recalculate LOD normals, Data Transfer `CUSTOM_NORMAL` from HIGH to the
   LOD, self-bake NORMAL into the LOD's own tangent frame, then clear the custom
   normals so the map is not applied twice. Implemented in `pipeline/fixnormals.py`.
5. Export GLB and FBX per LOD; build a Principled material with the baked normal map.
6. Render HIGH and every LOD with **one shared camera/light rig** derived from the HIGH
   bounding box, 1280x720, 32 samples, film transparent.
7. For the fair test, re-render every object with the **same neutral clay material**
   (`renders_clay/`). No albedo, no normal maps, no material differences: only geometry.
8. Compute PSNR, SSIM and silhouette IoU against HIGH for each view.

## Results

| LOD | tris | reduction | GLB | PSNR avg | SSIM avg | silhouette IoU |
|---|---:|---:|---:|---:|---:|---:|
| HIGH | 981,077 | 0% | - | - | - | - |
| 10,000 | 9,999 | 98.98% | 1,035 KB | 32.05 dB | **0.991** | **0.996** |
| 5,000 | 4,999 | 99.49% | 442 KB | 29.26 dB | 0.983 | 0.991 |
| 2,000 | 1,999 | 99.80% | 202 KB | 26.74 dB | 0.970 | 0.982 |
| 1,000 | 999 | 99.90% | 133 KB | 24.77 dB | 0.953 | 0.970 |
| 500 | 499 | 99.95% | 99 KB | 23.57 dB | 0.940 | 0.956 |

Per-view metrics: `out/epic_body/metrics.json`.

Visual evidence:

- Contact sheet, all 6 levels x 3 views: `out/epic_body/contact_sheet.png`
- Clay renders: `out/epic_body/renders_clay/{HIGH,LOD_*}_{34front,side,rear}.png`
- Repaired normal-mapped renders (10k, 2k): `out/epic_body/renders_fixed/`
- Exactly matched normal-mapped renders for the A/B: `out/epic_body/renders_fixed_matched/`
- Worker's clay references: `out/epic_body/renders_clay_fixed/`
- Blind-vs-normal-mapped 2k A/B: `out/epic_body/blind_vs_normalmap_2k.png`
- Exports: `out/epic_body/lod_<T>/lod_<T>.glb` and `.fbx`

The A/B is `renders_clay/LOD_2000_34front.png` against
`renders_fixed_matched/LOD_2000_34front.png`: same camera, same lights, same 0.72 clay
base color. The only change is whether the repaired normal map is connected.

Normal-map repair verification (mean luma over silhouette, same mesh and lights):

| LOD | view | normal-mapped | clay | ratio |
|---|---|---:|---:|---:|
| 10,000 | 34front | 0.880 | 0.889 | 0.990 |
| 10,000 | side | 0.719 | 0.724 | 0.993 |
| 10,000 | rear | 0.864 | 0.871 | 0.991 |
| 2,000 | 34front | 0.851 | 0.894 | 0.952 |
| 2,000 | side | 0.699 | 0.740 | 0.945 |
| 2,000 | rear | 0.823 | 0.878 | 0.937 |

Repaired map means moved from (0.044, 0.043, 0.072) at 10k and (0.175, 0.172, 0.299)
at 2k to (0.467, 0.466, 0.814) and (0.395, 0.393, 0.669), i.e. close to the required
(0.5, 0.5, 1.0). Full detail: `reports/normalmap_fix.md`.

## What the numbers mean

- 10k tris is inside the stated CS2 ceiling (~10,000) and is visually indistinguishable
  at normal viewing distance in the contact sheet. 981k -> 10k is a 98.98% cut.
- 5k is the better trade for a prop: SSIM 0.983, IoU 0.991.
- 2k preserves the silhouette (IoU 0.982) but pure geometry loses small raised detail.
  With the repaired normal map, the 2k LOD tracks the clay luma within 5-6% and the
  raised detail (rivets, panel lines, track links) comes back. That is the standard
  reason a decimation pipeline bakes a normal map instead of shipping raw geometry.
- 500 tris is a distance LOD, not a hero asset. It degrades as expected.

## Honest limitations

1. **Normal-map bake needed a second pass.** The first selected-to-active bake encoded
   sideways/inward normals because the coarse LOD's split normals are an unstable
   tangent basis. It was repaired with Data Transfer custom normals + self-bake, and the
   repaired 10k/2k maps now shade within 1% / 5-6% of the clay reference. LOD 5,000 /
   1,000 / 500 were not re-baked in this pass. The unfixed maps are still present in
   `out/epic_body/renders/`; the fixed evidence is in `renders_fixed/`.
   This is the concrete meaning of "finicky": the geometry step is easy, the bake
   validation is where a human eye still earns its keep.
2. **Asset is a sci-fi tank, not a modern T-80/Abrams.** The freely downloadable
   modern T-80U found was 114k tris, not 500k+. The 500k+ public modern models are on
   Sketchfab and require an authenticated download token.
3. **License is under-specified.** "cc" with no variant. Cannot be shipped as-is.
4. **No in-engine verification.** No CS2 install or workshop tools are present on this
   host, so the 2k/10k limits are external claims, not re-measured in Source 2.

## Where the agent is blocked without the operator

| # | Gap | Exact evidence | Human needed for |
|---|---|---|---|
| 1 | Sketchfab acquisition | `GET /v3/models/{uid}/download` returns HTTP 401 without a token; OAuth needs app registration + user consent | Supplying a scoped token or approving OAuth |
| 2 | Licence triage | 144-model sample: CC-BY 119, CC-BY-NC 15, Free Standard 4, CC-BY-NC-ND 2, CC-BY-NC-SA 2, CC0 2. CC-BY-NC-ND forbids the derivative itself | Legal/usage decision |
| 3 | Thingiverse provenance | Page returns a Cloudflare JS challenge; archive license says only "cc"; API needs a token | Reading the page / confirming the CC variant |
| 4 | Source 2 documentation | `developer.valvesoftware.com` serves an Anubis proof-of-work challenge to non-browser clients; Valve publishes no Source 2 docs/code | Mirrored/offline docs or authorized access |
| 5 | In-engine compile/validate | No CS2 install or workshop tools on this host; tooling is closed | A machine with CS2 + a headless validate command |
| 6 | Cited repos | Dino, WSM3d, phenotype-gfx are absent from all four scanned roots. PhenoShared exists only as a blobless partial clone with 42,220 staged deletions, so grep gives false negatives | A clean clone or live repo access |
| 7 | Live commits | GitHub shows READMEs; source is untracked or release-only | Tracked source, PRs, CI, tags |
| 8 | Visual acceptance | The normal-map bake needed an eye to catch the shading defect | Human sign-off or a golden-image rubric |
| 9 | RAR/7-Zip | No 7-Zip/unrar installed; had to fetch portable 7-Zip to open a RAR5 archive | Nothing, once provisioned |

## Why it is not "fully OSS"

- **The mod is source-available, not open source.** If the source is not in git, an
  outside contributor cannot open a PR, bisect a regression, reproduce a build, or
  merge a fork. Release-only or untracked source is a distribution, not a project.
- **Public assets are not OSS assets.** Downloadable != licensed for modification and
  redistribution. The intersection of "500k+ triangles" and "license permits a shipped
  derivative" is tiny. The model used here literally says "cc" without a variant.
- **The toolchain is open, the target is not.** Blender (GPL), meshoptimizer and xatlas
  (MIT), trimesh (MIT) all run headless. Source 2 is closed and undocumented, and the
  CS2 workshop pipeline cannot be exercised from this host.
- **Authentication is the real wall, not triangles.** Discovery is anonymous. Acquisition
  and shipping are gated by tokens, ToS consent, licence judgement, and a human's eye.

## What would make this agent-operable

1. A clean git repo per component: tracked source, build script, CI, tags, LICENSE.
2. An asset manifest with source URL, SPDX license, SHA-256, and triangle count, checked
   into the repo.
3. Scoped API credentials issued to the agent (Sketchfab/Thingiverse), not a browser
   session.
4. An offline mirror of the engine docs and a `validate-asset` command that runs
   headless and returns pass/fail plus triangle/LOD counts.
5. A golden model plus expected metrics for regression, and a visual-acceptance rubric
   so the agent can produce A/B sheets and a human only signs off.

## Reproduction

```
cd E:\koosh\Agents\scratch\cs2-decimation-proof

# full pipeline on the 981k tank body
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup ^
  -P pipeline\dlod.py -- --input "assets\raw\epic\files\Body_with_plasmas_unsupported.stl" ^
  --tag epic_body --targets 10000,5000,2000,1000,500 --tex 2048 --maps NORMAL ^
  --render-samples 24 --outdir "out\epic_body"

# fair clay comparison and metrics
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b "out\epic_body\work.blend" ^
  -P pipeline\rerender_clay.py -- --tag epic_body --samples 32
pipeline\venv\Scripts\python.exe pipeline\compare_sheet.py --tag epic_body
```

Runtime on this machine: 306 s for prep + 5 LODs + bake + export + render; 151 s for
the clay re-render; metrics are slow only because the venv's numpy/PIL import takes
about 100 s on E:.
