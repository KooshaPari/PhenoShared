### Table 1 - Khronos glTF-Validator, per shipped file

| Level | File bytes | Errors | Warnings | Infos | Hints |
|---|---:|---:|---:|---:|---:|
| COL_10000 | 5,118,292 | 0 | 0 | 1 | 0 |
| COL_5000 | 4,097,128 | 0 | 0 | 1 | 0 |
| VOX_10000 | 5,147,448 | 0 | 0 | 1 | 0 |
| VOX_5000 | 3,763,976 | 0 | 0 | 1 | 0 |
| VOX_2000 | 2,897,656 | 0 | 0 | 1 | 0 |
| VOX_1000 | 3,188,724 | 0 | 0 | 1 | 0 |
| VOX_500 | 3,359,916 | 0 | 0 | 1 | 0 |
| GLTFPACK_10000 | 3,800,924 | 0 | 0 | 2 | 0 |

Validator: gltf-validator 2.0.0-dev.3.10; Node v26.12.1. Run 2026-11-25T12:10:20.703Z.

Validator messages, verbatim, after the tangent repair:

| Level | Severity | Code | Pointer | Message |
|---|---|---|---|---|
| COL_10000 | info | `UNUSED_OBJECT` | `/meshes/0/primitives/0/attributes/TEXCOORD_0` | This object may be unused. |
| COL_5000 | info | `UNUSED_OBJECT` | `/meshes/0/primitives/0/attributes/TEXCOORD_0` | This object may be unused. |
| VOX_10000 | info | `UNUSED_OBJECT` | `/meshes/0/primitives/0/attributes/TEXCOORD_0` | This object may be unused. |
| VOX_5000 | info | `UNUSED_OBJECT` | `/meshes/0/primitives/0/attributes/TEXCOORD_0` | This object may be unused. |
| VOX_2000 | info | `UNUSED_OBJECT` | `/meshes/0/primitives/0/attributes/TEXCOORD_0` | This object may be unused. |
| VOX_1000 | info | `UNUSED_OBJECT` | `/meshes/0/primitives/0/attributes/TEXCOORD_0` | This object may be unused. |
| VOX_500 | info | `UNUSED_OBJECT` | `/meshes/0/primitives/0/attributes/TEXCOORD_0` | This object may be unused. |
| GLTFPACK_10000 | info | `UNSUPPORTED_EXTENSION` | `/extensionsUsed/1` | Cannot validate an extension as it is not supported by the validator: 'EXT_meshopt_compression'. |
| GLTFPACK_10000 | info | `UNUSED_OBJECT` | `/meshes/0/primitives/0/attributes/TEXCOORD_0` | This object may be unused. |

Validator messages, verbatim, before the tangent repair (measured against the
pre-fix bytes recovered with `git show HEAD:<path>`):

| Level | Severity | Code | Pointer | Message |
|---|---|---|---|---|
| COL_10000 | info | `UNUSED_OBJECT` | `/meshes/0/primitives/0/attributes/TEXCOORD_0` | This object may be unused. |
| COL_10000 | error | `ACCESSOR_VECTOR3_NON_UNIT` | `/meshes/0/primitives/0/attributes/TANGENT` | Vector3 at accessor indices 34988..34990 is not of unit length: 0. |
| COL_5000 | info | `UNUSED_OBJECT` | `/meshes/0/primitives/0/attributes/TEXCOORD_0` | This object may be unused. |
| COL_5000 | error | `ACCESSOR_VECTOR3_NON_UNIT` | `/meshes/0/primitives/0/attributes/TANGENT` | Vector3 at accessor indices 10176..10178 is not of unit length: 0. |

### Table 2 - real loader results

