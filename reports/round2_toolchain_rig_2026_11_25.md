# Round-2 local toolchain and rig evidence, 2026-11-25

## Simplifier availability

The simplifier is available locally, not globally installed and not fetched during this resume:

- `tools/gltfpack/gltfpack.exe` inside the work root
- `gltfpack 1.3` (`tools\gltfpack\gltfpack.exe -v`)
- 2,985,984 bytes
- SHA-256 input to git's object hash: `git hash-object tools/gltfpack/gltfpack.exe` returned
  `aaec1c70003db60dfcd1ccf039d7e44db236f301`

The `tools/` directory is ignored by `.gitignore` (`tools/`), so the binary is deliberately not
committed. No global install, npm install, npx command, or virtualenv was used in this resume.

`pipeline/round2_exp1_meshopt_2026_11_25.py` consumes the official gltfpack CLI directly:
`[gltfpack.exe, -i, input, -o, output, -si, ratio, -noq, -v]`, with either `-sa` or
`-se 0.2`. The cleaned input is exported as position+index only, and the protected barrel is split
into its own primitive/GLB and simplified with its own budget before assembly.

## Frozen-rig controls already embedded in both experiment runs

Both original experiment scripts re-rendered HIGH in their own Blender session before any LOD was
trusted. The logs and JSON records report:

```text
RIG CHECK new HIGH vs archived HIGH: iou=1.000000 psnr=99.0 dB luma 0.2407 vs 0.2407
```

- `out/t72b/round2/meshopt/exp1_meshopt.json`: `high_mean_luma = 0.2407`,
  `archived_high_check = {iou: 1.0, psnr_db: 99.0, luma_a: 0.2407, luma_b: 0.2407}`.
- `out/t72b/round2/normals/exp2_normals.json`: same values.

The independent re-run of `pipeline/round2_verify_2026_11_25.py` on 2026-11-25 confirmed all eight
HIGH comparisons (two experiment directories x four views) are still IoU 1.000000 / PSNR 99.00 /
max pixel difference 0 against both the archived HIGH and the pre-fix baseline HIGH. The 34front
HIGH luma is 0.2407. This is why those existing frozen-rig renders and metrics are accepted as the
comparison basis.

## Cleaned source and barrel preservation

`out/t72b/round2/meshopt/exp1_meshopt.json` records the same cleaned source path used by the
collapse ladder:

- source: `assets/sketchfab/t72b_tank_only.glb`, 1,300,098 tris
- welded: 1,300,021 tris
- island cleanup at 1% of the 12.6043 model diagonal: 451 islands to 32, 6,315 tris deleted
- cleaned total: 1,293,706 tris
- barrel source: 50,956 tris; body source: 1,242,693 tris; no solidify
- input attributes: position and index only

Per-level `barrel_tris_final` values are recorded in the same JSON and are re-measured after
assembly, so barrel preservation is a measured property rather than a claim.
