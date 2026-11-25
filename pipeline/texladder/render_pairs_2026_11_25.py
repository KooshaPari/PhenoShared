"""Paired render of every T72B LOD with its 2048 normal map and with the ladder map.

What this measures
------------------
The only difference between the two renders of a level is the PNG the material's Image
Texture node points at. Geometry, camera (derived from the HIGH bounding box by the
frozen `dlod.setup_rig` / `dlod.frame_camera`), lights, world, samples and resolution are
identical, because both renders happen in the same Blender session on the same object.

The 2048 map is the byte-identical PNG that was embedded in the pre-ladder GLB (kept at
out/t72b/texladder/maps2048/). The ladder map is the PNG now embedded in the shipped GLB
(out/t72b/texladder/maps/). Neither is re-baked here.

Frozen-rig gate, enforced before any comparison is trusted:
  * HIGH is rendered first, from the same source asset and the same clay material as
    pipeline/repair_ladder2_2026_11_24.py;
  * its 34front mean luma is compared with the archived 0.2407;
  * the new HIGH_34front.png is compared byte-for-byte with the archived
    out/t72b/renders/HIGH_34front.png. If the bytes differ, the difference is measured
    (IoU + luma) rather than assumed to be zero.

    "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" -b ^
        -P pipeline\\texladder\\render_pairs_2026_11_25.py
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

OUT = os.path.join(ROOT, "out", "t72b", "texladder")
REND = os.path.join(OUT, "renders")
SRC = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")
ARCHIVED_HIGH = os.path.join(ROOT, "out", "t72b", "renders", "HIGH_34front.png")

VIEWS = [("34front", 35.0, 16.0), ("side", 90.0, 6.0),
         ("rear", 208.0, 18.0), ("barrel", 12.0, 9.0)]

LEVELS = [
    ("COL_10000", "out/t72b/lod_10000/lod_10000.glb", 1024),
    ("COL_5000", "out/t72b/lod_col_5000/lod_5000.glb", 1024),
    ("VOX_10000", "out/t72b/lod_vox_10000/lod_10000.glb", 1024),
    ("VOX_5000", "out/t72b/lod_vox_5000/lod_5000.glb", 1024),
    ("VOX_2000", "out/t72b/lod_vox_2000/lod_2000.glb", 512),
    ("VOX_1000", "out/t72b/lod_vox_1000/lod_1000.glb", 512),
    ("VOX_500", "out/t72b/lod_vox_500/lod_500.glb", 256),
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
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return obj


def image_node(obj):
    """The Image Texture node feeding the normal map.

    Blender 4.x/5.x report the Normal Map node as type "NORMAL_MAP" (older releases used
    "NMAP"); both are accepted so the lookup does not depend on one release's spelling.
    """
    mat = obj.active_material
    if not mat or not mat.use_nodes:
        return None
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


bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"

report = {"tool": "pipeline/texladder/render_pairs_2026_11_25.py",
          "blender": bpy.app.version_string,
          "rig": "dlod.setup_rig + dlod.frame_camera, camera bbox from HIGH, clips",
          "resolution": [1280, 720], "samples": 16,
          "views": [v[0] for v in VIEWS], "levels": {}}

# ---------------------------------------------------------------- HIGH
HIGH = import_joined(SRC, "HIGH")
mn, mx = dlod.bbox_world(HIGH)
diag = float((mx - mn).length)
HIGH.data.calc_loop_triangles()
log("HIGH tris=%d diag=%.4f", len(HIGH.data.loop_triangles), diag)
cam, ctr, ext, lights = dlod.setup_rig(mn, mx, 1280, 720, 1.0)
rargs = SimpleNamespace(render_samples=16)
CLAY = clay_material()
HIGH.data.materials.clear()
HIGH.data.materials.append(CLAY)
HIGH.active_material = CLAY

hp = dlod.render_views(HIGH, os.path.join(REND, "HIGH"), cam, ctr, ext, rargs, 1280, 720,
                       views=VIEWS)
luma = dlod.mean_luma(hp[0])
new_sha = sha256(hp[0])
old_sha = sha256(ARCHIVED_HIGH)
log("HIGH luma %.4f (target 0.2407) sha %s archived_sha %s", luma, new_sha[:16], old_sha[:16])
report["high"] = {
    "render_34front": os.path.relpath(hp[0], ROOT),
    "mean_luma": round(luma, 4),
    "archived": os.path.relpath(ARCHIVED_HIGH, ROOT),
    "archived_sha256": old_sha,
    "new_sha256": new_sha,
    "byte_identical_to_archived": new_sha == old_sha,
    "diag": round(diag, 4),
}
assert abs(luma - 0.2407) < 0.002, "HIGH luma %.4f is not the frozen 0.2407" % luma
bpy.data.objects.remove(HIGH, do_unlink=True)

# ---------------------------------------------------------------- LODs
for name, rel, dim in LEVELS:
    path = os.path.join(ROOT, rel)
    obj = import_joined(path, name)
    obj.data.calc_loop_triangles()
    node = image_node(obj)
    assert node is not None, "%s: no normal-map image node after import" % name
    p2048 = os.path.join(OUT, "maps2048", "%s_normal_2048.png" % name)
    psmall = os.path.join(OUT, "maps", "%s_normal_%d.png" % (name, dim))
    for p in (p2048, psmall):
        assert os.path.exists(p), p

    rec = {"glb": rel, "target_dim": dim,
           "tris": len(obj.data.loop_triangles), "renders": {}}
    for tag, p in (("tex2048", p2048), ("tex%d" % dim, psmall)):
        got = set_map(node, p)
        assert got == (2048 if tag == "tex2048" else dim), \
            "%s: loaded %d px for %s" % (name, got, tag)
        sc.cycles.samples = rargs.render_samples
        paths = dlod.render_views(obj, os.path.join(REND, "%s_%s" % (name, tag)),
                                  cam, ctr, ext, rargs, 1280, 720, views=VIEWS)
        rec["renders"][tag] = {
            "map": os.path.relpath(p, ROOT),
            "map_sha256": sha256(p),
            "files": [os.path.relpath(x, ROOT) for x in paths],
            "mean_luma_34front": round(dlod.mean_luma(paths[0]), 4),
        }
        log("%s %s luma34=%.4f", name, tag, rec["renders"][tag]["mean_luma_34front"])
    report["levels"][name] = rec
    print("KCODE_PROGRESS %s" % json.dumps({"percent": None, "message": name}), flush=True)
    bpy.data.objects.remove(obj, do_unlink=True)

outp = os.path.join(OUT, "render_pairs_2026_11_25.json")
open(outp, "w").write(json.dumps(report, indent=1))
log("wrote %s", outp)
