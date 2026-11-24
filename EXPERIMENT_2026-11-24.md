# EXPERIMENT 2026-11-24 - why the voxel path holes the base plate, and the fix

Date: 2026-11-24, 08:10-09:15 local (Pacific)
Host: KOOSHAPARI-DESK, native Windows
Work root: `E:\koosh\Agents\scratch\cs2-decimation-proof` (nothing written outside it)
Blender: `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe` (5.3.0, hash 02f0899d78e3)

Inputs read before starting: `BRIEF.md`, `T72B_REPORT.md`, `REPAIR_2026-11-24.md`,
`assets\LICENSE-EVIDENCE.md`, `metrics.json`, `pipeline\repair_ladder2_2026_11_24.py`,
`pipeline\dlod.py`, `pipeline\metrics_lod_2026_11_24.py`, `blender_count_all.py`.

Every number in this document was produced on this host in this session and every
visual verdict comes from a PNG listed in section 6 that I opened and looked at.
Nothing was inferred from a filename or a listing.

---

## 1. The claim being tested

The voxel path holes the base plate at every rung: per-view hole fraction 3.25% to
16.50%, "the plate renders as a wire rim" (`T72B_REPORT.md` section 5). The voxel
ladder sits at 16.69-19.12 dB while the collapse 10k reaches 27.79 dB. The question
was whether the holes are caused by the voxel remesh, by the QEM collapse that
follows it, or by their interaction.

The production pipeline confounds the two because it fixes a voxel size and then
decimates the remesh to a triangle target, so the QEM ratio is a *function* of the
voxel size. This experiment breaks that link by varying both independently.

## 2. Design

Script: `pipeline/voxel_plate_matrix_2026_11_24.py`.
Metrics: `pipeline/voxel_plate_metrics_2026_11_24.py`.
Raw output: `out\t72b\matrix\matrix.json`, `out\t72b\matrix\matrix_metrics.json`,
`logs\voxel_plate_matrix.txt`, `logs\voxel_plate_matrix_fixarms.txt`.

Factors, one cell each (4 x 3 grid):

- **voxel size** in {0.04, 0.06, 0.12, 0.16} units. 0.12 is the production 10k
  setting; 0.14 and 0.16 are the production 5k/2k/1k/500 settings.
- **QEM keep-ratio** in {1.00, 0.38, 0.10}, applied to the remeshed body.
  1.00 = remesh only, no collapse at all. 0.38 is the production ratio at voxel 0.12
  (measured in production as 0.37976586 -> 9,602 body tris).

Cell `V0.12_Q0.38` is therefore the production control for the 10k rung.

Everything else is copied verbatim from `pipeline/repair_ladder2_2026_11_24.py`:
same source (`assets\sketchfab\t72b_tank_only.glb`), weld 0.0001, island cleanup at
1% of the 12.6043 diagonal, barrel capsule split with a 400-tri budget and no
remesh, Solidify 0.05 pre-pass, same clay material, same rig derived from HIGH only,
same exposure calibration, same 4 views, 1280x720, samples 16.

Then four extra single-arm cells test candidate fixes at the same 10k budget.

### 2.1 Metrics, and where each comes from

| Metric | Definition | Source |
|---|---|---|
| hole fraction | area enclosed by the silhouette but not filled by it, over the filled silhouette, on the alpha >= 128 mask | `pipeline/metrics_lod_2026_11_24.py::hole_fraction`, the function that produced the published numbers |
| silhouette IoU | IoU of alpha >= 128 masks vs HIGH, same view | same module, `iou_hard` |
| PSNR | RGB 8-bit over the union of the two hard silhouettes | same module, `psnr` |
| SSIM | 11x11 Gaussian, sigma 1.5, K1=0.01, K2=0.03, L=255, union-bbox crop | same module, `ssim` |
| plate-band hole fraction | holes inside the bottom 25% of the silhouette bbox, over the filled area of that band | added in this experiment, `voxel_plate_metrics_2026_11_24.py::plate_band_hole_fraction` |
| plate area | horizontal surface area (|n_z| > 0.8) with triangle centroid z in [0.05, 0.30] | added in this experiment; the band was located first by `pipeline/probe_plate_area_2026_11_24.py`, which found the welded source's single largest horizontal surface there (22.8 m2 in 0.1 m bands) |