| Level | three.js parses | three tris | GLTFLoader meshes/prims | three bbox diag | glTF-Transform parses | GT tris | GT verts | Blender tris (shipped bytes) | Blender verts | Previous committed Blender tris |
|---|---|---:|---|---:|---|---:|---:|---:|---:|---:|
| COL_10000 | yes | 9935 | 1/1 | 12.6083 | yes | 9935 | 16588 | 9935 | 16588 | same |
| COL_5000 | yes | 4937 | 1/1 | 12.5819 | yes | 4937 | 10049 | 4937 | 10049 | same |
| VOX_10000 | yes | 9999 | 1/1 | 12.6762 | yes | 9999 | 29378 | 9999 | 29378 | 9997 / 29391 (stale) |
| VOX_5000 | yes | 4998 | 1/1 | 12.6436 | yes | 4998 | 14713 | 4998 | 14713 | 4999 / 14720 (stale) |
| VOX_2000 | yes | 1998 | 1/1 | 12.6352 | yes | 1998 | 5906 | 1998 | 5906 | 1998 / 5910 (stale) |
| VOX_1000 | yes | 998 | 1/1 | 12.7580 | yes | 998 | 2910 | 998 | 2910 | 998 / 2906 (stale) |
| VOX_500 | yes | 498 | 1/1 | 12.7181 | yes | 498 | 1404 | 498 | 1404 | 498 / 1416 (stale) |
| GLTFPACK_10000 | yes | 9999 | 1/1 | 12.6761 | yes | 9999 | 29221 | 9999 | 29221 | 9997 / 29191 (stale) |

three.js GLTFLoader extension requirements (timings are measured separately in
09_parse_timing.mjs, because per-file first-parse time is not stable across runs):

| Level | extensionsUsed | extensionsRequired | meshopt decoder needed |
|---|---|---|---|
| COL_10000 | none | none | no |
| COL_5000 | none | none | no |
| VOX_10000 | none | none | no |
| VOX_5000 | none | none | no |
| VOX_2000 | none | none | no |
| VOX_1000 | none | none | no |
| VOX_500 | none | none | no |
| GLTFPACK_10000 | KHR_mesh_quantization, EXT_meshopt_compression, KHR_texture_transform | KHR_mesh_quantization, EXT_meshopt_compression | yes |

Materials and textures as the loaders resolved them:

| Level | material | metalness | roughness | baseColorTexture | normalTexture (UV set) | texture resolved | image bytes | external URIs |
|---|---|---:|---:|---|---|---|---:|---|
| COL_10000 | `mat_T72B_10000` | 0 | 0.55 | none | T72B_10000_normal (texCoord 1) | yes 2048x2048 | 4,127,925 | 0 |
| COL_5000 | `mat_T72B_COL_5000` | 0 | 0.55 | none | T72B_COL_5000_normal (texCoord 1) | yes 2048x2048 | 3,502,923 | 0 |
| VOX_10000 | `mat_T72B_VOX_10000` | 0 | 0.55 | none | T72B_VOX_10000_normal (texCoord 1) | yes 2048x2048 | 3,440,433 | 0 |
| VOX_5000 | `mat_T72B_VOX_5000` | 0 | 0.55 | none | T72B_VOX_5000_normal (texCoord 1) | yes 2048x2048 | 2,908,222 | 0 |
| VOX_2000 | `mat_T72B_VOX_2000` | 0 | 0.55 | none | T72B_VOX_2000_normal (texCoord 1) | yes 2048x2048 | 2,553,104 | 0 |
| VOX_1000 | `mat_T72B_VOX_1000` | 0 | 0.55 | none | T72B_VOX_1000_normal (texCoord 1) | yes 2048x2048 | 3,017,949 | 0 |
| VOX_500 | `mat_T72B_VOX_500` | 0 | 0.55 | none | T72B_VOX_500_normal (texCoord 1) | yes 2048x2048 | 3,276,481 | 0 |
| GLTFPACK_10000 | `mat_T72B_VOX_10000` | 0 | 0.55 | none | T72B_VOX_10000_normal (texCoord 1) | yes 2048x2048 | 3,440,433 | 0 |

### Table 3 - edge cases (geometry as three.js reports it after dequantisation)

