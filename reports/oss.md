# Ecosystem Analysis: Asset + Decimation Pipeline Operability for an Autonomous Agent

Worker: ECOSYSTEM ANALYST
Date: 2026-11-21
Scope: (a) exactly where an autonomous agent hits a wall that requires a human for this class of work
(acquire a 500k-1.5M tri military-ish model, decimate to 500-10k tris, bake, ship as CS2/Source 2 LODs);
(b) why this asset/mod pipeline is not "fully OSS" in practice.

Evidence standard: every claim carries a URL and is tagged
`[VERIFIED]` (primary source read, or reproduced by me on this machine),
`[INFERRED]` (reasoning from verified facts, no direct source), or
`[UNVERIFIED]` (could not confirm; said so rather than guessed).
Raw evidence kept in `../research/` (see Appendix).

Environment facts used below: Blender 5.3.0 at `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`;
no CS2 install found in any Steam library on this host (`C:`, `D:\SteamLibrary`, `E:\SteamLibrary` absent).

---

## 0. Headline findings

1. **The claimant's premise is quantitatively wrong for downloadable public models.**
   Across 144 downloadable Sketchfab models matched to military queries (`rifle`, `tank`, `weapon`, `gun`,
   `soldier`, `military vehicle`), the triangle-count distribution is
   min 330, p10 3,588, **p25 9,632**, **p50 25,983**, p75 69,500, p90 234,255, p95 480,698, p99 1,328,398, max 3,508,519.
   Only **8/144 were >= 500k**. "500k-1.5M tris" describes the top ~5% tail, not "public models" as a class.
   Evidence: `../research/skfb_faces.csv`, reproducible with the command in Appendix A. `[VERIFIED]`
2. **The real acquisition blocker is not triangle count, it is authentication and licence triage.**
   Sketchfab search is anonymous, but **download returns HTTP 401 without a user token** (`/v3/models/{uid}/download`,
   `security: Token`). In the same 144-model sample, licences were CC-BY 119, CC-BY-NC 15, "Free Standard" 4,
   CC-BY-NC-ND 2, CC-BY-NC-SA 2, CC0 2. **CC-BY-NC-ND legally forbids the decimation step itself** (a derivative).
   `[VERIFIED]`
3. **One "CC0" source is no longer CC0.** Quaternius replaced CC0 with the custom
   "Quaternius Asset License (QAL) v1.0" (updated 2026-08-28), which permits commercial use but
   **forbids redistributing the assets themselves as assets** - which is what a shipped CS2 addon does. `[VERIFIED]`
4. **The canonical Source 2 documentation is machine-blocked.** `developer.valvesoftware.com` serves an
   Anubis proof-of-work challenge to non-browser clients (redirect to `/.within.website/`), and Valve
   "does not provide Source 2 documentation or code" per the Source 2 Viewer maintainers. `[VERIFIED]`
5. **The decimation toolchain is genuinely open and headless-capable** on this machine: Blender 5.3 runs
   `-b -P` headlessly with the DECIMATE modifier, `bpy.ops.object.bake` (types include `NORMAL`, `AO`),
   `uv.smart_project`, and glTF export - but Cycles is **not enabled under `--factory-startup`** and must be
   enabled explicitly. `[VERIFIED]`
6. **Where the human is genuinely required** is: account/OAuth consent and ToS acceptance, licence
   interpretation, subjective visual acceptance ("does the 2k-tri LOD still read as that weapon"), and
   ownership of the final in-engine compile/verify because the engine tooling is closed and undocumented.

---

## 1. Asset acquisition operability

### 1.1 Sketchfab (the main source of "500k+" models)

| Claim | Status | Source |
|---|---|---|
| Search is usable anonymously; returns `name`, `uid`, `license.label`, `isDownloadable`, `faceCount` | VERIFIED | `https://api.sketchfab.com/v3/search?type=models&q=assault%20rifle&downloadable=true&count=3` returned HTTP 200 with those fields; spec at `https://docs.sketchfab.com/data-api/v3/swagger.json` |
| Download **requires auth**: `GET /v3/models/{uid}/download` is declared `security: [Token]`, returns 400 if not downloadable, 401 if unauthenticated, 429 if throttled | VERIFIED | swagger path `/v3/models/{uid}/download`; live call without a token returned `{"detail":"Authentication credentials were not provided."}` HTTP 401 |
| Download result is a **temporary URL that expires** (schema `ModelDownload.gltf.url`, `expires` example 300 s), format glTF | VERIFIED | swagger `definitions.ModelDownload` |
| API throttles with 429 and does not publish a numeric quota; pages cap at 24 items regardless of `count` | VERIFIED | spec `info.description` ("Limits and quotas", "Pagination ... capped to 24") |
| Auth is API token **or OAuth2**; OAuth requires an app registration and a user consent flow | VERIFIED | spec description links `https://sketchfab.com/developers/oauth` |
| Download permission is per-model (uploader must enable it) and per-licence | VERIFIED (spec 400 "Model is not downloadable") | as above |
| Licence mix of downloadable military-ish models is mostly CC-BY, with a meaningful NC/ND minority | VERIFIED | `../research/skfb_faces.csv` (144 rows) |

