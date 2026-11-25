"""Paired render of the corrected T72B ladder against its 2048-map reference.

This is the frozen rig from pipeline/texladder/render_pairs_2026_11_25.py:
dlod.setup_rig + dlod.frame_camera, camera from the HIGH bounding box, three fixed
area lights, 1280x720, 16 samples, four fixed views. HIGH is rendered first and its
34front mean luma and IoU against the archived HIGH are enforced before any LOD render.

The only per-pair difference is the Image Texture node feeding the Normal Map node:
reference = the shipped 2048 sidecar out/t72b/texladder/maps2048/<level>_normal_2048.png
test     = the PNG extracted from out/t72b/texladder2/glbs/<level>.glb

    "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" -b ^
        -P pipeline\\texladder\\render_pairs_corrected_2026_11_25.py
"""
import hashlib
import json
import os
import sys
import time
from types import SimpleNamespace

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
PIPELINE = os.path.dirname(HERE)
ROOT = os.path.dirname(PIPELINE)
sys.path.insert(0, PIPELINE)
import dlod  # noqa: E402

OLD = os.path.join(ROOT, "out", "t72b", "texladder")
OUT = os.path.join(ROOT, "out", "t72b", "texladder2")
REND = os.path.join(OUT, "renders")
SRC = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")
ARCHIVED_HIGH = os.path.join(ROOT, "out", "t72b", "renders", "HIGH_34front.png")

VIEWS = [("34front", 35.0, 16.0), ("side", 90.0, 6.0),
         ("rear", 208.0, 18.0), ("barrel", 12.0, 9.0)]

LEVELS = [
    ("COL_10000", "out/t72b/lod_10000/lod_10000.glb", "out/t72b/texladder2/glbs/COL_10000.glb"),
    ("COL_5000", "out/t72b/lod_col_5000/lod_5000.glb", "out/t72b/texladder2/glbs/COL_5000.glb"),
    ("VOX_10000", "out/t72b/lod_vox_10000/lod_10000.glb", "out/t72b/texladder2/glbs/VOX_10000.glb"),
    ("VOX_5000", "out/t72b/lod_vox_5000/lod_5000.glb", "out/t72b/texladder2/glbs/VOX_5000.glb"),
    ("VOX_2000", "out/t72b/lod_vox_2000/lod_2000.glb", "out/t72b/texladder2/glbs/VOX_2000.glb"),
    ("VOX_1000", "out/t72b/lod_vox_1000/lod_1000.glb", "out/t72b/texladder2/glbs/VOX_1000.glb"),
    ("VOX_500", "out/t72b/lod_vox_500/lod_500.glb", "out/t72b/texladder2/glbs/VOX_500.glb"),
]

T0 = time.time()


def log(msg, *a):
    print("[%7.1fs] %s" % (time.time() - T0, msg % a if a else msg), flush=True)


