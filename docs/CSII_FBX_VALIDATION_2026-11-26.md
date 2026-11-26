# CS2 FBX roundtrip verification, 2026-11-26

Each FBX was imported into a clean Blender 5.3.0 scene and compared with its source GLB imported into another clean scene. Triangle counts are evaluated mesh triangles. Bounds are world-space axis-aligned bounding-box dimensions in Blender units (X, Y, Z). No axis swap was applied in the comparison: the FBX exporter used `axis_up=Y`, `axis_forward=Z`, and the reimport used default FBX orientation, so dimensions are reported in the same Blender world frame.

| FBX | Source GLB | FBX bytes | Source triangles | FBX triangles | Delta | Source bounds XYZ | FBX bounds XYZ | Max bound delta | Materials match | Normal maps source/FBX | Flag |
|---|---|---:|---:|---:|---:|---|---|---:|---|---:|---|
| T72B.fbx | out/t72b/candidate/meshopt_se_10000.glb | 343196 | 9775 | 9775 | 0 | 10.803411, 5.481323, 3.476807 | 10.803412, 5.481324, 3.476809 | 2e-06 | yes | 0/0 | none |
| T72B_LOD1.fbx | out/t72b/candidate/meshopt_se_5000.glb | 181420 | 4941 | 4941 | 0 | 10.791574, 5.481321, 3.414398 | 10.791575, 5.481321, 3.4144 | 2e-06 | yes | 0/0 | none |
| T72B_LOD2.fbx | out/t72b/candidate/meshopt_se_2000.glb | 81260 | 1958 | 1958 | 0 | 10.791574, 5.481321, 3.374878 | 10.791575, 5.481321, 3.37488 | 2e-06 | yes | 0/0 | none |
| T72B_LOD3.fbx | out/t72b/candidate/meshopt_se_1000.glb | 47820 | 967 | 967 | 0 | 10.791574, 5.481321, 3.394699 | 10.791575, 5.481321, 3.394701 | 2e-06 | yes | 0/0 | none |
| T72B_LOD4.fbx | out/t72b/candidate/voxel_500.glb | 108844 | 498 | 498 | 0 | 10.904825, 5.570783, 3.435394 | 10.904826, 5.570783, 3.435396 | 2e-06 | yes | 1/1 | none |
| T72B_SHIPPED_10K.fbx | out/t72b/gltfpack/t72b_10k.glb | 2029468 | 9999 | 9999 | 0 | 10.858589, 5.529708, 3.492273 | 10.858589, 5.529708, 3.492274 | 1e-06 | yes | 1/1 | none |
| T72B_SHIPPED_COL_5000.fbx | out/t72b/lod_col_5000/lod_5000.glb | 1103532 | 4937 | 4937 | 0 | 10.825722, 5.487664, 3.315714 | 10.825723, 5.487664, 3.315716 | 2e-06 | yes | 1/1 | none |

## Material and normal-map detail

The four candidate clay LODs have no image textures in the source GLB or reimported FBX. Their `MAT_CLAY` material name and shader node survive.

The three textured levels carry normal-map images. The first FBX export used `AUTO` path mode and left a dangling `textures/packed/...` reference. The final export extracts each packed GLB image to `out/t72b/csii_fbx/textures/<image>.png` and writes a relative FBX texture path. After re-import, all three normal-map references resolve to existing PNG files.

This proves the normal-map link survives Blender FBX export and re-import when the texture is first extracted to a real PNG file. It does not prove that the Cities: Skylines II editor will bind that PNG to the expected shader channel; that requires the GUI.

## Loss assessment

- Geometry: no loss. Triangle delta is exactly 0 for all 7 levels.
- Bounds: no meaningful change. Maximum per-axis difference is 2e-6 Blender units, consistent with FBX float serialization.
- Materials: names survive. Normal-map image references survive for the three textured levels after extraction.
- Normal maps: supported, but only with a real PNG companion file. The initial embedded-only GLB texture was not resolved by FBX path mode `AUTO`; the delivered files use `RELATIVE` paths plus extracted PNGs.
- No level is flagged for geometry or material loss.

Machine-readable detail: `../out/csii_fbx_roundtrip.json`.