**Agent consequence:** discovery is automatable; **acquisition is not**, because it needs a credentialed
identity (account + token, or OAuth consent) and the token is a human-owned secret. Rate limits are
undocumented numerically, so a batch job cannot be planned against a known budget.

### 1.2 Smithsonian Open Access 3D

| Claim | Status | Source |
|---|---|---|
| `api.si.edu/openaccess/api/v1.0/search` returns records whose `online_media` include `type: "3d_voyager"` items with `usage.access: "CC0"` and **direct `.ply` resource URLs** with byte sizes | VERIFIED | live call `https://api.si.edu/openaccess/api/v1.0/search?q=3d&api_key=DEMO_KEY`; sample record `Pongo abelii` (USNM 143590) listed e.g. `.../resources/USNM143590_ulna_right_-400.ply` at 62,272,796 bytes |
| The `DEMO_KEY` works for light use; sustained use needs a registered api.data.gov key and is rate-limited | INFERRED | DEMO_KEY accepted (verified); api.data.gov demo-key quotas are documented policy, not re-read here |
| Content is museum/natural-history specimens (bones, artefacts), **not** game-ready props; no UVs/materials suitable for a CS2 prop pipeline | VERIFIED (by sample) / INFERRED (generality) | same payload: all sampled `3d_voyager` items are skeletal elements |
| `www.si.edu/openaccess/devtools` returned HTTP 403 to this client, while `api.si.edu` answered | VERIFIED | direct probe |

**Agent consequence:** this is the cleanest legally (CC0, direct file URLs, no signup for light use) but it is
the wrong **domain**: you cannot get a rifle, vehicle or character prop here. It is a photogrammetry/heritage
corpus. Meshes are often non-manifold, single-object scans with no UV layout or material separation. `[INFERRED]`

### 1.3 Poly Haven

| Claim | Status | Source |
|---|---|---|
| All assets (HDRIs, textures, models) are **CC0** | VERIFIED | `https://polyhaven.com/license` |
| Website ToS **forbids web scraping / data mining without express permission** | VERIFIED | same page, §3.2 |
| A **keyless public API** exists: `/assets`, `/search`, `/info/{id}`, `/files/{id}` (URL, size, md5), `/taxonomy` | VERIFIED | `https://api.polyhaven.com/` and `https://polyhaven.com/llms.txt` |
| The site publishes an **agent-specific guide** (`llms.txt`) telling machines to use the API, to send a named `User-Agent`, and to attribute "Powered by Poly Haven" when surfacing content live | VERIFIED | `https://polyhaven.com/llms.txt` |
| Library HTML pages are JS-rendered and return an empty grid without script execution | VERIFIED (stated by publisher) | same doc |

**Agent consequence:** this is the reference implementation of an agent-operable asset source: keyless,
documented, md5-verifiable downloads, machine-readable licence statement, explicit agent guidance.
Its model library is small and mostly furniture/props, not military hardware. `[INFERRED]`

### 1.4 OpenGameArt

| Claim | Status | Source |
|---|---|---|
| Allowed licences: CC0, CC-BY 3.0/4.0, CC-BY-SA 3.0/4.0, OGA-BY 3.0/4.0, GPL 2.0/3.0 - **mixed per asset**, artist may list several and you must comply with one | VERIFIED | `https://opengameart.org/content/faq` |
| CC-BY-SA forces derivative art to be shared under the same licence; GPL-only art creates obligations for the modder | VERIFIED | same FAQ |
| No JSON/API endpoint found at `/jsonapi` or `/api` (both HTTP 404) | VERIFIED (negative probe) | direct probes |
| Downloads are Drupal file links inside HTML pages; no manifest, no hashes, no API-based bulk acquisition | INFERRED | from the 404s plus page structure |

**Agent consequence:** licence heterogeneity is the blocker. An agent cannot decide
"can I decimate and redistribute this?" from the page alone; GPL/SA assets in a CS2 addon raise a
question that is a legal call, not a parsing call.

### 1.5 Quaternius - licence change, and it matters

| Claim | Status | Source |
|---|---|---|
| Current licence is the **Quaternius Asset License (QAL) v1.0**, last updated 8/28/2026 - **not CC0** | VERIFIED | `https://quaternius.com/license.html` |
| Grant: use/copy/modify, commercial use, no attribution | VERIFIED | QAL §2 |
| **Restriction §3(a): may not "extract, repackage, sublicense, sell, or otherwise redistribute the Assets ... as a standalone asset, asset pack, stock file, template, or similar product ... regardless of how much the Assets have been modified"** | VERIFIED | QAL §3(a) |
| §3(a) explicitly does not restrict distributing a completed Product that incorporates the assets | VERIFIED | QAL §3(a) closing sentence |
| No API at `/api` (HTTP 404) | VERIFIED | direct probe |

**Agent consequence, and a direct hit on "fully OSS" claims:** a CS2 addon that ships `.vmdl_c` + materials
containing a modified Quaternius mesh is arguably redistributing the asset as an asset, not "a Product that
incorporates" it. Whether a game mod counts as a "Product" or as "repackaging" is a **licence-interpretation
decision that must be made by a human**, not inferred by an agent. Anyone citing "Quaternius is CC0" right now is
working from stale information. `[VERIFIED licence text / INFERRED applicability to a mod]`

