"""Inspect the JSON layer of every shipped T72B GLB.

Reports images (name, mime, dimensions read from the PNG header, bytes, sha256),
textures, materials, and the bufferView/accessor layout, so a texture swap can be
planned without guessing. Read-only.

Run from the repo root:
    python pipeline/texladder/inspect_glb.py
"""
import glob
import hashlib
import json
import os
import struct
import sys

LEVELS = [
    ("COL_10000", "out/t72b/lod_10000/lod_10000.glb"),
    ("COL_5000", "out/t72b/lod_col_5000/lod_5000.glb"),
    ("VOX_10000", "out/t72b/lod_vox_10000/lod_10000.glb"),
    ("VOX_5000", "out/t72b/lod_vox_5000/lod_5000.glb"),
    ("VOX_2000", "out/t72b/lod_vox_2000/lod_2000.glb"),
    ("VOX_1000", "out/t72b/lod_vox_1000/lod_1000.glb"),
    ("VOX_500", "out/t72b/lod_vox_500/lod_500.glb"),
    ("GLTFPACK_10000", "out/t72b/gltfpack/t72b_10k.glb"),
]


def read_glb(path):
    b = open(path, "rb").read()
    magic, ver, length = struct.unpack_from("<III", b, 0)
    assert magic == 0x46546C67, "not a GLB"
    off = 12
    chunks = []
    while off < length:
        clen, ctype = struct.unpack_from("<II", b, off)
        off += 8
        chunks.append((ctype, b[off:off + clen]))
        off += clen
    js = json.loads(chunks[0][1].decode("utf8"))
    binc = chunks[1][1] if len(chunks) > 1 else b""
    return b, js, binc


def png_dims(data):
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    w, h = struct.unpack_from(">II", data, 16)
    bitdepth = data[24]
    colortype = data[25]
    return w, h, bitdepth, colortype


def main():
    print("%-15s %10s %6s %-16s %14s %10s %-8s" % (
        "level", "glb_bytes", "imgs", "image_name", "image_bytes", "textures", "png"))
    for name, rel in LEVELS:
        path = os.path.join(".", rel)
        raw, js, binc = read_glb(path)
        imgs = js.get("images", [])
        out = []
        for im in imgs:
            bv = js["bufferViews"][im["bufferView"]]
            s = bv.get("byteOffset", 0)
            data = binc[s:s + bv["byteLength"]]
            dims = png_dims(data)
            out.append((im.get("name"), im.get("mimeType"), len(data), dims,
                        hashlib.sha256(data).hexdigest()[:16]))
        print("%-15s %10d %6d %-16s %14s %10s %-8s" % (
            name, len(raw), len(imgs), out[0][0] if out else "-",
            out[0][2] if out else 0, len(js.get("textures", [])),
            ("%dx%d/ct%d" % (out[0][3][0], out[0][3][1], out[0][3][3])) if out and out[0][3] else "-"))
        for o in out:
            print("      image name=%r mime=%s bytes=%d dims=%s sha=%s" % o)
        for i, m in enumerate(js.get("materials", [])):
            pbr = m.get("pbrMetallicRoughness", {})
            print("      material[%d] name=%r baseColorFactor=%s baseColorTexture=%s "
                  "metallic=%s roughness=%s normalTexture=%s occlusionTexture=%s "
                  "emissiveTexture=%s" % (
                      i, m.get("name"), pbr.get("baseColorFactor"),
                      pbr.get("baseColorTexture"), pbr.get("metallicFactor"),
                      pbr.get("roughnessFactor"), m.get("normalTexture"),
                      m.get("occlusionTexture"), m.get("emissiveTexture")))
        print("      bufferViews=%d accessors=%d buffers=%d extensionsUsed=%s" % (
            len(js.get("bufferViews", [])), len(js.get("accessors", [])),
            len(js.get("buffers", [])), js.get("extensionsUsed")))
        # where does the image bufferView sit, and what is after it?
        for i, bv in enumerate(js.get("bufferViews", [])):
            tgt = bv.get("target")
            print("      bv[%d] off=%d len=%d target=%s" % (
                i, bv.get("byteOffset", 0), bv["byteLength"], tgt))
    print("\nSource asset:")
    src = "assets/sketchfab/t72b_tank_only.glb"
    raw, js, binc = read_glb(src)
    print("t72b_tank_only.glb bytes=%d images=%d textures=%d materials=%d" % (
        len(raw), len(js.get("images", [])), len(js.get("textures", [])),
        len(js.get("materials", []))))
    for im in js.get("images", []):
        bv = js["bufferViews"][im["bufferView"]]
        data = binc[bv.get("byteOffset", 0):bv.get("byteOffset", 0) + bv["byteLength"]]
        print("   image name=%r mime=%s bytes=%d sha=%s" % (
            im.get("name"), im.get("mimeType"), len(data),
            hashlib.sha256(data).hexdigest()[:16]))
    for i, m in enumerate(js.get("materials", [])):
        pbr = m.get("pbrMetallicRoughness", {})
        print("   material[%d] name=%r baseColorTexture=%s metallicRoughnessTexture=%s "
              "normalTexture=%s occlusionTexture=%s" % (
                  i, m.get("name"), pbr.get("baseColorTexture"),
                  pbr.get("metallicRoughnessTexture"), m.get("normalTexture"),
                  m.get("occlusionTexture")))


if __name__ == "__main__":
    main()
