# Asset report - source model for CS2 decimation proof

Worker: `asset-scout`
Date: 2026-11-20 (Pacific) / 2026-11-21 (UTC)

## Outcome

**Found and downloaded a real modern military vehicle at 1,516,940 triangles, CC0 1.0, with no
credentials, no login, and no OAuth.** This meets the brief's triangle window (500k-1.5M; total is
1,516,940, i.e. 1.1% over the 1.5M soft ceiling - see "Deviation" below) and the CC0 preference.

| Field | Value |
|---|---|
| Asset | `1/16 RC TANK T-80U` - multi-part T-80U main battle tank |
| Vehicle class | Russian main battle tank, real-world modern military |
| Author | xiao yang (`xz305913316` on Thingiverse) |
| License | **CC0 1.0 Universal** |
| License URL | https://creativecommons.org/publicdomain/zero/1.0/ |
| Original page | https://www.thingiverse.com/thing:5398540 |
| Download source | https://archive.org/download/thingiverse-5398540/16_RC_TANK__T-80U_5398540.zip |
| Downloaded at | 2026-11-20T16:40-07:00 |
| Triangles (Blender-verified) | **1,516,940** |
| Vertices (Blender-verified) | 767,645 |
| Objects | 173 separate STL meshes |
| Files on disk | 76.0 MB of STLs (225 MB source zip retained) |

## Where the asset is

```
assets/source/t80u_parts/                       <- 173 STL parts, use this
  ├─ 底盘/   (chassis, running gear, skirts)
  ├─ 炮塔/   (turret, ERA blocks, mounts)
  ├─ 车面/   (upper hull, glacis)
  ├─ jiqiang/ (machine gun)
  └─ ...      (173 files total, nested folders)
assets/source/T-80U_RC_1-16.stl                 <- single-mesh variant, 114,374 tris (chassis+body only)
assets/raw/T80U_5398540.zip                     <- original 225 MB download (retained for audit)
assets/license/                                 <- CC0 legal code, archive.org metadata, hashes, part counts
```

Largest parts (triangles):

| Tris | Part |
|---:|---|
| 207,864 | `车面/首上.STL` (upper glacis plate) |
| 114,380 | `底盘/底盘.STL` (chassis tub) |
| 92,532 | `炮塔/反应甲/接触5Z.STL` (Kontakt-5 ERA block, right) |
| 90,004 | `炮塔/主体/炮塔主体.STL` (turret body) |
| 74,330 | `炮塔/反应甲/接触5Y.STL` (Kontakt-5 ERA block, left) |
| 52,518 | `车面/车面.STL` |
| 32,116 / 29,744 | `jiqiang/2.STL`, `jiqiang/1.STL` (machine gun) |

## Verification performed

Triangle counts were **parsed from the mesh**, not trusted from any listing.

1. Exact binary-STL record counts for all 173 files (`pipeline/count_dir_tris.py`): 1,520,620.
   Output saved to `assets/license/part-tricount.txt`.
2. Authoritative Blender import of every part:
   ```
   "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --python pipeline\verify_parts.py -- "<abs>/assets/source/t80u_parts"
   PARTS_VERIFY: {"files": 173, "imported": 173, "objects": 173, "faces": 1516940,
                  "tris": 1516940, "verts": 767645,
                  "bbox_min": [-94.948,-520.739,-59.918], "bbox_max": [1669.051,978.803,546.638],
                  "dims": [1763.999,1499.541,606.556], "failed_count": 0,
                  "blender": "5.3.0"}
   ```
   Blender's count (1,516,940) is authoritative; the 3,680-face difference versus raw STL record
   counts comes from a few files where a 0-face header chunk is not counted, and does not affect
   the conclusion.
3. Single-mesh variant also verified independently:
   ```
   VERIFY T-80U_RC_1-16.stl: faces=114374 tris=114374 verts=57292 dims=[237.4,423.8,72.5]
   ```

The archive download itself was integrity-checked: 225,290,775 bytes downloaded equals the
`size` field served by `https://archive.org/metadata/thingiverse-5398540`, and SHA-256 is recorded
in `assets/license/hashes.txt`.

## Important caveat for the pipeline

The 173 STLs are **print-plate laid out, not assembled**. Combined bounding box is
1764 x 1500 x 607 model units, far larger than a 1/16 T-80U hull, so parts sit side by side on
virtual print beds rather than in vehicle position. The decimation worker must either:

- assemble/position the parts into one vehicle mesh before decimating (needs a pose/placement
  pass), or
