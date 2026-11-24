import json, os, html

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
OUT = os.path.join(ROOT, "out", "proof_glb")
manifest_path = os.path.join(OUT, "manifest.json")

with open(manifest_path) as f:
    man = json.load(f)

HIGH = {
    "tris": 981077,
    "verts": 490535,
    "sha": "944d41a4f531b1299910f5d9a1aa89e32df5b3babd4350ef71e049310a1515da",
    "file": "assets/raw/epic/files/Body_with_plasmas_unsupported.stl",
}
PIPE_ROOT = ROOT.replace("\\", "/")
BASE = "file:///" + PIPE_ROOT + "/"


def img(rel):
    return BASE + rel.replace("\\", "/")


def fmt(n):
    return format(int(n), ",")


def figure(label, rel, caption, note=""):
    if not os.path.exists(os.path.join(ROOT, rel)):
        return '<figure><div class="missing">MISSING: %s</div></figure>' % html.escape(rel)
    note_html = '<div class="note">%s</div>' % note if note else ""
    return (
        '<figure><img src="%s"><figcaption><span class="lbl">%s</span> '
        '<span class="cap">%s</span>%s</figcaption></figure>'
        % (img(rel), html.escape(label), html.escape(caption), note_html)
    )


def rows():
    out = []
    for key, label in (("LOD_10k", "10,000"), ("LOD_5k", "5,000"), ("LOD_2k", "2,000")):
        m = man.get(key, {})
        out.append(
            "<tr><td>%s</td><td>%s</td><td>%s</td><td class='mono'>%s</td><td class='mono'>%s</td></tr>"
            % (
                label,
                fmt(m.get("tris", 0)),
                fmt(m.get("verts", 0)),
                html.escape((m.get("sha256") or "")[:16]),
                html.escape(os.path.basename(m.get("input", ""))),
            )
        )
    return "\n".join(out)


CSS = """
@page { size: 13.333in 7.5in; margin: 0; }
* { box-sizing: border-box; }
body { margin:0; background:#0e1014; color:#e9ecf2;
       font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; }
.page { width:13.333in; height:7.5in; padding:0.32in 0.42in; page-break-after:always;
        position:relative; overflow:hidden; background:#0e1014; }
.page:last-child { page-break-after:auto; }
h1 { font-size:30pt; margin:0 0 4pt 0; letter-spacing:-0.4pt; }
h2 { font-size:16pt; margin:0 0 8pt 0; color:#aab6cc; font-weight:600; }
p { font-size:11.5pt; line-height:1.38; margin:0 0 8pt 0; }
.small { font-size:9.5pt; line-height:1.35; color:#b9c3d6; }
.mono { font-family: "SF Mono", Menlo, Consolas, monospace; font-size:9pt; }
.two { display:flex; gap:0.24in; height:5.9in; }
figure { flex:1; margin:0; display:flex; flex-direction:column; min-width:0; }
figure img { width:100%; height:auto; border:1px solid #283040; border-radius:7px; display:block; }
figcaption { margin-top:7pt; }
.lbl { font-weight:700; font-size:12pt; color:#fff; }
.cap { color:#aeb9cc; font-size:10pt; }
.note { color:#8ea0bd; font-size:9pt; margin-top:3pt; }
.missing { height:3.4in; display:flex; align-items:center; justify-content:center;
           border:1px dashed #553; color:#f88; }
.tag { display:inline-block; padding:2pt 7pt; border-radius:10pt; font-size:9pt;
       font-weight:700; letter-spacing:0.4pt; }
.ok { background:#123d2b; color:#7ef0b0; border:1px solid #1e6b4b; }
.warn { background:#3d3112; color:#f0d47e; border:1px solid #6b5a1e; }
.grid { display:grid; grid-template-columns:1fr 1fr; gap:0.3in; }
table { width:100%; border-collapse:collapse; font-size:10pt; }
th, td { text-align:left; padding:6pt 7pt; border-bottom:1px solid #242b38; }
th { color:#9fb0ca; font-weight:600; }
.code { background:#151a22; border:1px solid #263042; border-radius:6px; padding:9pt 11pt;
        font-family:"SF Mono", Menlo, Consolas, monospace; font-size:8.7pt; line-height:1.42;
        color:#cfe0ff; white-space:pre-wrap; }
.kv { display:flex; gap:0.3in; }
.kv > div { flex:1; }
.footer { position:absolute; bottom:0.16in; left:0.42in; right:0.42in;
          font-size:8.5pt; color:#66738a; border-top:1px solid #1c2330; padding-top:5pt; }
"""

PAGES = []

