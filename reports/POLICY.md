# Decimation policy: COLLAPSE vs planar-first, and what the evidence actually says

Date: 2026-11-21
Host: Windows, Blender 5.3.0, Cycles CPU, 1280x720
Workspace: `E:\koosh\Agents\scratch\cs2-decimation-proof`
Code: `pipeline/policy_decimate_full.py` (exact code that ran) and
`pipeline/policy_decimate.py` (same file, kept for the filename contract)
Data: `out/policy/policy.json`, `out/policy/renders/`, `out/policy/sheets/`,
`out/policy/tex/`

## Answer in one paragraph

The policy diagnosis is **correct and now quantified**: a 12 degree planar
(`DISSOLVE`) pass over the 981,077-triangle HIGH mesh removes **684,092
triangles (69.7%)** and leaves 296,985. Almost 70% of the high-poly surface is
near-planar relief below 12 degrees, which is exactly the rivets, bolts and
panel micro-detail that uniform COLLAPSE was spending geometry on. The
policy **fix is not yet a measured quality win**: at equal budgets (2,000 and
499 tris) variant B (planar-first + cage normal bake) did **not** beat variant A
(uniform COLLAPSE) on silhouette IoU, PSNR or windowed SSIM in this run. The
close-ups do show the intended qualitative difference, A lumpy/noisy with a
mangled stowage box, B a flatter wall whose rivets read as normal-map relief,
but B's normal maps are only partly neutral and carry dark artifacts. The
direction is supported; the numeric superiority is not.

## What was run

Both variants start from the same HIGH (981,077 tris, normalised to 2.0 units,
`out/epic_body/work.blend`), get Smart UV Project, a Cycles
selected-to-active **cage/ray** tangent normal bake at 1024x1024
(cage 0.0302, max ray 1.2567, island fill 99.98-100%, 0.8-1.0 s per bake), and
the same clay material (base 0.42/0.43/0.45, roughness 0.52) with the normal
map on a Tangent Normal Map node. Renders: identical camera and lights, 12
samples + OIDN, 1280x720, one riveted-hull close-up and one 3/4 full-body view.

- Variant A: `Decimate/COLLAPSE` with `use_collapse_triangulate` to T.
- Variant B: `Decimate/DISSOLVE` (`angle_limit` 12 deg,
  `use_dissolve_boundaries=True`, delimit MATERIAL/SEAM) on a copy of HIGH,
  triangulate, then COLLAPSE the residual to the same T.

Planar pass cost: 194 s for the 981k mesh, 113,868 faces after dissolve,
296,985 tris after triangulation.

## Results (measured)

| target | variant | tris | verts | peak frac | normal mean B | close IoU | close SSIM | close PSNR | close luma/HIGH | full IoU | full SSIM | full PSNR |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| HIGH | ref | 981,077 | - | - | - | 1.0000 | 1.0000 | - | 1.000 | 1.0000 | 1.0000 | - |
| 2,000 | A COLLAPSE | 1,999 | 996 | 0.384 | 0.823 | 0.9882 | 0.3557 | 17.11 | 0.976 | 0.9770 | 0.4869 | 14.75 |
| 2,000 | B planar | 1,999 | 996 | 0.475 | 0.747 | 0.9852 | 0.3170 | 16.41 | 0.974 | 0.9719 | 0.4719 | 14.14 |
| 500 | A COLLAPSE | 499 | 246 | 0.583 | 0.794 | 0.9818 | 0.2752 | 13.88 | 0.936 | 0.9512 | 0.4247 | 11.40 |
| 500 | B planar | 499 | 246 | 0.882 | 0.707 | 0.9793 | 0.2107 | 14.07 | 0.959 | 0.9324 | 0.4100 | 10.08 |

`peak frac` = fraction of vertices whose normal deviates more than 25 degrees
from the mean normal within a 3%-of-bbox neighbourhood. `normal mean B` is the
mean blue channel of the baked map over covered texels (1.0 = perfectly
neutral). All per-view numbers are in `out/policy/policy.json`.

### Two results that go against the hypothesis