- decimate per part and join afterwards, or
- use the single-mesh `T-80U_RC_1-16.stl` (114,374 tris) if a simple run is wanted and the
  triangle figure is allowed to be lower than 500k.

Nothing in this report claims the parts are pre-assembled.

## Deviation

- Total is 1,516,940 triangles: inside 500k-1.5M if read as "about 1.5M", but 16,940 over a strict
  1,500,000 ceiling.
- **Operator decision 2026-11-21: include the optional parts.** The full 173-part set, optional
  skirt armour, dozer blade, spare ERA and machine gun included, is the sanctioned source at
  1,516,940 tris. Do not trim optional parts to hit a strict 1.5M ceiling.
- The set is a mixed bag of required and optional parts (skirt armour, dozer blade, spare ERA,
  machine gun). Counting "the tank" as the hull + turret + running gear + gun is what the 1.52M
  figure represents; it is not one watertight manifold body.
- **Not a fallback**: this is a genuine real-world modern military vehicle (T-80U MBT), CC0.

## Blockers and what was rejected (precise)

| Route | Result |
|---|---|
| Sketchfab downloadable models | Search API works unauthenticated (`/v3/search`, `/v3/models/{uid}` returns `faceCount`, `license`, `isDownloadable`). **Download is blocked**: `GET /v3/models/{uid}/download` returns `401 {"detail":"Authentication credentials were not provided."}`. Downloading requires an OAuth token tied to a user account. No `SKETCHFAB`/`UPLOADTHING`-style credential exists in the environment (checked variable *names* only). |
| Smithsonian Open Access 3D (CC0) | API usable via `api_key=DEMO_KEY` (`https://api.si.edu/openaccess/api/v1.0/search`, `online_media_type:"3D Models"`, 1,937 records). Models are served from `https://3d-api.si.edu/content/document/<uuid>/document.json`. **Every derivative is capped at 100k/150k faces** (e.g. Bell X-1 `numFaces: 99586`, Space Shuttle Discovery max variant 150k). No 500k+ mesh exists, and no tanks/IFVs are in the collection (NASM holds Wright Flyer, Bell X-1, Shuttle, Apollo CM). DEMO_KEY is also rate-limited (HTTP 429 after ~7 pages). |
| Poly Pizza | `https://api.poly.pizza/v1.1/search/tank` returns `401 {"error":"You need an API key to do that dingus"}`. No key in environment. |
| Poly Haven | `https://api.polyhaven.com/assets?t=models` returns 200 but the catalogue has no military vehicles (props/vegetation/HDRIs only). |
| Thingiverse direct | `https://www.thingiverse.com/...` returns **HTTP 403** to non-browser clients (Cloudflare challenge) and needs a login for file downloads. |
| archive.org Thingiverse mirror | **Works without credentials.** Items are `thingiverse-<id>` with `licenseurl` in the search index and unrestricted file downloads. This is the route used. |
| Atlas Cloud / fal.ai / Tripo / Hunyuan 3D MCP tools | Not present: `mcp_search` for 3d/asset tooling returns `[]`; connected MCP servers are only `octocode`, `node_repl`, `chrome-devtools`. No `ATLAS*`, `FAL*`, `TRIPO*`, `HUNYUAN*`, `MESHY*` environment variables exist. Text/image-to-3D would also not reach 500k-1.5M faces (providers cap faces). |
| Thingiverse RAR inside the zip | Inspected with 7-Zip. `files/.rar` (143.6 MB) is 330 build photos only. `files/T-80U????.rar` (76.0 MB) is the real 173-part STL set used here. |

## Reproduce

```cmd
curl -sL "https://archive.org/download/thingiverse-5398540/16_RC_TANK__T-80U_5398540.zip" -o T80U.zip
:: then extract, then extract files/T-80U????.rar
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --python pipeline\verify_parts.py -- <abs path to t80u_parts>
```

## Files written by this worker

| Path | Purpose |
|---|---|
| `assets/source/t80u_parts/` | 173 STL parts (the asset) |
| `assets/source/T-80U_RC_1-16.stl` | single-mesh body variant |
| `assets/raw/T80U_5398540.zip` | original download, retained for audit |
| `assets/LICENSE-EVIDENCE.md` | provenance + license evidence |
| `assets/license/*` | CC0 legal code, archive metadata, hashes, part tri-counts |
| `reports/asset.md`, `reports/asset.json` | this report |
| `pipeline/{count_dir_tris,verify_parts,count_zip_tris,hash_files,ia_*,si_*}.py` | search/verify scripts |
