import os
import sys

sys.path.insert(0, os.path.join(os.getcwd(), "pipeline", "texladder"))
import inspect_glb as g

print("%-15s %10s %10s %9s %10s %7s" % (
    "level", "glb_bytes", "image_bytes", "tex_pct", "normal_dim", "imgs"))
for name, rel in g.LEVELS:
    raw, js, binc = g.read_glb(rel)
    imgs = js.get("images", [])
    normal_index = None
    for material in js.get("materials", []):
        nt = material.get("normalTexture")
        if isinstance(nt, dict) and "index" in nt:
            normal_index = nt["index"]
            break
    source_index = None
    if normal_index is not None and normal_index < len(js.get("textures", [])):
        source_index = js["textures"][normal_index].get("source")
    normal_bytes = 0
    normal_dims = "-"
    if source_index is not None and source_index < len(imgs):
        im = imgs[source_index]
        if "bufferView" in im:
            bv = js["bufferViews"][im["bufferView"]]
            offset = bv.get("byteOffset", 0)
            data = binc[offset:offset + bv["byteLength"]]
            normal_bytes = len(data)
            dims = g.png_dims(data)
            if dims:
                normal_dims = "%dx%d" % (dims[0], dims[1])
            else:
                normal_dims = im.get("mimeType") or "nonpng"
    image_bytes = sum(
        js["bufferViews"][im["bufferView"]]["byteLength"]
        for im in imgs if "bufferView" in im
    )
    pct = 100.0 * image_bytes / len(raw) if raw else 0.0
    print("%-15s %10d %10d %8.3f%% %10s %7d" % (
        name, len(raw), image_bytes, pct, normal_dims, len(imgs)))