Positive control: HIGH against itself gives IoU 1.0, PSNR infinite, SSIM 1.0, and
measures hole fraction 0.0052 on 34front, the value `metrics.json` records.

## 3. Result - hole fraction is a voxel-size effect, not a QEM effect

Mean over the four matched views. `plate area` is the horizontal surface area
(m2) in the z = 0.05-0.30 band after the final join, `solidify` the Solidify
thickness applied before the remesh.

| Cell | voxel | QEM ratio | solidify | tris | remesh tris | plate area m2 | hole fraction | plate-band hole | IoU | PSNR dB | SSIM |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **V0.12_Q0.38 (control = production)** | 0.12 | 0.38 | 0.05 | 10,002 | 25,464 | 27.11 | **0.1244** | 0.3622 | 0.7008 | 17.30 | 0.7368 |
| V0.12_Q1.00 | 0.12 | 1.00 | 0.05 | 25,664 | 25,464 | 27.27 | 0.1232 | 0.3608 | 0.7022 | 17.32 | 0.7378 |
| V0.12_Q0.10 | 0.12 | 0.10 | 0.05 | 2,924 | 25,464 | 27.65 | 0.1214 | 0.3617 | 0.7010 | 17.26 | 0.7347 |
| V0.16_Q1.00 | 0.16 | 1.00 | 0.05 | 13,792 | 13,400 | 30.24 | 0.0651 | 0.2126 | 0.7085 | 17.44 | 0.7374 |
| V0.16_Q0.38 | 0.16 | 0.38 | 0.05 | 5,490 | 13,400 | 30.22 | 0.0662 | 0.2146 | 0.7063 | 17.41 | 0.7359 |
| V0.16_Q0.10 | 0.16 | 0.10 | 0.05 | 1,738 | 13,400 | 30.88 | 0.0607 | 0.2236 | 0.7025 | 17.34 | 0.7341 |
| V0.06_Q1.00 | 0.06 | 1.00 | 0.05 | 151,124 | 150,944 | 38.28 | 0.0318 | 0.0559 | 0.9386 | 24.19 | 0.8756 |
| V0.06_Q0.38 | 0.06 | 0.38 | 0.05 | 57,694 | 150,944 | 38.33 | 0.0321 | 0.0560 | 0.9381 | 24.16 | 0.8745 |
| V0.06_Q0.10 | 0.06 | 0.10 | 0.05 | 15,476 | 150,944 | 38.39 | 0.0319 | 0.0549 | 0.9381 | 24.09 | 0.8715 |
| V0.04_Q1.00 | 0.04 | 1.00 | 0.05 | 389,988 | 389,732 | 45.41 | 0.0029 | 0.0038 | 0.9763 | 29.31 | 0.9073 |
| V0.04_Q0.38 | 0.04 | 0.38 | 0.05 | 148,462 | 389,732 | 45.37 | 0.0029 | 0.0038 | 0.9763 | 29.31 | 0.9071 |
| V0.04_Q0.10 | 0.04 | 0.10 | 0.05 | 39,362 | 389,732 | 45.18 | 0.0029 | 0.0036 | 0.9755 | 29.11 | 0.9035 |

Unreplicated two-way ANOVA on mean hole fraction, interaction used as residual
(so variance shares only, no F-test claimed):

| Source | sum of squares | eta^2 |
|---|---:|---:|
| voxel size | 0.02383855 | **0.9991** |
| QEM ratio | 0.00001007 | **0.0004** |
| interaction (residual) | 0.00001179 | **0.0005** |

