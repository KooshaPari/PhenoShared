# Licence capture - `military_landvehicle_kit.glb` (Sketchfab "Military Landvehicle Kit 1.2 (CC0)")

Captured: 2026-11-24 09:58:25-09:59:09 Pacific (17:58:25-17:59:09 UTC), this session.
Local parse: `pipeline/probe_glb_license_2026_11_24.py` (stdlib only, no third-party libraries).
Web capture: `curl 8.22.0 (Windows)` over plain HTTPS, no account, no token, no browser automation.

The asset was disputed because two licence strings inside one file disagreed. The embedded data
settles it, and two independent server-side records confirm it.

## 1. The local file

| Field | Value |
|---|---|
| Path | `assets\sketchfab\military_landvehicle_kit.glb` |
| Bytes | 139,575,468 |
| SHA-256 | `4d1deec6c365c49cefa309cefbe159449b2acb14e53f6814337bd2d3d881cb` |
| Container | glTF binary, version 2, declared length equal to file length |
| Chunks | `JSON` 324,932 B, `BIN` 139,250,508 B |
| `asset.generator` | `Sketchfab-15.31.0` |
| `asset.version` | `2.0` |
| Top-level document keys | `accessors, asset, bufferViews, buffers, materials, meshes, nodes, scene, scenes` |

There is no second provenance block elsewhere in the document: `document.extras` is absent, and
no node or mesh name contains a licence, credit or "cc0" token. The whole licence record is the
four-key `asset.extras` object below.

## 2. The embedded licence block, verbatim

`asset`, exactly as parsed from the JSON chunk (pretty-printed only; no value altered):

```json
{
  "extras": {
    "author": "britdawgmasterfunk (https://sketchfab.com/britdawgmasterfunk)",
    "license": "CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)",
    "source": "https://sketchfab.com/3d-models/military-landvehicle-kit-12-cc0-91f495435f624d8b97a768f692aa6ce9",
    "title": "Military Landvehicle Kit 1.2 (CC0)"
  },
  "generator": "Sketchfab-15.31.0",
  "version": "2.0"
}
```

Licence-related keys, one per line, verbatim:

```
author    : britdawgmasterfunk (https://sketchfab.com/britdawgmasterfunk)
license   : CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
source    : https://sketchfab.com/3d-models/military-landvehicle-kit-12-cc0-91f495435f624d8b97a768f692aa6ce9
title     : Military Landvehicle Kit 1.2 (CC0)
```

The saved extract is `military_landvehicle_kit.asset-block.json` (618 bytes).

Note what the disagreement actually is: `license` is a **licence name plus an explicit licence
URL**, written by Sketchfab's own exporter from the platform's licence selection. `title` is the
author's **free-text model name** and merely contains "(CC0)". A title is not a licence field, and
this one is contradicted by the field that is.

## 3. Server-side confirmation, two records

| URL | HTTP | Date header | Bytes | Saved as |
|---|---|---|---:|---|
| `https://api.sketchfab.com/v3/models/91f495435f624d8b97a768f692aa6ce9` | **200** | `Tue, 24 Nov 2026 17:59:07 GMT` | 7,437 | `sketchfab-91f495435f624d8b97a768f692aa6ce9.api.json` |
| `https://sketchfab.com/3d-models/military-landvehicle-kit-12-cc0-91f495435f624d8b97a768f692aa6ce9` | **200** | `Tue, 24 Nov 2026 17:59:09 GMT` | 106,663 | `sketchfab-military-landvehicle-kit.page.html` |

**Model UID: `91f495435f624d8b97a768f692aa6ce9`** (the trailing token of the `source` URL and of
the `viewerUrl` returned by the API; the API `uri` is
`https://api.sketchfab.com/v3/models/91f495435f624d8b97a768f692aa6ce9`).

From the model API, the licence object verbatim:

```json
{"uri": "https://api.sketchfab.com/v3/licenses/322a749bcfa841b29dff1e8a1bb74b0b", "label": "CC Attribution", "fullName": "Creative Commons Attribution", "requirements": "Author must be credited. Commercial use is allowed.", "url": "http://creativecommons.org/licenses/by/4.0/", "slug": "by"}
```

Other fields from the same response: `"name": "Military Landvehicle Kit 1.2 (CC0)"`,
`"isDownloadable": true`, `"isProtected": false`, `"publishedAt": "2021-05-20T21:21:40.593984"`,
`"faceCount": 3508519`, `"vertexCount": 1771495`, `"downloadCount": 5035`.

From the model **page**, the server-rendered licence row, verbatim markup:

```html
<section class="model-meta-row"><span class="model-meta-info --license">License:<!-- --> <div class="qHS59Flp sTKiMq9g"><p class="ozvYwAoU help">CC Attribution<span class="tooltip tooltip-up">Creative Commons Attribution</span></p><div class="BtQQJQTv"><a href="http://creativecommons.org/licenses/by/4.0/" rel="license nofollow noopener noreferrer" itemProp="license" target="_blank"><i class="qaSQ__M0 help fa-regular fa-question-circle"></i>Learn more</a></div></div></span></section>
```

So the page's licence control reads `CC Attribution`, its `itemProp="license"` link points at
`http://creativecommons.org/licenses/by/4.0/`, and the model name on the same page still reads
`Military Landvehicle Kit 1.2 (CC0)`. Three records - embedded extras, model API, page - agree
on the licence and disagree with the title.

## 4. Why the contradiction exists, in the author's own words

The model description, served verbatim by the API and rendered on the page:

```
CC0

As sketchfab does not allow you to untick the Attribution box when uploading this model is sorted as CC-BY.

Free to use in any capacity.
```

The author states an intent to release as CC0 and says Sketchfab's upload form would not let the
attribution requirement be removed, so the item was classified CC-BY. That explains the title. It
does not change the licence the platform recorded, and it does not make the item CC0: the
governing field is the selected licence, CC BY 4.0.

## 5. Conclusion

| Field | Value |
|---|---|
| Governing licence | **CC BY 4.0** (Creative Commons Attribution 4.0 International) |
| Licence string as recorded | `CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)` |
| Licence URL | `http://creativecommons.org/licenses/by/4.0/` |
| Rights holder | **britdawgmasterfunk** - https://sketchfab.com/britdawgmasterfunk |
| Work | "Military Landvehicle Kit 1.2 (CC0)" - the "(CC0)" is the title, contradicted by the licence field |
| Attribution required | **Yes** |
| Commercial use | Yes |
| Model UID | `91f495435f624d8b97a768f692aa6ce9` |

The "(CC0)" in the title is **contradicted by the machine-readable licence field**. The asset is
not public domain; it is CC BY 4.0. Attribution string to use if it is ever published:

```
"Military Landvehicle Kit 1.2 (CC0)" by britdawgmasterfunk, licensed CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/), source
https://sketchfab.com/3d-models/military-landvehicle-kit-12-cc0-91f495435f624d8b97a768f692aa6ce9
- modified: <describe changes>.
```

Residual caveat, not a licence question: as with `t72b_destroyed.glb`, there is no download log
for this file, so its chain of custody (which account or session fetched it, on what date) is
still unrecorded. The mtime of the file on disk is the only local clue. This repo does not
redistribute the geometry (`/assets/sketchfab/` is gitignored; it is over GitHub's 100 MB limit).

## 6. Hashes of the saved captures

| File | Bytes | SHA-256 |
|---|---:|---|
| `military_landvehicle_kit.asset-block.json` | 618 | `22f569eb943f845f16aaaa25d566e14b085ae56a9e0dbbbc13f23116fae14dd7` |
| `sketchfab-91f495435f624d8b97a768f692aa6ce9.api.json` | 7,437 | `f5c3d1efa3b6519eef786c44e6b635c50d7bda245b01f8117e7c896ffc75156a` |
| `sketchfab-91f495435f624d8b97a768f692aa6ce9.api.headers` | 653 | `014c50914223a3572035229f7fedfac410f837154c64a25cc776292f499222b0` |
| `sketchfab-military-landvehicle-kit.page.html` | 106,663 | `cf05d9bc78cfb6b280130af04172b11f78a70500f07b290cd2b5fe3c2a9a4b77` |
| `sketchfab-military-landvehicle-kit.page.headers` | 671 | `acc39da9964d86faf5150de69d4a8d041f42a62ba46db26188277e9a78a064ba` |

## 7. Reproduction

```
C:\Users\koosh\AppData\Local\Programs\Python\Python311\python.exe pipeline\probe_glb_license_2026_11_24.py ^
  assets\sketchfab\military_landvehicle_kit.glb assets\license\military_landvehicle_kit.asset-block.json

curl -sS -L --max-time 45 -D sketchfab-91f495435f624d8b97a768f692aa6ce9.api.headers ^
  -o sketchfab-91f495435f624d8b97a768f692aa6ce9.api.json ^
  "https://api.sketchfab.com/v3/models/91f495435f624d8b97a768f692aa6ce9"
```

The GLB itself is gitignored (139.6 MB). The extracted `asset` block is committed here, so the
licence value survives independently of the file.