### 1.6 Kenney

| Claim | Status | Source |
|---|---|---|
| All game assets on asset pages are **CC0 / public domain**, commercial use allowed | VERIFIED | `https://kenney.nl/support` ("Common questions") |
| Attribution not required | VERIFIED | same |
| No support for engine-specific import questions (self-declared) | VERIFIED | same |

**Agent consequence:** legally clean and simple. But the catalogue is low-poly, stylised, kit-bashed
(game kits, modular packs) - there is no 500k-tri military asset to decimate here. Kenney cannot be used to
support the claimant's "public models are 500k-1.5M tris" premise; it refutes it from the other side. `[VERIFIED on licence / INFERRED on catalogue composition from the visible asset list]`

### 1.7 AI 3D generation APIs

| Service | Operability | Terms / licence facts | Status |
|---|---|---|---|
| Tripo | REST `POST https://openapi.tripo3d.ai/v3/generation/text-to-model`, `Authorization: Bearer`, webhooks, concurrency quotas, **official CLI (`tripo-cli`) and MCP install path for agents**, `texture`, `pbr`, face-limit control, retopology endpoint | Credits priced 1 credit = $0.01; text-to-3D 10-20 credits; retopology 10-40 credits. H-series "up to 2 million polygons" | VERIFIED (`https://platform.tripo3d.ai/docs/introduction`); ownership terms page returned 403 |
| Meshy | REST API; documented rate limits table (Pro 10 rps/10 tasks ... Enterprise 100 rps/100 tasks), 429 with `Retry-After`, `X-RateLimit-*` headers | Model retirements announced in docs (`lowpoly` retires 2026-10-30, `meshy-7` 3D retires 2026-12-31) - i.e. **the model you build on is deprecated on a vendor schedule** | VERIFIED for rate limits (`https://docs.meshy.ai/en/api/rate-limits`); `https://www.meshy.ai/terms` returned 403 |
| fal.ai | Serverless queue + webhooks, `FAL_KEY`, returns GLB (`model/gltf-binary`) | Hosts `fal-ai/hunyuan3d/v2` (image-to-3D, `octree_resolution` default 256, optional textured mesh at 3x price); page badges "Inference" and "Commercial use" | VERIFIED (`https://fal.ai/models/fal-ai/hunyuan3d/v2/api`) |
| Atlas Cloud | Aggregator with 3D endpoints: `tripo-h3.1` (text/image-to-3D), `tencent/hunyuan3d-pro` and `-rapid` (text/image-to-3D), `bytedance/seed3d-v2.0` (image-to-3D) | Reseller terms; underlying model licences still apply | VERIFIED endpoints from `https://www.atlascloud.ai/docs/en/sitemap.xml` (4,860 doc URLs; 84 match `3d`) |
| Hunyuan3D (self-host, GitHub) | Open weights, runnable locally | **Tencent Hunyuan 3D 2.0 Community Licence**: territory **excludes EU, UK, South Korea**; >1M MAU needs a separate licence; **Acceptable Use Policy item 19 forbids "military purposes"**; must ship the licence text and a NOTICE file; Tencent claims no rights in outputs | VERIFIED (`https://raw.githubusercontent.com/Tencent-Hunyuan/Hunyuan3D-2/main/LICENSE`) |

**Agent consequence:** these APIs are the most agent-operable part of the whole landscape (key, JSON, poll or
webhook, deterministic outputs, retopology endpoints that produce game-ready topology). Two hard limits:
(i) every one of them is a **paid, keyed, ToS-gated** relationship requiring a human to accept terms;
(ii) the generated object is *new* geometry, so it does not answer "can we use the 500k asset the claimant
means", and the Hunyuan AUP's "military purposes" clause is a direct textual conflict with the
military-asset use case in this brief. Resolving that is a human/legal decision. `[VERIFIED terms / INFERRED application]`

### 1.8 Acquisition summary table

| Source | Anonymous search | Programmatic download | Machine-readable licence | Rights to modify + redistribute | Verdict |
|---|---|---|---|---|---|
| Sketchfab | Yes | **No** (401; token/OAuth) | Yes (`license.label`, per-model) | Only if `isDownloadable` and licence allows; ND forbids | Discoverable, not acquirable unattended |
| Smithsonian 3D | Yes (`DEMO_KEY`) | **Yes** (direct .ply URLs) | Yes (CC0 in payload) | Yes (CC0) | Clean, wrong domain |
| Poly Haven | Yes (keyless) | **Yes** (API + md5) | Yes (CC0 site-wide) | Yes (CC0) | Model source; small prop library |
| OpenGameArt | HTML only | Links only | Mixed per asset | Depends on asset (GPL/SA/NC) | Human licence triage required |
| Quaternius | HTML only | Links only | Yes (QAL v1.0) | Commercial yes; **standalone redistribution no** | Needs legal reading |
| Kenney | HTML only | Links only | Yes (CC0) | Yes (CC0) | Clean, low-poly only |
| Tripo / Meshy / fal / Atlas | Keyed API | Yes (paid) | Vendor ToS | Per ToS; vendor deprecations | Operable, paid, human ToS consent |
| Hunyuan3D self-host | n/a | Yes (weights) | Community licence | Territorial limits; military use prohibited | Legal review required |