Marginal means: voxel 0.04 -> 0.0029, 0.06 -> 0.0319, 0.12 -> 0.1230, 0.16 -> 0.0640;
QEM 0.10 -> 0.0542, 0.38 -> 0.0564, 1.00 -> 0.0558.

Three readings that settle the question:

1. **QEM ratio is irrelevant.** Within every voxel row, hole fraction moves by less
   than 0.006 absolute between a 10x collapse (ratio 0.10) and no collapse at all
   (ratio 1.00). At voxel 0.12 the three ratios give 0.1244 / 0.1232 / 0.1214.
   The same is true of silhouette IoU: 0.7008 / 0.7022 / 0.7010.
2. **Voxel size is not a smooth resolution effect either.** Hole fraction is
   non-monotonic in voxel size: 0.29% at 0.04, 3.2% at 0.06, 12.3% at 0.12, 6.5% at
   0.16. A finer grid being better is expected; 0.16 beating 0.12 by 2x is not. That
   is a grid-alignment signature, not a resolution one.
3. **The quantity that actually moves is the plate's own area.** Plate horizontal
   area after remesh, for the same 0.05 Solidify: 44.30 m2 at voxel 0.04, 37.18 at
   0.06, 26.17 at 0.12, 29.14 at 0.16. The source sheet itself carries 22.8 m2 of
   horizontal area in that band, and a 0.05-thick slab of it should carry about
   twice that (top and bottom). At voxel 0.12 the remesh keeps 26.17 m2, i.e. barely
   more than the single sheet, so the slab's second face and interior are gone.
   That is the hole.

### 3.1 The mechanism

The plate in the source is one-sided (`pipeline/strip_base_z.py` cut the slab down
to a sheet), so `Solidify(0.05)` has to make it a slab. 0.05 is **thinner than the
voxel** at every production setting (0.05 / 0.12 = 0.42, 0.05 / 0.16 = 0.31). A
surface thinner than one voxel cannot be resolved consistently: where the sheet
happens to straddle a voxel boundary the voxeliser keeps two faces, and where it
falls inside one voxel it keeps one or none. The result is a plate with a rim and
holes, and the exact pattern shifts with the voxel size, which is why 0.16 beats
0.12.

Direct test of the mechanism at fixed voxel 0.12, changing only the thickness
(`FIX_SOLID_*` cells):

| Cell | voxel | thickness | thickness/voxel | Solidify | tris | plate area m2 | hole fraction | plate-band hole | IoU | PSNR dB | SSIM |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| V0.12_Q0.38 (production) | 0.12 | 0.05 | 0.42 | 0.05 | 10,002 | 27.11 | 0.1244 | 0.3622 | 0.7008 | 17.30 | 0.7368 |
| FIX_SOLID_0.10 | 0.12 | 0.10 | 0.83 | 0.10 | 10,962 | 41.24 | 0.0239 | 0.0377 | 0.8180 | 19.68 | 0.7934 |
| FIX_SOLID_0.16 | 0.12 | 0.16 | 1.33 | 0.16 | 11,494 | 42.64 | 0.0021 | 0.0050 | 0.9254 | 22.66 | 0.8430 |

Hole fraction falls 59x (12.44% -> 0.21%) and plate area rises to 42.64 m2 once the
thickness exceeds the voxel. Nothing else changed.

### 3.2 Budget-matched fix candidates at ~10k

| Cell | voxel | solidify | QEM ratio | tris | hole fraction | plate-band hole | IoU | PSNR dB | SSIM |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **V0.12_Q0.38 (production)** | 0.12 | 0.05 | 0.38 | 10,002 | 0.1244 | 0.3622 | 0.7008 | 17.30 | 0.7368 |
| **FIX_VOX_0.04** | 0.04 | 0.05 | 0.02464 | **9,998** | **0.0027** | **0.0031** | **0.9745** | **28.51** | **0.8980** |
| FIX_VOX_0.06 | 0.06 | 0.05 | 0.0637 | 10,002 | 0.0309 | 0.0544 | 0.9381 | 24.05 | 0.8700 |
| FIX_SOLID_0.16 | 0.12 | 0.16 | 0.38 | 11,494 | 0.0021 | 0.0050 | 0.9254 | 22.66 | 0.8430 |