1. **`peak_fraction` and close-up high-frequency energy did not separate the
   variants in the expected direction.** B is *higher* on both (0.475 vs 0.384
   at 2k, 0.882 vs 0.583 at 500; hf energy 0.294 vs 0.264 at 2k). Once the flat
   wall is dissolved, the collapse budget is squeezed into the remaining curved
   regions, so B has fewer, larger, harder-edged facets, and a large flat facet
   on a curved form registers as a *bigger* normal deviation than a dense field
   of small rivet bumps. The metric measures facet-scale deviation, not
   rivet-scale noise, so it cannot carry the claim. It is reported here rather
   than dropped.
2. **B's normal maps are not fully neutral** (mean B 0.747 at 2k, 0.707 at 500,
   vs 0.823/0.794 for A). The close-up shows dark patches and a few black
   triangles near the stowage box. A planar low-poly is a better tangent basis
   than a collapsed one, but the bake still needs a real cage object and higher
   samples, plus a normal-map repair pass, before these maps ship.

The 2k and 500 SSIM values are low for both variants partly because the renders
are only 12 samples: noise is present in both images and depresses SSIM and
PSNR. Do not read these as absolute quality; read them as an A/B pair.

## What the close-up shows

`out/policy/sheets/compare_close_2000.png` and
`out/policy/sheets/compare_close_500.png` are HIGH | A | B at 1280x720 each.
The HIGH panel (`out/policy/renders/HIGH_close.png`) is a clean riveted hull
wall with a stowage box, lifting lugs and a track-guard bracket.

- **A 2k**: the wall reads as lumpy, blotchy noise; the rivet rows have merged
  into ridges, and the stowage box front is torn into large faceted triangles.
- **B 2k**: the wall plane stays flat, the rivet rows read as relief carried by
  the normal map, and the box keeps its rectangular front, with dark artifacts
  where the bake is weak.
- **A/B 500**: both are degraded. A retains a noisy, irregular wall; B is
  visibly flatter but the map artifacts grow.

Full-body views (`compare_full_2000.png`, `compare_full_500.png`) show the trade
at distance: B holds the silhouette slightly worse (IoU 0.972 vs 0.977 at 2k,
0.932 vs 0.951 at 500) because planar-first concentrates the residual budget
on curvature rather than outline-critical edges.

## Policy recommendation (what to change in the pipeline)

1. Adopt a **two-stage policy** in the LOD builder: a planar/curvature pass
   first (10-15 deg, `use_dissolve_boundaries=True`), then COLLAPSE the residual
   to the budget. It is cheap (one extra modifier, 194 s for 981k) and it
   demonstrably removes 70% of the triangles that are pure micro-relief.
2. Keep a **minimum silhouette allowance**: reserve part of the budget for
   outline-adjacent edges before collapsing, otherwise planar-first trades full
   body IoU for close-up flatness (measured above).
3. Do **not** treat the change as a quality upgrade until the bake is fixed:
   build a real cage object for the projection, raise bake samples, verify
   `mean B > 0.85` and `frac B < 0.5` near zero, and run the existing
   `fixnormals.py` transfer/bake repair. A flat wall with a half-broken normal
   map is worse than a lumpy wall with a correct one.
4. At 500 the policy difference is real but the floor is real too: 499 tris
   cannot hold the lifting lugs and the bracket, in either policy.

## What worked and what failed (exact)

Worked:
- Import/planar/collapse/bake/render/metrics pipeline in one headless Blender
  invocation; all 10 PNGs and 4 comparison sheets listed below exist.
- Cage/ray bake fills 99.98-100% of islands at 1024x1024 in about 1 s.
- Planar 12 deg reduction: 981,077 -> 296,985 tris (69.7%).

Failed or not run:
- **Wireframe close-up for B at 2k failed**: `ShaderNodeWireframe` in Blender
  5.3 has no `.size` property (`AttributeError: 'ShaderNodeWireframe' object
  has no attribute 'size'`). The crash happened after the B_500 renders, so
  `out/policy/policy.blend` was never saved and the wireframe image does not
  exist. This is an API-name bug in my script, not a Blender limitation.
- **1k and 5k targets were not built or rendered** in the timebox. Only 2,000
  and 499 exist.