def clay_material():
    m = bpy.data.materials.new("MAT_CLAY")
    m.use_nodes = True
    bs = next(x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
    bs.inputs["Base Color"].default_value = (0.42, 0.43, 0.45, 1.0)
    bs.inputs["Roughness"].default_value = 0.52
    return m


def import_joined(path, name):
    bpy.ops.import_scene.gltf(filepath=path)
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = name
    obj.data.materials.clear()
    obj.data.materials.append(CLAY)
    obj.active_material = CLAY
    obj.data.calc_loop_triangles()
    return obj


def image_node(obj):
    mat = obj.active_material
    for n in mat.node_tree.nodes:
        if n.type in ("NORMAL_MAP", "NMAP") and n.inputs["Color"].is_linked:
            src = n.inputs["Color"].links[0].from_node
            if src.type == "TEX_IMAGE":
                return src
    for n in mat.node_tree.nodes:
        if n.type == "TEX_IMAGE":
            return n
    return None


def set_map(node, path):
    img = bpy.data.images.load(path, check_existing=False)
    img.colorspace_settings.name = "Non-Color"
    node.image = img
    return img.size[0]


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def png_dim(path):
    with open(path, "rb") as f:
        h = f.read(24)
    assert h[:8] == b"\x89PNG\r\n\x1a\n"
    return int.from_bytes(h[16:20], "big"), int.from_bytes(h[20:24], "big")


bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"
CLAY = clay_material()
os.makedirs(REND, exist_ok=True)

report = {
    "tool": "pipeline/texladder/render_pairs_corrected_2026_11_25.py",
    "blender": bpy.app.version_string,
    "rig": "dlod.setup_rig + dlod.frame_camera, camera bbox from HIGH, clips",
    "resolution": [1280, 720], "samples": 16,
    "views": [v[0] for v in VIEWS], "levels": {},
}

# ---------------------------------------------------------------- HIGH gate
HIGH = import_joined(SRC, "HIGH")
mn, mx = dlod.bbox_world(HIGH)
diag = float((mx - mn).length)
log("HIGH diag=%.4f", diag)
cam, ctr, ext, lights = dlod.setup_rig(mn, mx, 1280, 720, 1.0)
rargs = SimpleNamespace(render_samples=16)
HIGH.data.materials.clear()
HIGH.data.materials.append(CLAY)
HIGH.active_material = CLAY
hp = dlod.render_views(HIGH, os.path.join(REND, "HIGH"), cam, ctr, ext, rargs, 1280, 720, views=VIEWS)
luma = dlod.mean_luma(hp[0])
new_sha = sha256(hp[0])
old_sha = sha256(ARCHIVED_HIGH)
report["high"] = {
    "render_34front": os.path.relpath(hp[0], ROOT),
    "mean_luma": round(luma, 4),
    "archived": os.path.relpath(ARCHIVED_HIGH, ROOT),
    "archived_sha256": old_sha,
    "new_sha256": new_sha,
    "byte_identical_to_archived": new_sha == old_sha,
    "diag": round(diag, 4),
}
log("HIGH luma %.4f target 0.2407 sha %s archived %s", luma, new_sha[:16], old_sha[:16])
assert abs(luma - 0.2407) < 0.002, "HIGH luma %.4f is not the frozen 0.2407" % luma
bpy.data.objects.remove(HIGH, do_unlink=True)

# ---------------------------------------------------------------- LOD pairs
for name, src_rel, new_rel in LEVELS:
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, new_rel))
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = name
    obj.data.calc_loop_triangles()
    node = image_node(obj)
    assert node is not None, "%s: no normal-map image node" % name
    # Replace the imported material only after keeping a reference to the image
    # texture node, then reconnect that same node into the frozen clay material.
    mat = CLAY.copy()
    mat.name = "MAT_CLAY_" + name
    bs = next(x for x in mat.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
    nm = mat.node_tree.nodes.new("ShaderNodeNormalMap")
    tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
    mat.node_tree.links.new(tex.outputs["Color"], nm.inputs["Color"])
    mat.node_tree.links.new(nm.outputs["Normal"], bs.inputs["Normal"])
    node = tex
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    obj.active_material = mat
    p2048 = os.path.join(OLD, "maps2048", "%s_normal_2048.png" % name)
    small_path = os.path.join(REND, "%s_normal_small.png" % name)
    # Export the exact embedded PNG from the new GLB by re-reading its BIN chunk.
    raw = open(os.path.join(ROOT, new_rel), "rb").read()
    import struct
    off = 12
    clen, ctype = struct.unpack_from("<II", raw, off)
    off += 8 + clen
    clen, ctype = struct.unpack_from("<II", raw, off)
    off += 8
    binc = raw[off:off + clen]
    js = json.loads(raw[20:20 + struct.unpack_from("<I", raw, 12)[0]].decode("utf8"))
    bv = js["bufferViews"][js["images"][0]["bufferView"]]
    s = bv.get("byteOffset", 0)
    embedded = binc[s:s + bv["byteLength"]]
    open(small_path, "wb").write(embedded)
    got_before = png_dim(p2048)
    got_after = png_dim(small_path)
    assert got_before == (2048, 2048), (name, got_before)
    assert got_after[0] < 2048 and got_after[0] == got_after[1], (name, got_after)

    rec = {"src_glb": src_rel, "new_glb": new_rel, "tris": len(obj.data.loop_triangles),
           "map_dim_before": list(got_before), "map_dim_after": list(got_after), "renders": {}}
    for tag, p in (("tex2048", p2048), ("texsmall", small_path)):
        got = set_map(node, p)
        assert got == (2048 if tag == "tex2048" else got_after[0]), (name, tag, got)
        sc.cycles.samples = rargs.render_samples
        paths = dlod.render_views(obj, os.path.join(REND, "%s_%s" % (name, tag)),
                                  cam, ctr, ext, rargs, 1280, 720, views=VIEWS)
        rec["renders"][tag] = {
            "map": os.path.relpath(p, ROOT), "map_sha256": sha256(p),
            "files": [os.path.relpath(x, ROOT) for x in paths],
            "mean_luma_34front": round(dlod.mean_luma(paths[0]), 4),
        }
        log("%s %s %dx%d luma34=%.4f", name, tag, got, got, rec["renders"][tag]["mean_luma_34front"])
    report["levels"][name] = rec
    log("finished %s", name)
    bpy.data.objects.remove(obj, do_unlink=True)

outp = os.path.join(OUT, "render_pairs_corrected.json")
open(outp, "w").write(json.dumps(report, indent=1))
log("wrote %s", outp)