`FIX_VOX_0.04` wins: at the same 10k budget it reaches IoU 0.9745 and 28.51 dB, which
is the collapse 10k's IoU (0.9745) and better PSNR (27.79 dB), for 63 more triangles.

## 4. What was changed, and why the rungs differ

Script: `pipeline/repair_ladder3_2026_11_24.py` (one setting differs from
`repair_ladder2`: the voxel size, and for the two lowest rungs the Solidify
thickness). Per-rung record: `out\t72b\pipeline_repair3_final_2026_11_24.json`
(merged by `pipeline/merge_repair3_2026_11_24.py`).

| Rung | before voxel/solidify | after voxel/solidify | reason |
|---|---|---|---|
| 10,000 | 0.12 / 0.05 | **0.04 / 0.05** | plate kept, best measured silhouette at this budget |
| 5,000 | 0.14 / 0.05 | **0.04 / 0.05** | same |
| 2,000 | 0.16 / 0.05 | **0.04 / 0.05** | same |
| 1,000 | 0.16 / 0.05 | **0.12 / 0.16** | see below |
| 500 | 0.16 / 0.05 | **0.12 / 0.16** | see below |

The 1k and 500 rungs cannot use voxel 0.04. A 0.04 remesh is 389,732 tris and the
collapse cannot reach them from it: asking for a 397-tri body returns **742**
(single pass) and **918** (staged halving), a measured topology floor, and a first
attempt at the 500 rung produced a non-compliant 816-tri GLB. At voxel 0.12 with
Solidify 0.16 the remesh is 29,204 tris, the same request returns 396, and the plate
survives because 0.16 > 0.12. The 1k rung built at 0.04/0.05 did reach 998 tris but
scored IoU 0.8088 / 19.21 dB; the 0.12/0.16 build scores 0.9217 / 22.27 dB, so the
substitution is also the better one.

Build cost, stated because it is real: voxel 0.04 costs ~40 s of remesh per rung
against ~4 s at 0.12. It does not change the shipped artifact size or triangle
count, only the generation time.

## 5. Verification

### 5.1 The comparison rig did not move

Each Blender run re-derived the camera and lights from HIGH and rendered HIGH before
building anything, then compared that render against the archived before-fix HIGH
(`out\t72b\baseline_2026_11_24_before_fix\renders\HIGH_34front.png`):

```
RIG CHECK new HIGH vs archived HIGH: iou=1.000000 psnr=99.0 dB luma 0.2407 vs 0.2407
```

That was measured on all three runs (`logs\repair_ladder3.txt`,
`logs\repair_ladder3_500_c12.txt`, `logs\repair_ladder3_1000_c12.txt`). HIGH itself
was not retouched.

### 5.2 Recount with the calibrated bmesh counter

Command (calibrated counter, imports each GLB, evaluates the depsgraph and
triangulates with `bmesh.ops.triangulate`; it does not trust glTF accessors):

```
blender -b -P blender_count_all.py -- <the 8 shipped GLBs> <the 6 archived before-fix GLBs>
```

Raw output: `logs\blender_counts_after_fix.txt`. Band from `BRIEF.md`:
500-10,000 triangles, hard ceiling 10,000.

| File | before | after | band | ceiling |
|---|---:|---:|---|---|
| `out\t72b\lod_vox_10000\lod_10000.glb` | 9,997 | **9,999** | in | pass |
| `out\t72b\lod_vox_5000\lod_5000.glb` | 4,999 | **4,998** | in | pass |
| `out\t72b\lod_vox_2000\lod_2000.glb` | 1,998 | **1,998** | in | pass |
| `out\t72b\lod_vox_1000\lod_1000.glb` | 998 | **998** | in | pass |
| `out\t72b\lod_vox_500\lod_500.glb` | 498 | **498** | in | pass |
| `out\t72b\gltfpack\t72b_10k.glb` (repacked from the new 10k) | 9,997 | **9,999** | in | pass |
| `out\t72b\lod_10000\lod_10000.glb` (collapse, untouched) | 9,935 | 9,935 | in | pass |
| `out\t72b\lod_col_5000\lod_5000.glb` (collapse, untouched) | 4,937 | 4,937 | in | pass |