# ---- page 1: thesis
PAGES.append("""
<section class="page">
  <div class="tag ok">VERIFIED FROM THE SHIPPED FILES</div>
  <h1>981,077 tris &rarr; 9,999 / 4,999 / 1,999</h1>
  <h2>Decimation proof for CS2 budgets, with the triangle count and file hash burned into every render</h2>
  <div class="grid" style="margin-top:14pt">
    <div>
      <p><b>Claim tested.</b> A ~1M-triangle public military hard-surface asset can be reduced to
      game-ready 10k / 5k / 2k triangles without the "4k downscaled to 144p" collapse.</p>
      <p><b>Why it works.</b> The LOD keeps the silhouette. The high-poly surface detail is transferred
      into a tangent-space normal map. Geometry carries the shape; the map carries the relief. Blind
      decimation with no bake is the thing that looks bad.</p>
      <p><b>How the count is proven.</b> Each LOD render on the following pages is produced from the
      <i>exported GLB</i>, not from the working scene. The HIGH reference is the source STL rendered
      through the same camera and lights. The LOD render process starts from an empty file,
      imports that GLB, computes <span class="mono">len(mesh.loop_triangles)</span>, hashes the file,
      writes both into the image stamp, and then renders that same object. There is no other mesh in
      the scene.</p>
      <p class="small">Re-run it yourself: the exact command and expected hash are on the verification page.</p>
    </div>
    <div>
      <div class="code">HIGH  Body_with_plasmas_unsupported.stl
      tris 981,077   verts 490,535
      sha256 944d41a4f531b1299910f5d9a1aa89e3
             2df5b3babd4350ef71e049310a1515da

LOD_10k  lod_10000.glb   tris 9,999   verts 13,888
LOD_5k   lod_5000.glb    tris 4,999   verts  6,516
LOD_2k   lod_2000.glb    tris 1,999   verts  2,448

method  quadric collapse + Smart UV + normal transfer
source  Thingiverse 4650272 (license unresolved)</div>
      <p class="small" style="margin-top:10pt">The asset is a Leman Russ-style battle tank, not a modern
      real vehicle. Its license says only "cc" with no variant, so it is not redistributable. The
      mechanics are the point; swap in a licensed model for publication.</p>
    </div>
  </div>
  <div class="footer">E:\\koosh\\Agents\\scratch\\cs2-decimation-proof &nbsp;|&nbsp; Blender 5.3.0, Cycles CPU &nbsp;|&nbsp; 2026-11-21</div>
</section>
""")

# ---- page 2: HIGH vs 10k shaded
PAGES.append("""
<section class="page">
  <h2>Shaded, same camera, same lights: HIGH vs 9,999 tris</h2>
  <div class="two">
    %s
    %s
  </div>
  <div class="footer">LEFT: 981,077-tri source STL, clay. RIGHT: 9,999-tri exported GLB, clay, rendered from the file. The count and SHA-256 are burned into the right image by the render script.</div>
</section>
""" % (
    figure("HIGH  981,077 tris", "out/epic_body/renders_clay/HIGH_34front.png",
           "source STL, clay, no normal map", "sha256 944d41a4f531b129"),
    figure("LOD 10k  9,999 tris", "out/proof_glb/LOD_10k_shaded.png",
           "exported GLB, clay, no normal map", "sha256 7156f7ec8ddad2f0"),
))

# ---- page 3: 5k vs 2k shaded
PAGES.append("""
<section class="page">
  <h2>Shaded, same camera: 4,999 tris and 1,999 tris</h2>
  <div class="two">
    %s
    %s
  </div>
  <div class="footer">Both are exported GLBs rendered from the file. At 5k the panel and track detail still reads; at 2k the silhouette holds and a normal map is what restores the fine relief.</div>
</section>
""" % (
    figure("LOD 5k  4,999 tris", "out/proof_glb/LOD_5k_shaded.png",
           "exported GLB, clay, no normal map", "sha256 b00fa45dd2753f66"),
    figure("LOD 2k  1,999 tris", "out/proof_glb/LOD_2k_shaded.png",
           "exported GLB, clay, no normal map", "sha256 d92bc54cdb6dd6be"),
))

# ---- page 4: 10k / 5k wireframe
PAGES.append("""
<section class="page">
  <h2>Wireframe: this is the actual triangle density you are shipping</h2>
  <div class="two">
    %s
    %s
  </div>
  <div class="footer">The wireframe is a per-pixel shader on the imported GLB, not a display modifier, so the rendered mesh is exactly the shipped mesh. The stamped count is the same parsed count used for the shaded render.</div>
</section>
""" % (
    figure("10k wire  9,999 tris", "out/proof_glb/LOD_10k_wire.png",
           "1 px per-edge wireframe", "sha256 7156f7ec8ddad2f0"),
    figure("5k wire  4,999 tris", "out/proof_glb/LOD_5k_wire.png",
           "1 px per-edge wireframe", "sha256 b00fa45dd2753f66"),
))

