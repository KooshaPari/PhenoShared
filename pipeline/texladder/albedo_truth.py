"""Establish the albedo truth from the artifacts.

1. Dump every reference that could point at a texture in the source asset, including
   extension objects, so "material has no baseColorTexture" is proven and not assumed.
2. Extract the source's two embedded images to disk and measure their statistics so the
   question "is one of them an albedo" is answered by pixels, not by names.
3. List every image file on disk in the work root whose name suggests albedo/diffuse/base
   colour / AO, so "no albedo bake exists" is a search result, not an impression.

Read-only except for the extraction under out/t72b/texladder/source/.

    python pipeline/texladder/albedo_truth.py
"""
import glob
import hashlib
import io
import json
import os
import struct

from PIL import Image
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "out", "t72b", "texladder")
SRC = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")


def read_glb(path):
    b = open(path, "rb").read()
    magic, ver, length = struct.unpack_from("<III", b, 0)
    off = 12
    chunks = []
    while off < length:
        clen, ctype = struct.unpack_from("<II", b, off)
        off += 8
        chunks.append((ctype, b[off:off + clen]))
        off += clen
    return json.loads(chunks[0][1].decode("utf8")), (chunks[1][1] if len(chunks) > 1 else b"")


def find_texture_refs(node, path=""):
    """Every dict key whose name ends in Texture, plus extension blocks."""
    hits = []
    if isinstance(node, dict):
        for k, v in node.items():
            p = path + "/" + k
            if k.endswith("Texture") or k in ("textures", "images", "samplers"):
                hits.append((p, v if not isinstance(v, (dict, list)) else json.dumps(v)[:200]))
            hits.extend(find_texture_refs(v, p))
    elif isinstance(node, list):
        for i, v in enumerate(node):
            hits.extend(find_texture_refs(v, path + "[%d]" % i))
    return hits


def stats(name, data):
    im = Image.open(io.BytesIO(data))
    im = im.convert("RGB")
    a = np.asarray(im).astype(np.float64) / 255.0
    # normal-map test: dominant blue, near-neutral red/green, unit-ish vectors
    n = a * 2.0 - 1.0
    length = np.linalg.norm(n, axis=2)
    print("  %-10s %s %dx%d  mean RGB=(%.3f, %.3f, %.3f)  std=(%.3f, %.3f, %.3f)  "
          "mean|v| where B>0.5: %.3f  frac(B>0.5): %.3f" % (
              name, im.mode, im.size[0], im.size[1],
              a[..., 0].mean(), a[..., 1].mean(), a[..., 2].mean(),
              a[..., 0].std(), a[..., 1].std(), a[..., 2].std(),
              length[a[..., 2] > 0.5].mean() if (a[..., 2] > 0.5).any() else float("nan"),
              (a[..., 2] > 0.5).mean()))
    return a


def main():
    os.makedirs(os.path.join(OUT, "source"), exist_ok=True)
    print("=== 1. source asset material/texture reference graph ===")
    js, binc = read_glb(SRC)
    print("images:", len(js.get("images", [])), "textures:", len(js.get("textures", [])),
          "samplers:", len(js.get("samplers", [])), "materials:", len(js.get("materials", [])))
    print("textures[]:", json.dumps(js.get("textures", [])))
    print("images[]:", json.dumps(js.get("images", [])))
    for i, m in enumerate(js.get("materials", [])):
        print("material[%d] = %s" % (i, json.dumps(m)))
    refs = find_texture_refs(js.get("materials", []), "/materials")
    print("texture-shaped keys reachable from materials:", len(refs))
    for p, v in refs:
        print("   ", p, "=", v)
    # any texture referenced from anywhere in the document?
    used = set(json.dumps(js.get("meshes", [])))
    print("materials mentioned in meshes JSON:",
          [m.get("material") for m in js["meshes"][0]["primitives"]] if js.get("meshes") else None)

    print("\n=== 2. source embedded images, decoded ===")
    rec = {}
    for i, im in enumerate(js.get("images", [])):
        bv = js["bufferViews"][im["bufferView"]]
        data = binc[bv.get("byteOffset", 0):bv.get("byteOffset", 0) + bv["byteLength"]]
        ext = ".jpg" if im.get("mimeType") == "image/jpeg" else ".png"
        name = "source_%s_%d%s" % (im.get("name", "image"), i, ext)
        path = os.path.join(OUT, "source", name)
        open(path, "wb").write(data)
        print(" wrote", os.path.relpath(path, ROOT), len(data), "bytes sha256",
              hashlib.sha256(data).hexdigest())
        rec[name] = stats(im.get("name", "image%d" % i), data)
        print("     normal-map verdict: %s" % (
            "plausible tangent-space normal" if rec[name][..., 2].mean() > 0.7 and
            abs(rec[name][..., 0].mean() - 0.5) < 0.12 and
            abs(rec[name][..., 1].mean() - 0.5) < 0.12 else
            "NOT a normal map (blue channel is not dominant/near-neutral)"))

    print("\n=== 3. image files on disk with albedo-shaped names ===")
    pats = ["*albedo*", "*diffuse*", "*basecolor*", "*base_color*", "*base-colour*",
            "*_albedo.*", "*_diffuse.*", "*_base*", "*AO*", "*_ao.*", "*occlusion*"]
    seen = set()
    for pat in pats:
        for p in glob.glob(os.path.join(ROOT, "**", pat), recursive=True):
            if "node_modules" in p or ".git" in p:
                continue
            if p in seen:
                continue
            seen.add(p)
            print("  %-70s %9d bytes" % (os.path.relpath(p, ROOT), os.path.getsize(p)))
    if not seen:
        print("  none")

    print("\n=== 4. every texture file the pipeline ever wrote into out/ ===")
    for p in sorted(glob.glob(os.path.join(ROOT, "out", "**", "tex", "*"), recursive=True)):
        print("  %-70s %9d bytes" % (os.path.relpath(p, ROOT), os.path.getsize(p)))


if __name__ == "__main__":
    main()