No file is below 500 or above 10,000. The repack command was
`tools\gltfpack\gltfpack.exe -i out\t72b\lod_vox_10000\lod_10000.glb -o out\t72b\gltfpack\t72b_10k.glb -cc`.

### 5.3 Before and after, same rig, same metric definitions

Both columns produced by `pipeline/metrics_lod_2026_11_24.py` (the after column via
`pipeline/metrics_after_fix_2026_11_24.py`, which imports it and overrides only the
level list and the output path). Table written by
`pipeline/diff_before_after_2026_11_24.py` to `out\t72b\before_after_2026_11_24.json`.

| Level | tris before -> after | hole before -> after | IoU before -> after | PSNR before -> after | SSIM before -> after |
|---|---|---|---:|---:|---:|
| VOX_10000 | 9,997 -> 9,999 | 0.1244 -> **0.0027** | 0.7008 -> **0.9745** | 17.30 -> **28.51** | 0.7368 -> **0.8980** |
| VOX_5000 | 4,999 -> 4,998 | 0.0880 -> **0.0032** | 0.8047 -> **0.9708** | 19.12 -> **27.58** | 0.7746 -> **0.8782** |
| VOX_2000 | 1,998 -> 1,998 | 0.0828 -> **0.0141** | 0.6903 -> **0.9426** | 17.10 -> **24.23** | 0.7192 -> **0.8498** |
| VOX_1000 | 998 -> 998 | 0.0745 -> **0.0051** | 0.6894 -> **0.9217** | 17.08 -> **22.27** | 0.7176 -> **0.8370** |
| VOX_500 | 498 -> 498 | 0.0745 -> **0.0050** | 0.6651 -> **0.9215** | 16.69 -> **22.04** | 0.7081 -> **0.8366** |
| COL_10000 (unchanged) | 9,935 | 0.0043 | 0.9745 | 27.79 | 0.9040 |
| COL_5000 (unchanged) | 4,937 | 0.0274 | 0.8316 | 19.44 | 0.7595 |

HIGH's own hole fraction under the same definition is 0.0041. The voxel 10k and 5k
rungs are now at or below it. The two rungs that used to sit 10.5 dB and 8.7 dB
under the collapse 10k (VOX_10000 and VOX_5000) are now level with it on IoU and
ahead of it on PSNR.

Per-view hole fraction after the fix (34front / side / rear / barrel):
VOX_10000 0.0024 / 0.0013 / 0.0030 / 0.0042; VOX_5000 0.0033 / 0.0013 / 0.0033 /
0.0048; VOX_2000 0.0227 / 0.0107 / 0.0080 / 0.0150; VOX_1000 0.0101 / 0.0022 / 0.0022
/ 0.0060; VOX_500 0.0086 / 0.0022 / 0.0013 / 0.0080.

Project-definition metrics (the definitions `out\epic_body` used) move the same way:
VOX_10000 alpha_iou 0.7156 -> 0.9772, PSNR 17.34 -> 27.05 dB, SSIM 0.7278 -> 0.8960.

## 6. Visual verdicts, from looking at the renders