---

## 2. Decimation / LOD OSS

### 2.1 Licences (measured from the GitHub API and the LICENSE files themselves)

| Tool | Licence | Latest push | CI workflows | Latest release | Headless? | Source |
|---|---|---|---|---|---|---|
| Blender (decimate modifier, UV unwrap, Cycles bake, glTF export) | GPL (`COPYING` -> `doc/license/GPL-license.txt`) | 2026-11-20 | 1 | n/a (own releases) | **Yes, `-b -P`** (verified) | `https://github.com/blender/blender`, `../research/blender_copying.txt` |
| meshoptimizer / gltfpack | MIT | 2026-10-14 | 5 | v1.3 | Yes (CLI + prebuilt binaries + npm) | `https://github.com/zeux/meshoptimizer` |
| xatlas (UV atlas) | MIT | 2024-06-16 | 2 | **none** | Library only; must vendor + build | `https://github.com/jpcy/xatlas` |
| Instant Meshes (remesh) | BSD-3-Clause + patent/bug-fix paragraph (GitHub reports `NOASSERTION`) | 2022-01-03 | 0 | none | Desktop app (GUI); headless requires building + own driver | `https://github.com/wjakob/instant-meshes`, `../research/im_lic.txt` |
| PyMeshLab | **GPL-3.0** | 2026-02-03 | 5 | v2025.7.post1 | Yes (`pymeshlab` Python) | `https://github.com/cnr-isti-vclab/PyMeshLab` |
| Open3D | MIT-ish (`NOASSERTION`: MIT + third-party) | 2026-11-14 | 18 | v0.20.0 | Yes (Python) | `https://github.com/isl-org/Open3D` |
| trimesh | MIT | 2026-11-19 | 6 | 5.2.1 | Yes (pure Python) | `https://github.com/mikedh/trimesh` |
| assimp | BSD-3-Clause (`NOASSERTION`: BSD + extras) | 2026-11-20 | 9 | v6.0.6 | Yes (library/CLI) | `https://github.com/assimp/assimp`, `../../research` probe |

Metadata snapshot: `../research/github_tools.csv`. **4 of 8 tool repos report `NOASSERTION`** from GitHub's
licence detector. `[VERIFIED]` An agent that gates on `license.spdx_id` will either reject
Blender/assimp/Open3D/Instant-Meshes or mislabel them; a human or an LLM read of the actual `LICENSE`
text is required. This is a concrete instance of "OSS in name, not machine-verifiable in practice".

### 2.2 Headless scriptability, measured on this machine

Probe `../research/blender_probe.py` run as
`blender.exe -b --factory-startup --python blender_probe.py` produced:

```
BLENDER_VERSION 5.3.0
HAS_DECIMATE_MODIFIER True
BAKE_OP True
BAKE_TYPES ['COMBINED','AO','SHADOW','POSITION','NORMAL','UV','ROUGHNESS','EMIT','ENVIRONMENT','DIFFUSE','GLOSSY','TRANSMISSION']
HAS_SMART_UV True
HAS_CYCLES False
ENGINES ['BLENDER_EEVEE']
HEADLESS_OK
```

Second probe `../research/blender_probe2.py`:

```
CYCLES_ENABLE_CALLED
CYCLES_ENABLED (True, True)
ENGINES_NOW ['BLENDER_EEVEE']      <-- RNA enum is stale
SET_CYCLES_OK CYCLES               <-- assignment works anyway
HAS_TRIANGULATE True
HAS_MULTIRES True
```

`[VERIFIED]` Interpretation and its trap, `[INFERRED]`:
- Quadric decimation, UV projection, normal/AO baking and glTF export are all reachable headlessly. The
  whole "reduce + rebake" pipeline is scriptable with zero GUI interaction.
- **Cycles is not enabled under `--factory-startup`.** `bpy.ops.object.bake` for `NORMAL`/`AO` in practice
  needs Cycles, so a pipeline that skips `addon_utils.enable("cycles")` will look like it works and then
  fail or produce flat maps. Worse, the engine enum keeps listing only `BLENDER_EEVEE` after enabling, so an
  agent that *validates by reading the enum* will conclude Cycles is missing when it is not. Guard against
  both directions: enable the addon, then assign `scene.render.engine = 'CYCLES'`, and verify by a real bake.

### 2.3 What is genuinely open vs GUI/GPU-bound

Open and headless: meshoptimizer (simplify + `meshopt_buildMeshlets` + cluster LOD), gltfpack (prebuilt
binaries, npm), xatlas, trimesh, Open3D, assimp, PyMeshLab, Blender's Python surface. `[VERIFIED by licence + repo]`