- **In-process STL import hung** while `E:` (a 4 TB HDD) was at disk queue
  length 100-280 from concurrent agents: two Blender runs sat idle at ~0.2 GB
  resident and were killed. All work was moved to
  `C:\Users\koosh\Agents\scratch\policy_tmp\` on the SSD and copied back to
  `out/policy/`. The pipeline itself is fine; the storage was the blocker.
- `pipeline/policy_decimate.py` was overwritten by a peer worker mid-run with a
  101-line stub. The stub is preserved as
  `pipeline/policy_decimate.iwazaru.bak`; both `policy_decimate.py` and
  `policy_decimate_full.py` now hold the implementation above.

## Files that exist on disk

- `pipeline/policy_decimate_full.py` (21,791 bytes, exact code that ran)
- `pipeline/policy_decimate.py` (21,791 bytes, synced copy)
- `out/policy/policy.json`
- `out/policy/renders/`: `HIGH_close.png`, `HIGH_full.png`,
  `A_2000_close.png`, `A_2000_full.png`, `B_2000_close.png`,
  `B_2000_full.png`, `A_500_close.png`, `A_500_full.png`, `B_500_close.png`,
  `B_500_full.png`
- `out/policy/sheets/`: `compare_close_2000.png`, `compare_close_500.png`,
  `compare_full_2000.png`, `compare_full_500.png`
- `out/policy/tex/`: `A_2000_normal.png`, `B_2000_normal.png`,
  `A_500_normal.png`, `B_500_normal.png`

## Reproduce

```bat
cd /d E:\koosh\Agents\scratch\cs2-decimation-proof

REM build + bake + render 2k and 500 on the SSD scratch copy of the scene
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup ^
  -P pipeline\policy_decimate_full.py -- ^
  --blend C:\Users\koosh\Agents\scratch\policy_tmp\work.blend ^
  --outdir C:\Users\koosh\Agents\scratch\policy_tmp\out ^
  --targets 2000,500 --angle 12 --tex 1024 --samples 12

REM metrics + sheets only
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup ^
  -P pipeline\policy_decimate_full.py -- ^
  --blend C:\Users\koosh\Agents\scratch\policy_tmp\work.blend ^
  --outdir C:\Users\koosh\Agents\scratch\policy_tmp\out ^
  --targets 2000,500 --metrics-only
```

## 5k / 1k / 500 follow-up (8 degree planar, reload-orphaned run)

The 5k/1k/500 A/B was run at 8 degrees on the same HIGH after the 2k/500 run. The
server reloaded before the metrics and sheet stage, so the numbers below are tri
counts and peak fractions from the build log, and the new PNG sheets are the visual
evidence. The hybrid C_5000 pass started but was orphaned before it finished.

- 8 degree planar pass: 981,077 -> 530,975 tris (54.1% of HIGH), less aggressive
  than the 12 degree pass (296,985).
- 5,000: A 4,999 tris / peaks 0.397 / mean_b 0.816; B 4,999 / peaks 0.390 /
  mean_b 0.776. Visual: B's wall is flatter and the stowage box is mostly intact,
  but there are dark bake artifacts along the lower hull and track guard. A is
  noisier but has no black holes. This is the closest level; B is plausible but
  not clean.
- 1,000: A 999 / peaks 0.529 / mean_b 0.854; B 999 / peaks 0.615 / mean_b 0.805.
  Visual: B has a black hole/tear in the stowage box front and heavy dark
  artifacts; A tears/streaks the box but has no hole. B is not shippable at 1k.
- 500: A 499 / peaks 0.583 / mean_b 0.815; B 499 / peaks 0.688 / mean_b 0.779.
  B is worse, same pattern as the 12 degree run.

Conclusion: planar-first is directionally right at 5k, but the current bake and
planar dissolve damage small features (stowage box, track guard) and leave
non-neutral maps. The fix is feature protection plus a real cage bake, not a lower
angle alone. 1k and 500 need a protected-feature hybrid or a different policy.

New sheets: `out/policy/sheets/compare_close_5000.png`,
`compare_close_1000.png`, `compare_close_500.png` and the full-body counterparts.