All 1280x720, one rig, clay. Files in `out\t72b\renders\`.

| File | What I saw |
|---|---|
| `HIGH_34front.png` | Wrecked T-72B on a thick rectangular slab. Plate solid with a clean rim and a raised tab at the rear-right corner. Gun tube crossing to the right. |
| `matrix\renders\V0.12_Q0.38_34front.png` | The old failure: the plate is a **wire outline** with the interior missing and a rectangular hole through it; the tank is a fused blob. This is the control cell, and it matches the shipped pre-fix render. |
| `matrix\renders\FIX_VOX_0.04_34front.png` | Plate is a solid slab with a continuous rim, same outline as HIGH; hull, turret and track line read; the raised rear tab is present. |
| `matrix\renders\FIX_SOLID_0.16_34front.png` | Plate solid with no holes, but the slab's top has an angular notch near the rear and the hull reads softer than the 0.04 cell. |
| `T72B_VOX_10000_34front.png` | Plate solid slab, continuous rim, no holes through it; hull, turret mass, track line and gun read. Closest of the ladder to HIGH. |
| `T72B_VOX_10000_side.png` | Plate solid from the side, no interior gap. Two residual defects visible: a notch in the plate's top surface near the right end, and one thin fragment standing on the plate under the hull. |
| `T72B_VOX_2000_34front.png` | Plate solid; a narrow slit where the plate meets the raised rear block, and one thin spike near the hull rear. Reads as a wrecked tank on a base. |
| `T72B_VOX_1000_34front.png` | Plate solid with a clean rim; hull and turret faceted; a diagonal beam (the gun) crosses toward the plate edge. |
| `T72B_VOX_500_side.png` | Plate solid from the side. The tank is a faceted lump; one thin vertical fragment stands on the plate near its centre-left. Does not read as a tank from this view. |
| `T72B_VOX_10000_barrel.png` | Gun tube present, continuous, straight, resting across the plate. |
| `T72B_VOX_500_barrel.png` | Gun tube present as a continuous tapered spike from the turret. Thinner than at 10k but not broken. |

The barrel is intact at both extremes, so the protected-barrel constraint still
holds after the setting change.

## 7. What is still broken

Stated plainly, with the number that shows it:

1. **Low rungs still do not read as a tank from the side or rear.** VOX_500 at 498
   tris has IoU 0.9215, which is a big improvement, but visually it is a faceted
   lump: running gear merged into one wedge, no road wheels, no ERA detail. This is
   the 500-tri budget, not the plate. It was already reported as not fixed in
   `REPAIR_2026-11-24.md` section 6 and it is still true.
2. **Residual slivers and a plate-top notch.** VOX_10000 side shows a thin fragment
   standing on the plate and a notch in the plate's top surface near the right end;
   VOX_500 side shows one vertical fragment. They are small (well under the 1% island
   threshold for the fragment that survives, since it is attached) but visible.
   Cause: the solidified slab's rim and the debris that straddles the strip cut.
3. **VOX_2000 has the highest post-fix hole fraction of the ladder (1.41%).** Still
   6x better than the 12.44% it replaced, and 2.5x HIGH's own 0.41%, but it is the
   weakest rung and it is the one where the plate/rear-block junction shows a slit.
4. **The two lowest rungs use different settings from the top three.** That is a
   build-pipeline inconsistency: 0.04/0.05 for 10k-2k, 0.12/0.16 for 1k-500,
   forced by the measured QEM floor. Anyone regenerating the ladder by hand must
   pass the per-rung maps; the merged record in
   `pipeline_repair3_final_2026_11_24.json` is the only place that combination is
   written down as one object.
5. **VOX_1000 and VOX_500 are now nearly identical in quality** (0.9217 vs 0.9215
   IoU). At 498 tris the level is not buying much over 998; a shipping pipeline could
   drop one of them. Not changed here, because the brief asks for the full ladder.
6. **Nothing scores above the collapse 10k on SSIM.** VOX_10000 is 0.8980 against
   COL_10000's 0.9040, because the voxel remesh is flat shaded (`use_smooth_shade =
   False`, production setting, deliberately unchanged). Turning smooth shading on
   would likely close that gap but it is a shading change, not a geometry fix, and it
   would alter the appearance of the whole ladder, so it was left alone.

### Should the voxel path be kept?

Yes, with the corrected settings. Before this experiment the honest answer was no:
the voxel path lost to a collapse LOD at half its triangle count, and its images did
not improve with triangles. After the fix, voxel 10k equals the collapse 10k on IoU
(0.9745) and beats it on PSNR (28.51 vs 27.79 dB), and it is the only path that
reaches 2k/1k/500 at all on this asset, since plain collapse floors at 4,935 tris.
The path is worth keeping; the 0.16-voxel settings it used were not.

## 8. Reproduction

```
set BL="C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"

