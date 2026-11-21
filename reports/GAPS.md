# Where an agent is blocked, and why this is not fully OSS

This is the short version of `reports/oss.md` and `reports/recon.md`, scoped to the
decimation task.

## 1. Acquisition is authenticated even when discovery is not

- Sketchfab search: anonymous, works. `GET /v3/search?type=models&q=tank&downloadable=true`
  returns name, uid, licence, face count.
- Sketchfab download: `GET /v3/models/{uid}/download` is declared `security: Token`.
  Without a token it returns **HTTP 401**:
  `{"detail":"Authentication credentials were not provided."}`
- OAuth needs an app registration and a user consent screen. The token is a human-owned
  secret. An agent cannot acquire the exact 500k+ Sketchfab models without the operator.
- Download URLs are temporary (example `expires` 300 s), so a batch job also needs to
  fetch and consume immediately.

**Human required:** scoped token or OAuth approval.

## 2. The licence is the harder gate than the triangle count

The same 144-model sample:

- CC-BY 119, CC-BY-NC 15, Free Standard 4, CC-BY-NC-ND 2, CC-BY-NC-SA 2, CC0 2.
- Only **8 / 144** were >= 500k tris.
- Median was **25,983 tris**; p25 was 9,632.

So "public models are 500k-1.5M" is false as a class statement. And among the few that
are 500k+, several licences forbid the derivative or the shipped use. The model used
here says only "cc", with no variant, and its page is Cloudflare-gated.

**Human required:** a licence decision, not a technical one.

## 3. The cited repositories are not agent-usable

- **Dino**: not present in any of the four scanned roots.
- **WSM3d**: not present.
- **phenotype-gfx**: not present.
- **PhenoShared**: present only as `audit/source-20261109`, a blobless partial clone
  with **42,220 staged deletions**. Grep there produces false negatives. It is not a
  working checkout.
- Remote check for Dino/WSM3d/phenotype-gfx was not completed; `gh` state was not
  verified in the time box.

Consequence: the "learned/done/impl" mechanics could not be reused or audited. The
pipeline was rebuilt from Blender + numpy/Pillow.

**Human required:** a clean clone or live repo access.

## 4. Source 2 is closed and its docs are machine-blocked

- `developer.valvesoftware.com` serves an Anubis proof-of-work challenge to non-browser
  clients (redirect to `/.within.website/`).
- Valve does not publish Source 2 documentation or code; the Source 2 Viewer maintainers
  say so explicitly.
- No CS2 install or workshop tools exist on this host, so the 2k/10k budget could not be
  re-measured in-engine.

**Human required:** mirrored/offline docs, or a machine with CS2 and a headless
`validate-asset` command.

## 5. "Finicky" is real, but it is visual QA, not impossibility

- The decimation itself is deterministic and worked: 981,077 -> 9,999 tris in one pass,
  0 errors, 306 s.
- The **normal-map bake** produced a valid-looking map but the tangent-space render
  shades dark and faceted. Diagnosing that needs an eye on an A/B image. This is exactly
  the part that is still human-in-the-loop today.
- It does **not** support "500k -> 2k will look terrible". At 10k the clay render is
  visually near-identical (SSIM 0.991, IoU 0.996), and 10k is inside CS2's stated max.

**Human required:** visual acceptance, or a golden-image rubric the agent can score.

## 6. Environment friction that should not exist

- No 7-Zip/unrar: a RAR5 archive could not be opened until a portable 7-Zip was fetched.
- E: scratch I/O is very slow: importing numpy + Pillow took ~100 s, which makes every
  metrics pass feel hung.
- OpenAI worker quota was capped; MiniMax and OpenCode Go routes were unauthenticated;
  the swarm coordinator channel dropped mid-run (`Not in a swarm`). Work had to continue
  inline. This is an ops gap, not a 3D gap.

## Why "the whole mod is open source" is not the same as OSS

If the GitHub repo is README-only and the source is in releases or untracked:

- an outside contributor cannot open a PR against the real code;
- cannot bisect a regression;
- cannot reproduce a build from a tagged commit;
- cannot merge a fork without maintaining a private patch set;
- cannot run CI on a change.

That is **source-available at best**. Open source requires the source in version
control, a build that works from a clean clone, a licence, and a way to contribute.

Public assets are a separate problem: "downloadable" does not mean "licensed for
modification and redistribution". The asset used here is literally "cc" with no variant.

The toolchain is genuinely open (Blender GPL, meshoptimizer/xatlas MIT, trimesh MIT,
numpy/Pillow BSD-ish). The target engine and the asset licences are not.

## Minimum changes that would let an agent do this end to end

1. Track source in git with a build script, CI, tags, and LICENSE per component.
2. Ship an asset manifest: URL, SPDX licence, SHA-256, triangle count, author.
3. Issue scoped API credentials to the agent for asset sources (not a browser session).
4. Mirror the engine docs offline and expose `validate-asset` headlessly (tri counts,
   LOD chain, material limits, exit code).
5. Provide a golden model and expected metrics for regression, plus a visual rubric so
   the agent can produce A/B sheets and a human only signs off.

## 7. What actually failed during this run (2026-11-21)

These are observed events, not theory.

- **Worker routing.** All four `gpt-6-luna` agents died immediately with
  `usage_limit_reached`. `MiniMax-M3.1-Flash` and the OpenCode Go free models were in the
  route list but not authenticated for spawning (`OpenAI-compatible credentials not
  available`). The only working route was the coordinator's inherited
  `deepseek-v4.1-flash`.
- **Swarm channel.** Mid-run the coordinator lost swarm membership (`Not in a swarm` /
  `Session ... is not in the same swarm as requester ...`), so workers could no longer be
  messaged and no new workers could be spawned. The pipeline and normal-map work had to
  be finished inline.
- **Asset gates.** Sketchfab search is anonymous; download is HTTP 401 without a token.
  Thingiverse pages are Cloudflare-gated to headless clients. The T-80U companion RAR
  (RAR5) would not open even with 7-Zip 26.04, so a 500k+ modern vehicle could not be
  extracted.
- **Missing archive tool.** No 7-Zip/unrar existed initially. Portable 7-Zip 26.04 was
  fetched into `tools/`. This should be provisioned, not discovered.
- **Scratch I/O.** The `E:` venv took roughly 100 s to import numpy/Pillow, which made
  every metrics pass look hung until metrics were moved into Blender's embedded Python.
- **Blender traps that required verification.** A packed bake image saves the original
  sentinel, not the bake; reassigning an image colorspace after writing pixels zeroes it;
  cage selected-to-active produced sideways normals on a coarse LOD; and `hide_render`
  toggles did not invalidate Cycles between LOD renders. Each bug produced a plausible
  artifact that was wrong. Only an alpha/IoU check and a physically isolated re-render
  caught them.
- **Target engine.** No CS2 install or Workshop tools on this host.
  `developer.valvesoftware.com` serves an Anubis proof-of-work challenge to non-browser
  clients.
- **Cited repos.** `Dino`, `WSM3d`, `phenotype-gfx`: not present in any scanned root.
  `PhenoShared`: only `audit/source-20261109`, a blobless partial clone with 42,220
  staged deletions. No usable code inventory. `gh` remote search was not completed.

## 8. Minimum changes to let an agent do this without the operator

1. Clean, complete git clones of the cited repos, with source actually tracked.
2. Scoped asset API credentials (Sketchfab/Thingiverse) in a store the agent can read,
   not a browser session.
3. A CC0/CC-BY 500k+ modern military asset checked in as a fixture with SPDX, SHA-256,
   triangle count and a render.
4. A headless engine validator: triangle/LOD/material limits, exit code, no GUI.
5. 7-Zip/unrar and a fast scratch volume provisioned up front.
6. A golden model + expected metrics + a visual rubric, so a human signs off only at the
   end instead of catching silent bake failures.