| Level | NaN/Inf pos | NaN/Inf nrm | NaN/Inf tan | zero-length normals | zero-length tangents | max \|normal\|-1 | max \|tangent xyz\|-1 | tris with repeated index | exactly-zero-area tris | UV tris with \|det\| < 1e-9 | TEXCOORD_0 == TEXCOORD_1 |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| COL_10000 | 0/0 | 0/0 | 0/0 | 0 | 0 | 1.49e-7 | 8.16e-5 | 0 | 0 | 13 | true |
| COL_5000 | 0/0 | 0/0 | 0/0 | 0 | 0 | 1.35e-7 | 7.78e-5 | 0 | 0 | 6 | true |
| VOX_10000 | 0/0 | 0/0 | 0/0 | 0 | 0 | 1.30e-7 | 7.95e-5 | 0 | 0 | 2 | true |
| VOX_5000 | 0/0 | 0/0 | 0/0 | 0 | 0 | 1.24e-7 | 7.91e-5 | 0 | 0 | 0 | true |
| VOX_2000 | 0/0 | 0/0 | 0/0 | 0 | 0 | 1.33e-7 | 7.59e-5 | 0 | 0 | 0 | true |
| VOX_1000 | 0/0 | 0/0 | 0/0 | 0 | 0 | 1.40e-7 | 7.37e-5 | 0 | 0 | 0 | true |
| VOX_500 | 0/0 | 0/0 | 0/0 | 0 | 0 | 1.17e-7 | 6.46e-5 | 0 | 0 | 0 | true |
| GLTFPACK_10000 | 0/0 | 0/0 | 0/0 | 0 | 0 | 6.00e-3 | 6.00e-3 | 0 | 0 | 181 | true |

Bounding box against HIGH (`assets/sketchfab/t72b_tank_only.glb`, 10.8038 x 3.4787 x 5.4813, diagonal 12.6043):

| Level | bbox size (x, y, z) | diagonal | diagonal delta vs HIGH | per-axis size delta % | min-corner delta (x, y, z) |
|---|---|---:|---:|---|---|
| COL_10000 | 10.8111, 3.4706, 5.4813 | 12.6083 | +0.032% | +0.067, -0.232, 0 | -0.0072, 0, 0 |
| COL_5000 | 10.8257, 3.3157, 5.4877 | 12.5819 | -0.178% | +0.202, -4.685, +0.116 | -0.0072, +0.1549, -0.0063 |
| VOX_10000 | 10.8586, 3.4926, 5.5299 | 12.6762 | +0.57% | +0.507, +0.398, +0.885 | -0.032, +0.0015, -0.0231 |
| VOX_5000 | 10.8316, 3.4659, 5.5251 | 12.6436 | +0.312% | +0.256, -0.368, +0.798 | -0.0074, +0.0033, -0.0183 |
| VOX_2000 | 10.8279, 3.4720, 5.5091 | 12.6352 | +0.245% | +0.223, -0.192, +0.506 | -0.0107, +0.0006, -0.0106 |
| VOX_1000 | 10.9340, 3.4782, 5.5782 | 12.7580 | +1.219% | +1.205, -0.015, +1.767 | -0.0564, +0.0494, -0.0241 |
| VOX_500 | 10.9048, 3.4354, 5.5708 | 12.7181 | +0.903% | +0.935, -1.245, +1.632 | -0.0272, +0.0494, -0.0241 |
| GLTFPACK_10000 | 10.8586, 3.4923, 5.5297 | 12.6761 | +0.569% | +0.507, +0.39, +0.883 | -0.032, +0.0015, -0.0231 |

Packaging:

| Level | file bytes | JSON chunk | BIN chunk | JSON share | chunk count | buffers | images | textures | materials | accessors | glTF version | generator (verbatim) | self-contained |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|---|
| COL_10000 | 5,118,292 | 1,796 | 5,116,468 | 0.04% | 2 | 1 | 1 | 1 | 1 | 6 | 2.0 | `Khronos glTF Blender I/O v5.3.43` | yes |
| COL_5000 | 4,097,128 | 1,808 | 4,095,292 | 0.04% | 2 | 1 | 1 | 1 | 1 | 6 | 2.0 | `Khronos glTF Blender I/O v5.3.43` | yes |
| VOX_10000 | 5,147,448 | 1,820 | 5,145,600 | 0.04% | 2 | 1 | 1 | 1 | 1 | 6 | 2.0 | `Khronos glTF Blender I/O v5.3.43` | yes |
| VOX_5000 | 3,763,976 | 1,808 | 3,762,140 | 0.05% | 2 | 1 | 1 | 1 | 1 | 6 | 2.0 | `Khronos glTF Blender I/O v5.3.43` | yes |
| VOX_2000 | 2,897,656 | 1,800 | 2,895,828 | 0.06% | 2 | 1 | 1 | 1 | 1 | 6 | 2.0 | `Khronos glTF Blender I/O v5.3.43` | yes |
| VOX_1000 | 3,188,724 | 1,796 | 3,186,900 | 0.06% | 2 | 1 | 1 | 1 | 1 | 6 | 2.0 | `Khronos glTF Blender I/O v5.3.43` | yes |
| VOX_500 | 3,359,916 | 1,792 | 3,358,096 | 0.05% | 2 | 1 | 1 | 1 | 1 | 6 | 2.0 | `Khronos glTF Blender I/O v5.3.43` | yes |
| GLTFPACK_10000 | 3,800,924 | 3,004 | 3,797,892 | 0.08% | 2 | 2 | 1 | 1 | 1 | 6 | 2.0 | `gltfpack 1.3` | yes |

Vertex attribute layout (from glTF-Transform, per primitive):

| Level | attributes | index type | primitive mode |
|---|---|---|---|
| COL_10000 | POSITION VEC3/5126; NORMAL VEC3/5126; TEXCOORD_0 VEC2/5126; TEXCOORD_1 VEC2/5126; TANGENT VEC4/5126 | indexed, 9935 tris | 4 (TRIANGLES) |
| COL_5000 | POSITION VEC3/5126; NORMAL VEC3/5126; TEXCOORD_0 VEC2/5126; TEXCOORD_1 VEC2/5126; TANGENT VEC4/5126 | indexed, 4937 tris | 4 (TRIANGLES) |
| VOX_10000 | POSITION VEC3/5126; NORMAL VEC3/5126; TEXCOORD_0 VEC2/5126; TEXCOORD_1 VEC2/5126; TANGENT VEC4/5126 | indexed, 9999 tris | 4 (TRIANGLES) |
| VOX_5000 | POSITION VEC3/5126; NORMAL VEC3/5126; TEXCOORD_0 VEC2/5126; TEXCOORD_1 VEC2/5126; TANGENT VEC4/5126 | indexed, 4998 tris | 4 (TRIANGLES) |
| VOX_2000 | POSITION VEC3/5126; NORMAL VEC3/5126; TEXCOORD_0 VEC2/5126; TEXCOORD_1 VEC2/5126; TANGENT VEC4/5126 | indexed, 1998 tris | 4 (TRIANGLES) |
| VOX_1000 | POSITION VEC3/5126; NORMAL VEC3/5126; TEXCOORD_0 VEC2/5126; TEXCOORD_1 VEC2/5126; TANGENT VEC4/5126 | indexed, 998 tris | 4 (TRIANGLES) |
| VOX_500 | POSITION VEC3/5126; NORMAL VEC3/5126; TEXCOORD_0 VEC2/5126; TEXCOORD_1 VEC2/5126; TANGENT VEC4/5126 | indexed, 498 tris | 4 (TRIANGLES) |
| GLTFPACK_10000 | POSITION VEC3/5123; NORMAL VEC3/5120 normalized; TEXCOORD_0 VEC2/5123 normalized; TEXCOORD_1 VEC2/5123 normalized; TANGENT VEC4/5120 normalized | indexed, 9999 tris | 4 (TRIANGLES) |

Tangent repair record:

| Level | sha256 before | sha256 after | vertices repaired | changed bytes | other accessors identical | JSON chunk identical | size identical |
|---|---|---|---|---:|---|---|---|
| COL_10000 | `8d3a5e0dacb5ed6a42b73046c28af22a5e4208742ef5c9f09a1d0fdcc4df075d` | `d52dc158def3b1df2bac919546741257ddadeae14b3cafcc0b24b5f4a672be58` | 8747 | 12 | true | true | true |
| COL_5000 | `a557d8eb8ce4666745128b3391781d0b9bf7eecf6901990dbde9bd330704fe40` | `a2d6d9a449eb3195c184f96012f812c8d5f0489c459d19b847168204f087aa43` | 2544 | 12 | true | true | true |
