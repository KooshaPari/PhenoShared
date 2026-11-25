# Texture ladder failure diagnosis, 2026-11-25

## Verdict

The reported texture ladder produced **no new downsampling at all**. All eight GLBs in
`out/t72b/texladder/glbs/` are byte-identical to the shipped GLBs. The earlier report's
"saved bytes" numbers were computed against historical pre-ladder byte counts, not against
the bytes in the files it actually copied.

## Exact code path and bug

`pipeline/texladder/build_separate_ladder.py` is the script that created the separate ladder set.

- Lines 3-7 state the false premise: "The shipped GLBs already contain the normal maps at
  the requested ladder sizes" and the script will "copy those exact bytes".
- Line 18 sets `OUTDIR = .../texladder/glbs`.
- Line 20 appends `GLTFPACK_10000` to the seven `LADDER` entries.
- Lines 40-43 read each **shipped** source file into `data`.
- Lines 46-57 only inspect the one embedded image and assert that its dimensions already
  equal `target`.
- **Lines 71-74 are the bug**:

  ```python
  dest_rel = "out/t72b/texladder/glbs/%s.glb" % name
  dest = os.path.join(ROOT, dest_rel)
  with open(dest, "wb") as f:
      f.write(data)
  ```

  `data` is the unmodified bytes read at line 43. There is no call to `downsample_unit_vectors`,
  no PNG decode/encode, and no byte substitution. This is a plain copy, not a transform.
  The `byte_exact_copy: True` field at line 102 confirms the intended behaviour.

- Lines 78-84 fetch `pre_bytes` from `downsample_normal.json`, a report about an earlier
  in-place run on the then-2048 sources. Line 92 then reports `pre_bytes - len(check)` as
  "saved bytes". Because `check` is already the downsampled shipped file, the subtraction
  compares two different generations of the asset and claims a saving the copy step never
  made. This is the false arithmetic in `TEXTURE_LADDER_2026-11-24.md`.

`pipeline/texladder/downsample_normal.py` does contain a real transformer: lines 147-170
average unit vectors, and lines 203-205 decode, call it, and re-encode. But the separate
ladder builder never calls it. It only imports `LADDER` and `read_glb` at line 15. The
real downsampler ran earlier with `--apply` and modified the shipped GLBs in place; its
output is the source the builder copied. That is why the separate output directory exists
but contains nothing new.

## Independent verification at HEAD 83ba670

SHA-256 of each separate ladder GLB equals SHA-256 of its shipped source:

| Level | Ladder SHA-256 | Source SHA-256 | Equal |
|---|---|---|---|
| COL_10000 | fabc652a7ad85b1e692bfd76109879a3a3ce7c714453593ecadef65242b8a24a | same | yes |
| COL_5000 | 82cfc9addc64173fff122d15a31ca3779efd7dfd140e8dc160ef95b1ace726aa | same | yes |
| VOX_10000 | 2c8be49d61bbacd6f9828755874eea4d060216bfb6c8f6e6dd104bb332bf5cf6 | same | yes |
| VOX_5000 | 3c10042d0dcb5f887b0c996115581116ce54766738f63e530fb60a2fb2b6d98f | same | yes |
| VOX_2000 | a97a38536e3180b65749767dbba2e519eaa6b26ab87f3854291e701ec299fa13 | same | yes |
| VOX_1000 | faba1265c53bb8cb4f868df108381ab1839f7e9393e2f2eec97a96b2c2d18110 | same | yes |
| VOX_500 | 79411a290b76c1c734d9bcf5d29e0121178ef97e878617c41a721a76978077ad | same | yes |
| GLTFPACK_10000 | 9c0ccb1f68bf71fe1f6d7abe57dd3116dbca25d8887b54f165201fd014c48922 | same | yes |

Embedded PNG dimensions parsed from the PNG header in all eight separate GLBs:

- 1024x1024: COL_10000, COL_5000, VOX_10000, VOX_5000, GLTFPACK_10000
- 512x512: VOX_2000, VOX_1000
- 256x256: VOX_500

These are already the target sizes in the shipped files, so the copy step cannot shrink them.

Historical 2048 sources still exist for six VOX/packed levels in
`out/t72b/baseline_2026_11_24_before_fix/` (VOX_10000, VOX_5000, VOX_2000, VOX_1000,
VOX_500, GLTFPACK_10000). The two COL levels do not have 2048 GLBs there, but their
original 2048 PNG bytes are preserved as sidecars in `out/t72b/texladder/maps2048/` and
their historical GLB byte counts are recorded in `out/t72b/texladder/downsample_normal.json`.

## Direct answer to "was it a no-op, wrong path, copy, or never invoked?"

- The transformer existed but was **not invoked** by the separate-ladder builder.
- The builder performed a **plain byte copy** to the requested new path (lines 71-74).
- The path was correct; the operation on that path was wrong.
- The reported savings came from subtracting the copied file's size from a stale pre-ladder
  report value (lines 78-84 and 92), not from any measured change in the new directory.

## Correction plan

A fresh script must read the 2048 embedded PNG from a preserved baseline GLB, apply the
existing `downsample_unit_vectors`, replace that PNG inside a copy of the shipped GLB's
geometry/JSON, and write to `out/t72b/texladder2/glbs/`. Success requires the new GLB
hash to differ from the shipped hash and the parsed PNG dimensions and embedded byte
count to shrink for every file.
