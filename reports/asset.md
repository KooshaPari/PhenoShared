# Asset acquisition report

## Chosen high-poly asset (used for the proof)

| Field | Value |
|---|---|
| Source | Thingiverse model 4650272, "Epic scale Main battle tank" |
| Author | JahnZizka |
| URL | https://www.thingiverse.com/thing:4650272 |
| File | `files/Body_with_plasmas_unsupported.stl` inside `Epic_scale_4650272.zip` |
| Local path | `assets/raw/epic/files/Body_with_plasmas_unsupported.stl` |
| Bytes | 46,776,984 (46.78 MB) |
| Verified tris | **981,077** (binary STL header and `(size-84)/50` agree) |
| Subject | Warhammer-style Leman Russ battle tank hull, military hard-surface |
| License in archive | `LICENSE.txt`: "licensed under cc" (no variant) |
| License verification | **Incomplete**: the Thingiverse page returns a Cloudflare JS challenge to headless clients; the API requires a token |
| Redistributable | **No, not until the CC variant is confirmed** |

Secondary mesh in the same archive: `Main_battle_turret_unsupported.stl`, 36.44 MB
(~764k tris), not used in the final run.

## Secondary real-modern asset

| Field | Value |
|---|---|
| Source | Thingiverse model 5398540, T-80U RC 1/16 |
| Local path | `assets/source/T-80U_RC_1-16.stl` |
| Verified tris | **114,380** |
| Note | Below the claimant's 500k-1.5M range. Companion 76 MB RAR was RAR5 and unreadable with bsdtar; portable 7-Zip was fetched but the archive would not open (likely truncated or split). |
| License | Not established; page not readable headlessly |

## Other candidates downloaded but not used

| File | Size | Why not used |
|---|---:|---|
| `Battle_Tank_3332336.zip` | 89.77 MB | Split into many small print parts; no single 500k+ hero mesh |
| `Epic_scale_4650272.zip` | 116.42 MB | Used (body only) |
| `T80U_5398540.zip` | 214.85 MB | 114k STL + unreadable RAR |
| `scutum_5144419.zip` | 130.53 MB | Roman shield, wrong era/domain |

## What the acquisition attempt proved about the premise

A Sketchfab v3 search over military terms (`rifle`, `tank`, `weapon`, `gun`, `soldier`,
`military vehicle`), filtered to downloadable models, returned 144 unique models:

- min 330 tris, p10 3,588, p25 9,632, **p50 25,983**, p75 69,500, p90 234,255,
  p95 480,698, p99 1,328,398, max 3,508,519
- only **8 / 144** were >= 500k tris
- licences: CC-BY 119, CC-BY-NC 15, Free Standard 4, CC-BY-NC-ND 2, CC-BY-NC-SA 2, CC0 2

So "public models are 500k-1.5M and unusable" describes the top ~5% tail, not the class.
The real blocker is that Sketchfab's download endpoint needs an authenticated token
(HTTP 401 without one), and the licence mix includes variants that forbid the derivative.

## Reproduce the search

```
pipeline\venv\Scripts\python.exe pipeline\sf_search.py tank rifle soldier
```

Raw results: `assets/raw/sf_candidates.json`.