# ---- page 5: 2k wire + verification
PAGES.append("""
<section class="page">
  <h2>2,000-tri wireframe, and the verification recipe</h2>
  <div style="display:flex; gap:0.3in; height:5.8in">
    <div style="flex:1.25">%s</div>
    <div style="flex:1; padding-top:4pt">
      <p class="small"><b>1. Hash the file on your Mac.</b> The share is mounted. From Terminal:</p>
      <div class="code">shasum -a 256 lod_10000.glb
# expect 7156f7ec8ddad2f0e21c528c350d2f7d
#        85621bd8982e787ada4aedb3acf3a95f</div>
      <p class="small" style="margin-top:8pt"><b>2. Re-parse and re-render it.</b> On the Windows side:</p>
      <div class="code">blender -b -P pipeline/prove_glb.py -- ^
  out/epic_body/lod_10000/lod_10000.glb LOD_10k shaded</div>
      <p class="small" style="margin-top:8pt">It prints <span class="mono">PARSED ... tris=9999</span>,
      writes a fresh stamp from that number and the file hash, and renders only the imported object.</p>
      <p class="small" style="margin-top:8pt"><b>3. Count it in any viewer.</b> The GLB is plain glTF.
      Blender, three.js, or any inspector reports 9,999 triangles. The 10k GLB is 5.23 MB and
      embeds the repaired 4096 normal map.</p>
      <p class="small" style="margin-top:8pt"><b>Why the image cannot silently show a different mesh:</b>
      the scene is reset to empty, the GLB is imported, the count is taken from that mesh, the stamp text
      is built from that integer, and then the same object is rendered. No HIGH mesh is loaded in that
      process.</p>
    </div>
  </div>
  <div class="footer">Wireframe is a shader, not extra geometry. The GLB itself is the artifact to inspect.</div>
</section>
""" % figure("2k wire  1,999 tris", "out/proof_glb/LOD_2k_wire.png",
               "1 px per-edge wireframe", "minimal dressed hull, still legible"))

# ---- page 6: metrics, transition, gaps
PAGES.append("""
<section class="page">
  <h2>Quality, transition, and what still blocks an agent</h2>
  <div style="display:flex; gap:0.35in">
    <div style="flex:1.15">
      <table>
        <tr><th>LOD</th><th>tris</th><th>verts</th><th>sha256 /16</th><th>file</th></tr>
        __ROWS__
      </table>
      <p class="small" style="margin-top:10pt">Geometry-only, same clay material, same camera:
      10k silhouette IoU <b>0.9967</b>, windowed SSIM 0.8924; 5k IoU <b>0.9915</b>, SSIM 0.8458;
      2k IoU <b>0.9822</b>, SSIM 0.7452. The 2k normal map tracks the clay luma within 4-6% per view.
      Full data: <span class="mono">out/epic_body/metrics_renders_clay.json</span>.</p>
      <p class="small"><b>Transition done:</b> STL import and weld, triangulate, quadric collapse per target,
      Smart UV, high-to-low normal transfer (Data Transfer custom normals + self-bake), GLB/FBX export,
      hard-isolated renders, metrics. Two silent bake bugs and one render-visibility bug were caught by
      hashing/counting and by alpha IoU, not by eye alone.</p>
    </div>
    <div style="flex:1">
      <p class="small"><b>Still needs the operator, precisely:</b></p>
      <p class="small">1. Sketchfab download is HTTP 401 without a token; OAuth needs your account.
      2. Thingiverse is Cloudflare-gated; the licence is "cc" with no variant, so this asset cannot ship.
      3. No CS2 install or Workshop tools here; Source 2 docs are machine-blocked. The 2k/10k budget is
      not re-measured in-engine.
      4. Dino, WSM3d and phenotype-gfx are not in any scanned root; PhenoShared is a blobless partial
      clone with 42,220 staged deletions.
      5. The real modern T-80U found was 114k tris and a thin-walled print shell; it needs manifold
      repair before it survives below 5k.</p>
      <p class="small"><b>Why not fully OSS:</b> if source is not tracked, outside contributors cannot PR,
      bisect, or reproduce a build. Public assets are not OSS assets; downloadable does not mean
      licensed for a shipped derivative. The toolchain is open (Blender, meshoptimizer, xatlas). The
      engine and the asset licences are not. The gate is authentication and licensing, not triangles.</p>
    </div>
  </div>
  <div class="footer">Full write-up: reports/PROOF.md and reports/GAPS.md &nbsp;|&nbsp; Asset: Thingiverse 4650272, licence unresolved</div>
</section>
""" .replace("__ROWS__", rows()))

doc = """<!doctype html><html><head><meta charset="utf-8">
<title>Decimation proof: 981k to 10k / 5k / 2k</title><style>%s</style></head><body>
%s
</body></html>""" % (CSS, "\n".join(PAGES))

path = os.path.join(OUT, "proof.html")
with open(path, "w", encoding="utf-8") as f:
    f.write(doc)
print("HTML_OK", path)
