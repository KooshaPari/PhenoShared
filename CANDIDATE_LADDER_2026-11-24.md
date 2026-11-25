# T72B candidate ladder, 2026-11-24

## Purpose

This candidate ladder was assembled by copying the measured round-2 winners: meshopt mode SE at 10k, 5k, 2k, and 1k, and voxel at 500. The four meshopt SE candidates are byte-identical to the round-2 rungs they were copied from. `voxel_500.glb` is byte-identical to `out/t72b/lod_vox_500`. Those identities are expected.

## Candidate files

| Level | File | Bytes | SHA-256 | Byte-identical-to-source |
|---:|---|---:|---|---|
| 10k | `out/t72b/candidate/meshopt_se_10000.glb` | 761856 | `3f8aa9b0bb4ed5cc0558416a5539dde3f30fe49429531c6dd0ea2136861e3a72` | yes, expected |
| 5k | `out/t72b/candidate/meshopt_se_5000.glb` | 384852 | `f65a00756b8a5ec363e42902e9d81885d6609fce10291dfd074b72806280f474` | yes, expected |
| 2k | `out/t72b/candidate/meshopt_se_2000.glb` | 152288 | `f89a0acc9f6c2335bc90655b1bdc0f51f8e4c5bbbf99c707a68035ce20dc0f48` | yes, expected |
| 1k | `out/t72b/candidate/meshopt_se_1000.glb` | 75036 | `9cf0db86a1b3568b1aa9defc845dd16a9326a55592facd620556f6ac771bfc52` | yes, expected |
| 500 | `out/t72b/candidate/voxel_500.glb` | 177392 | `79411a290b76c1c734d9bcf5d29e0121178ef97e878617c41a721a76978077ad` | yes, expected |

## Quality numbers and recommendations

The only quality source for this section is `QUALITY_ROUND2_2026-11-24.json`. That file records the winner selection but contains no numeric IoU, PSNR, or SSIM fields. Every metric cell below is therefore `not measured`; no values were copied from any other report or invented. Because those numeric cells are absent, no numeric reason can be drawn from the JSON itself; each recommendation reflects only the winner selection recorded there.

| Level | Meshopt winner IoU / PSNR / SSIM from JSON | Voxel alternative IoU / PSNR / SSIM from JSON | Recommendation | Reason |
|---:|---|---|---|---|
| 10k | not measured / not measured / not measured | not measured / not measured / not measured | Promote candidate | The JSON names meshopt mode SE as the 10k winner. The JSON gives no numeric metric values, so this is a selection-only promotion. |
| 5k | not measured / not measured / not measured | not measured / not measured / not measured | Promote candidate | The JSON names meshopt mode SE as the 5k winner and says `MO_SE_5000 measured better IoU, PSNR and SSIM at 4,941 triangles`. No numeric values are present in the JSON. |
| 2k | not measured / not measured / not measured | not measured / not measured / not measured | Promote candidate | The JSON names meshopt mode SE as the 2k winner. The JSON gives no numeric metric values, so this is a selection-only promotion. |
| 1k | not measured / not measured / not measured | not measured / not measured / not measured | Promote candidate | The JSON names meshopt mode SE as the 1k winner. The JSON gives no numeric metric values, so this is a selection-only promotion. |
| 500 | not measured / not measured / not measured | not measured / not measured / not measured | Promote candidate | The JSON says `voxel wins at 500`. The voxel candidate is selected for this rung; no numeric values are present in the JSON. |

## Scope limits

`BRIEF.md` defines no acceptance threshold, so no pass/fail is invented.

The collapse path at 5k remains broken and visibly torn, so it is excluded. The JSON's note says `COL_5000 visibly tears`; the promoted 5k candidate is the measured meshopt mode SE winner, not the collapse path.