Constraints that bite (from meshoptimizer's own README, `https://github.com/zeux/meshoptimizer`):
- `meshopt_simplify` is topology-preserving and **"can get stuck and not be able to simplify the mesh fully"**
  on meshes with many attribute seams or faceted normals; it **requires welded vertices**; aggressive targets
  need `meshopt_SimplifyPermissive` (which crosses attribute seams) or voxel remesh + re-simplify. `[VERIFIED]`
- "Simplification currently assumes that the input mesh is using the same material for all triangles" -
  multi-material source meshes must be split or vertex-duplicated per material. `[VERIFIED]`
- gltfpack consumes **glTF only**. It cannot ingest FBX/OBJ/DMX/`.vmdl`. Anything upstream needs
  Blender/assimp/trimesh. `[VERIFIED from gltfpack's description; INFERRED for the "cannot ingest FBX" wording]`

GUI-bound or proprietary in practice (this is the "not fully OSS" core):
- ModelDoc / Hammer / the CS2 workshop tools are Valve's closed binaries; there is no source, no published
  CLI contract, no licence that lets you fork them. `[VERIFIED that Source 2 is undocumented per VRF; INFERRED for tool CLI]`
- Instant Meshes ships as a desktop application; its own repo has zero CI and no releases. `[VERIFIED]`
- The GPU-heavy "looks good" evaluation (does the LOD still read correctly at gameplay distance) has no
  automated oracle. PSNR/LPIPS-style metrics exist in OSS but do not encode "is this a recognisable M4". `[INFERRED]`

### 2.4 GPL implications (be precise, do not overclaim)

- Blender is GPL (`https://github.com/blender/blender/blob/main/COPYING`). `[VERIFIED]`
- **Running** Blender as a separate process to transform your own asset does not relicense that asset. The
  output of a program is not a derivative work of the program. `[INFERRED - mainstream reading, not a court ruling]`
- **Distributing scripts as a Blender add-on** that `import bpy` and run inside Blender puts them in the GPL
  boundary; PyMeshLab is GPL-3.0 outright. If the pipeline is meant to be shipped as a closed product,
  the licence-clean subset is meshoptimizer/gltfpack/xatlas/trimesh/Open3D/assimp (MIT/BSD), not Blender+PyMeshLab. `[INFERRED]`
- Nothing in the GPL chain affects the *asset* licence question, which is a separate axis (see §1). `[INFERRED]`

---

## 3. CS2 / Source 2 modding

### 3.1 Documentation is not machine-readable

| Claim | Status | Evidence |
|---|---|---|
| `developer.valvesoftware.com` (the Valve Developer Community wiki) serves an **Anubis proof-of-work challenge** instead of content, even with a Chrome user agent; the request 307-redirects to `/.within.website/?redir=...` | VERIFIED | `../research/vdc2.html`; body: "Making sure you're not a bot! ... This website is running Anubis version `1.23.1`" |
| Valve **does not publish** Source 2 documentation or code; the entire format ecosystem is reverse-engineered | VERIFIED (publisher statement) | Source 2 Viewer README: "This tool is based entirely on reverse engineering as Valve does not provide Source 2 documentation or code" - `https://github.com/ValveResourceFormat/ValveResourceFormat` |
| The most complete CS2 asset documentation available is third-party (Source 2 Viewer / VRF), MIT-licensed code, docs at `s2v.app` | VERIFIED | `https://s2v.app/ValveResourceFormat/guides/format-support.html` |

**Agent consequence:** the single most important knowledge base for this task is behind a JS proof-of-work
wall. An agent can cite the third-party inverse documentation, but cannot read Valve's own wiki at all.
This is a verified, reproducible wall - not a rumour.

### 3.2 How models ship

| Claim | Status | Source |
|---|---|---|
| Models ship compiled as `.vmdl_c` inside the game VPK; source form is `.vmdl` + DMX, authored in **ModelDoc** | VERIFIED | `https://s2v.app/ValveResourceFormat/guides/format-support.html` (Models section: "Decompiling produces a `.vmdl` plus DMX files ... loadable in ModelDoc") |
| Decompiled `.vmdl` is "expected to load and recompile in ModelDoc and Hammer" | VERIFIED | same page |
| Recompile is done by `resourcecompiler` (Valve's tool); e.g. vmix: "vmixtool opens and resourcecompiler recompiles to the same commands" | VERIFIED (existence + role) | same page, Mix graphs section |
| `resourcecompiler` has **no published CLI contract, no public docs, and no OSS implementation** | INFERRED | absence across Valve/VRF docs; VDC blocked so the usual "compile with resourcecompiler" recipe could not be read |
| CS2 model folders: `agents/models/`, `weapons/models/`, `models/` | VERIFIED | `https://s2v.app/ValveResourceFormat/guides/exporting-models.html` |
| LOD groups exist in the model asset and **survive decompile** ("LOD groups" listed among reconstructed data) | VERIFIED | format-support, Models section |
| glTF **export drops every LOD except the highest** (intentional, issue #535) | VERIFIED | format-support, glTF Export table |
| Materials are flattened to glTF PBR metallic-roughness; layered blends export only one layer (#1161); cloth sheen has no glTF equivalent (#576) | VERIFIED | same |
| Hitboxes are not exported to glTF (format limitation); collision goes to a separate `<name>_physics.gltf` | VERIFIED | same |
| Models export via GUI "Decompile & export" **or** via `Source2Viewer-CLI.exe` with flags such as `--gltf_mesh_list`, `--gltf_animation_list`, `--gltf_export_format gltf` | VERIFIED | `https://s2v.app/ValveResourceFormat/guides/exporting-models.html` |
| CS2 smart props are partially supported and "very high-poly smart-prop-deformed meshes can decompile with missing faces" (#874) | VERIFIED | format-support, Per-Game Notes / Counter-Strike 2 |
| VRF is MIT, but `Tests/Files` contains files that "have likely come from Valve's games" - i.e. **the fixture corpus is not redistributable-clean** | VERIFIED | VRF README, License section |

**The brief's numbers (2,000 tris typical, ~10,000 hard ceiling for CS2 props) cannot be verified from any
public source I could reach** - the wiki that would state engine limits is Anubis-blocked. Treat 2k/10k as a
project working assumption, not a cited engine limit. `[UNVERIFIED]`

### 3.3 Headless / CI feasibility for the CS2 leg

| Step | Headless today? | Status |
|---|---|---|
| Export an existing `.vmdl_c` to glTF | **Yes**: `Source2Viewer-CLI.exe` (MIT, cross-platform) | VERIFIED |
| Decimate + UV + bake | **Yes**: Blender `-b -P`, or meshoptimizer/xatlas/trimesh | VERIFIED |
| Compose a new `.vmdl` with LOD groups | Text file authoring is possible (KV3), but validity is only proven by compiling | INFERRED |
| Compile `.vmdl` -> `.vmdl_c` | **Requires Valve's `resourcecompiler`,** installed with the CS2 workshop tools; undocumented; not present on this host (no CS2 install in any Steam library) | INFERRED (tool presence verified absent) |
| Verify in engine / visually | Requires launching CS2 and loading the addon | VERIFIED as a requirement; not automatable in CI without a Windows GPU runner + Steam login |
| Publish to Workshop | Steam account + Workshop legal agreement | INFERRED |

**Agent consequence:** the pipeline is headless up to `.vmdl` authoring and then hits a **closed, per-machine,
Steam-login-bound compiler**. On this host the CS2 tooling is not even installed. End-to-end CI is not
achievable without a human-authenticated Windows machine with CS2 + workshop tools.

---

## 4. OSS reality: readme-only GitHub vs agent-operable OSS

### 4.1 Measured asymmetry

From `../research/github_tools.csv` (8 repos used in this very pipeline):

| Property | Count | Meaning |
|---|---|---|
| Repos with a machine-recognised SPDX licence | 4/8 (meshoptimizer MIT, xatlas MIT, PyMeshLab GPL-3.0, trimesh MIT) | half the stack cannot be auto-classified |
| Repos reporting `NOASSERTION` | 4/8 (Blender, assimp, Open3D, Instant-Meshes) | agent must read `LICENSE` prose |
| Repos with zero CI workflows | 1/8 (Instant-Meshes) | no signal that the code even builds today |
| Repos with no tagged release | 2/8 (xatlas, Instant-Meshes) | consumer must vendor a commit and own the build |
| Repos not pushed in > 2 years | 1/8 (Instant-Meshes, 2022-01-03) | effectively abandoned; no maintainer to ask |
| Repos with prebuilt binaries / npm package | meshoptimizer (gltfpack), trimesh, Open3D, PyMeshLab, assimp | installable without a compiler |

### 4.2 What "source in the repo" is worth, precisely

A repository whose source lives **inside release artifacts** and whose `.gitignore`'d or untracked build
products hold the real code fails an agent on these concrete axes. Each is a checkable predicate, not a vibe:

1. **Lineage**: `git log` on the code path returns nothing; no blame, no bisect, no review history. A human
   reviewer cannot see who changed what; an agent cannot find the commit that introduced a regression.
2. **Reproducibility**: no `git clone && <build>` path. The only artifact is a tarball whose contents cannot
   be diffed against the next version, so "did this change behaviour?" is unanswerable except by rerunning.
3. **Contribution**: no PR is mergeable, because the change would have to be made in a generated artifact.
   The project can receive bug reports but no code. That kills the "community can fork and fix" property which
   is the operational definition of OSS.
4. **Auditability / supply chain**: no commit hashes to pin, so an agent cannot verify it is running the code
   it audited. SBOM tools (syft, etc.) produce nothing useful from a binary drop.
5. **CI and tags**: no CI means no evidence the code compiles in a clean environment; no tags means no
   stable pin, so every install is a floating target and every bug report is ambiguous.
6. **Licence provenance**: a licence file next to a binary drop does not establish that the *binary* matches
   the licensed *source*. This is exactly the ambiguity that makes legal sign-off impossible.

`[INFERRED from the measured table + standard software-supply-chain reasoning]`

### 4.3 The concrete checklist for "agent-operable OSS"

An agent can operate a project end-to-end, unattended, only when all of the following hold. Each item is
observable and can be used as a gate:

1. **Tracked source** for every component that ships, in `git`, on the default branch, with history.
2. **One-command build** from a clean checkout, documented, with pinned toolchain version.
3. **CI that actually runs** on push/PR, with recorded results (workflow count > 0 and green).
4. **Semantic version tags and release notes**, so an agent can pin and diff.
5. **SPDX-detectable licence**, plus a `LICENSE` whose text an agent can read and classify when detection fails.
6. **Non-interactive CLI or documented HTTP API** for every step - no GUI-only step, no "click Export".
7. **Machine-readable output**: JSON/text reports, hashes, exit codes.
8. **Test fixtures** that are themselves licence-clean and redistributable (contrast: VRF's `Tests/Files`).
9. **Docs readable by a non-browser HTTP client** (no Anubis/Cloudflare/JS-gated docs) - or an `llms.txt`
   equivalent. Poly Haven is the positive example; Valve Developer Community is the negative one.
10. **Deterministic, offline-runnable verification**, so the agent can prove its own output without a human
    looking at a render.

Scored against that checklist: Poly Haven API = 1,2,4,5,6,7,9 (partial 3); meshoptimizer = 1,2,3,4,5,6,7;
xatlas = 1,2,5,6 (missing 3 signal strength, 4); Instant-Meshes = 1,2,5,6 (missing 3,4, and abandoned);
CS2 toolchain = fails 1 (closed), 6 (GUI-first), 9 (blocked docs) outright.

---

## 5. Consolidated gap inventory (drives `oss.json`)

Each gap: what the agent cannot do alone, and what a human must supply.

| # | Area | Blocker | Human required for | Evidence |
|---|---|---|---|---|
| G1 | Asset acquisition / Sketchfab | Download endpoint needs a user token or OAuth consent | Create/own the account, accept ToS, issue and hand over a token, accept per-model licence at download time | swagger `/v3/models/{uid}/download`, live 401 |
| G2 | Asset acquisition / Sketchfab | Numeric rate limits unpublished; 24-item page cap | Decide acceptable crawling pace / budget | swagger info.description |
| G3 | Licence triage | 2/144 sampled models are CC-BY-NC-ND; 15 are NC; 4 are "Free Standard" (undefined) | Legal read: can this be modified/redistributed in a mod? | `skfb_faces.csv` |
| G4 | Licence triage / Quaternius | QAL v1.0 forbids redistributing assets as assets; a mod arguably does that | Interpret whether the mod is a "Product" or "repackaging" | `quaternius.com/license.html` §3(a) |
| G5 | Licence triage / AI 3D | Hunyuan3D AUP forbids "military purposes"; territory excludes EU/UK/KR; >1M MAU needs a licence | Decide whether the use case is permitted; obtain commercial licence if needed | Hunyuan3D LICENSE §5 + Exhibit A item 19 |
| G6 | Vendor dependency | Meshy retires models on a schedule (`lowpoly` 2026-10-30, `meshy-7` 3D 2026-12-31) | Accept that a working pipeline can break by vendor fiat; choose a pinned/self-hosted fallback | `docs.meshy.ai/en/api/rate-limits` banner |
| G7 | Paid access | Tripo/Meshy/fal/Atlas all require a key + billing | Provision keys, set budget, accept spend | Tripo docs pricing; fal `FAL_KEY` |
| G8 | Tool licence classification | 4/8 core repos report `NOASSERTION` | Human/LLM reads LICENSE prose and rules on GPL/BSD scope | `github_tools.csv` |
| G9 | Blender headless bake | Cycles not enabled under `--factory-startup`; engine enum misreports after enabling | None if handled, but the decision to depend on Cycles vs EEVEE-only is a human architecture call | `blender_probe.py`, `blender_probe2.py` |
| G10 | OSS packaging | xatlas has no release, Instant-Meshes is abandoned (2022) with no CI | Decide to vendor a commit and own the build; accept abandonment risk | `github_tools.csv` |
| G11 | CS2 docs | `developer.valvesoftware.com` is Anubis-walled; Valve publishes no Source 2 docs | Human browses the wiki in a real browser and transcribes limits/workflow | `vdc2.html`, VRF README |
| G12 | CS2 compile | `resourcecompiler` is closed, undocumented, installed with the workshop tools; **not installed on this host** | Install CS2 + workshop tools with a Steam login; operate the compile | local probe (no CS2 in 3 Steam libraries) |
| G13 | CS2 verification | Final acceptance is a rendered/painted judgement in-engine | Look at the model and say "yes, that is acceptable at 2k tris" | brief requirement |
| G14 | Quality oracle | No automated metric encodes "recognisable weapon"; simplifier can get stuck on seams/faceting | Set the acceptance threshold and sign off on visual quality | meshoptimizer README simplification caveats |
| G15 | Redistributable fixtures | VRF `Tests/Files` "have likely come from Valve's games" | Choose/approve a fixture corpus that can legally be committed | VRF README License |
| G16 | Asset domain mismatch | CC0 pools (Smithsonian, Poly Haven, Kenney, Quaternius) contain no 500k-tri military props; the 500k models live on Sketchfab under mixed licences | Decide which source class to use, and accept the licence consequences | §1.2-1.6 + `skfb_faces.csv` |

---

## 6. Direct answers for the claimant

**"Public models are 500k-1.5M tris and unusable."**
Measured over 144 downloadable, military-query-matched Sketchfab models: median **25,983** tris;
**25% are already under 10,000**; 5% are >= 500k. Kenney/Quaternius/Poly Haven content is far below that.
The statement is true only for the p95-p99 tail. `[VERIFIED]`

**"500k -> 2k will look terrible, like 4k downscaled to 144p."**
Not addressed here directly (that is the pipeline worker's artifact), but two ecosystem facts bear on it:
the OSS toolchain that does quadric decimation + UV rebuild + high-to-low normal/AO bake is real, headless
and licence-clean (Blender/meshoptimizer/xatlas/trimesh); and the reason "blind reduction" looks bad is
documented in meshoptimizer's own caveats (attribute seams, faceting, no UV rebuild) - which is an argument
for the bake pipeline, not against decimation. `[VERIFIED tooling / INFERRED on appearance]`

**"This pipeline is fully OSS."**
It is OSS up to `.vmdl` authoring. It is *not* OSS for: the Source 2 compiler (`resourcecompiler`, closed),
the ModelDoc/Hammer authoring surface (closed, GUI-first), Valve's documentation (closed and now
bot-walled), the asset licences (mixed, some ND, one formerly-CC0 source now custom-licensed), and the
final visual acceptance (a human judgement). `[VERIFIED per row; see §5]`

**Where an autonomous agent genuinely needs a human, ranked by how hard the wall is:**
1. `resourcecompiler` + Steam login + in-engine verification (G12, G13) - hard, machine-local, authenticated.
2. Licence interpretation for ND/NC/QAL/Hunyuan-AUP cases (G3, G4, G5) - hard, legal.
3. Account/token/billing creation for Sketchfab and the AI APIs (G1, G7) - soft, one-time, but unavoidable.
4. Reading Valve's Anubis-walled wiki (G11) - soft, replaceable with a real browser session.
5. Visual acceptance sign-off (G14) - irreducible.
Everything else (search, download where permitted, decimate, UV, bake, LOD, export, metrics, hashing,
reporting) is automatable today.

---

## Appendix A - reproduction commands

```cmd
:: Sketchfab download is auth-gated (expect 401)
curl -s -w "\nHTTP=%{http_code}\n" https://api.sketchfab.com/v3/models/92a2efa3086b4eec8ee93b910ce77aa1/download

:: Anonymous search works (expect 200 + results[])
curl -s "https://api.sketchfab.com/v3/search?type=models&q=assault%20rifle&downloadable=true&count=3"

:: Smithsonian 3D, CC0, direct .ply URLs (DEMO_KEY works for light use)
curl -s "https://api.si.edu/openaccess/api/v1.0/search?q=3d&api_key=DEMO_KEY"

:: Valve wiki is Anubis-walled (expect 307 -> /.within.website/, then a challenge page)
curl -sL -A "Mozilla/5.0 ... Chrome/131.0.0.0" "https://developer.valvesoftware.com/wiki/Model_(Source_2)"

:: Blender headless capability probe
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup --python research\blender_probe.py
```

## Appendix B - evidence artifacts

| File | Contents |
|---|---|
| `research/sketchfab_swagger.json` | Full Sketchfab Data API v3 spec (283 KB) - download/auth/rate-limit wording |
| `research/skfb_faces.csv` | 144 downloadable models: query, name, faces, licence |
| `research/skfb_search.json` | Raw anonymous search response |
| `research/github_tools.csv` | Licence/CI/release/push metadata for 8 tool repos |
| `research/vrf_readme.md` | Source 2 Viewer README ("Valve does not provide Source 2 documentation or code") |
| `research/vdc.html`, `research/vdc2.html` | Anubis challenge pages from developer.valvesoftware.com |
| `research/mesho_readme.md` | meshoptimizer README (simplifier caveats) |
| `research/im_lic.txt` | Instant Meshes BSD-3 licence text |
| `research/blender_copying.txt` | Blender `COPYING` (GPL pointer) |
| `research/atlas_docs.xml` | Atlas Cloud docs sitemap (3D model endpoints) |
| `research/blender_probe.py`, `research/blender_probe2.py` | Headless capability probes (reproducible) |
| `research/gh_probe.ps1`, `research/terms_probe.ps1` | Probe scripts used for the tables above |

## Appendix C - explicit non-findings

- Could not read `https://help.sketchfab.com/hc/en-us/articles/203059088-Downloading-models` (404 at that slug).
- Could not read `https://www.meshy.ai/terms` or `https://www.tripo3d.ai/terms` (HTTP 403 to this client), so
  AI-vendor **output ownership** clauses are NOT quoted here. Only their API mechanics are asserted.
- Could not read any Valve Developer Community page (Anubis). All CS2 statements above are either from
  Source 2 Viewer's documentation or explicitly marked INFERRED/UNVERIFIED.
- No CS2 installation exists in any Steam library on this host, so `resourcecompiler` behaviour could not be
  tested. The absence is verified; the tool's CLI surface is not.
- The CS2 triangle/vertex ceiling (brief's 10k) has **no citable public source** in this environment.
