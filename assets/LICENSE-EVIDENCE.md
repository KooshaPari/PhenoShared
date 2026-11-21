# Licence evidence

## Primary asset: Thingiverse 4650272

Archive: `assets/raw/Epic_scale_4650272.zip`

Contents relevant to provenance:

- `README.txt` (98 bytes):
  `Epic scale Main battle tank by JahnZizka on Thingiverse: https://www.thingiverse.com/thing:4650272`
- `LICENSE.txt` (79 bytes):
  `This thing was created by Thingiverse user JahnZizka, and is licensed under cc.`

### Assessment

- The word "cc" is present, but **the Creative Commons variant is not stated**.
- The Thingiverse model page could not be read by a headless client: it returns a
  Cloudflare "Just a moment..." JavaScript challenge.
- The Thingiverse API requires a token that is not present on this host.
- Therefore: **licence unverified**. Treat the asset as "all rights reserved until the
  variant is confirmed". Do not redistribute the mesh or any derivative.

This is itself evidence for the OSS gap: a public download page is not a verifiable
licence grant to an agent.

## Secondary asset: Thingiverse 5398540 (T-80U)

Archive: `assets/raw/T80U_5398540.zip`

- Contains `files/.STL` (5.45 MB, 114,380 tris) and `files/.rar` (136.92 MB).
- No LICENSE or README file is present in the archive.
- The companion RAR is RAR5; bsdtar rejects it, and portable 7-Zip 26.04 reports
  "Cannot open the file as archive" (likely truncated or split).
- Licence unverified. Not used in the proof.

## Sketchfab sample (licence mix)

From the v3 search sample of 144 downloadable military-ish models:

| Licence | Count |
|---|---:|
| CC-BY | 119 |
| CC-BY-NC | 15 |
| Free Standard | 4 |
| CC-BY-NC-ND | 2 |
| CC-BY-NC-SA | 2 |
| CC0 | 2 |

CC-BY-NC-ND forbids the derivative itself, so it cannot be used for a decimated LOD at
all. The intersection of ">=500k tris" and "redistributable derivative" is very small.

## What a usable grant would look like

- SPDX identifier (`CC0-1.0`, `CC-BY-4.0`, `MIT`, etc.), not the string "cc".
- A licence file inside the archive, with the source URL and author.
- A machine-readable API response that returns the licence and a download URL without
  a human browser session.
- For the shipped mod: a record of the licence alongside the asset, and a compatible
  licence on the derivative.