REM matrix (about 9 minutes)
%BL% -b -P pipeline\voxel_plate_matrix_2026_11_24.py -- --cells all
C:\Users\koosh\AppData\Local\Programs\Python\Python311\python.exe pipeline\voxel_plate_metrics_2026_11_24.py

REM fix ladder (three runs, about 8 minutes total)
%BL% -b -P pipeline\repair_ladder3_2026_11_24.py -- --voxel 0.04 --solid 0.05
%BL% -b -P pipeline\repair_ladder3_2026_11_24.py -- --only 1000 --voxel-map 1000:0.12 --solid-map 1000:0.16
%BL% -b -P pipeline\repair_ladder3_2026_11_24.py -- --only 500  --voxel-map 500:0.12  --solid-map 500:0.16
C:\Users\koosh\AppData\Local\Programs\Python\Python311\python.exe pipeline\merge_repair3_2026_11_24.py

REM verify
tools\gltfpack\gltfpack.exe -i out\t72b\lod_vox_10000\lod_10000.glb -o out\t72b\gltfpack\t72b_10k.glb -cc
%BL% -b -P blender_count_all.py -- out\t72b\lod_vox_10000\lod_10000.glb out\t72b\lod_vox_5000\lod_5000.glb out\t72b\lod_vox_2000\lod_2000.glb out\t72b\lod_vox_1000\lod_1000.glb out\t72b\lod_vox_500\lod_500.glb out\t72b\gltfpack\t72b_10k.glb
C:\Users\koosh\AppData\Local\Programs\Python\Python311\python.exe pipeline\metrics_after_fix_2026_11_24.py
C:\Users\koosh\AppData\Local\Programs\Python\Python311\python.exe pipeline\diff_before_after_2026_11_24.py
```

Before-fix state preserved for comparison in
`out\t72b\baseline_2026_11_24_before_fix\` (46 files, 36.2 MB, all SHA-256 verified
against their sources by `pipeline/verify_baseline_2026_11_24.py`).

## 9. Files added by this experiment

| File | Purpose |
|---|---|
| `pipeline/voxel_plate_matrix_2026_11_24.py` | the 4x3 matrix plus fix arms, one Blender session each |
| `pipeline/voxel_plate_metrics_2026_11_24.py` | matrix measurement, reuses the repo's metric functions |
| `pipeline/probe_plate_area_2026_11_24.py` | locates the plate and measures horizontal area by z band |
| `pipeline/repair_ladder3_2026_11_24.py` | the fixed ladder builder |
| `pipeline/merge_repair3_2026_11_24.py` | merges the three per-rung runs into one record |
| `pipeline/metrics_after_fix_2026_11_24.py` | re-runs the published metric script against the new renders |
| `pipeline/diff_before_after_2026_11_24.py` | before/after table |
| `pipeline/verify_baseline_2026_11_24.py` | proves the archive is byte-identical |
| `pipeline/compare_level_2026_11_24.py` | single-level metric readout |
| `out\t72b\matrix\matrix.json`, `matrix_metrics.json` | raw matrix results |
| `out\t72b\pipeline_repair3_final_2026_11_24.json` | what is shipped, per rung |
| `out\t72b\before_after_2026_11_24.json` | before/after numbers |
| `metrics_after_fix_2026_11_24.json` | full metric dump for the new renders |
| `logs\voxel_plate_matrix.txt`, `logs\voxel_plate_matrix_fixarms.txt`, `logs\repair_ladder3*.txt`, `logs\blender_counts_after_fix.txt` | console records |
