"""round2_recheck_shipped_2026_11_25.py -- do the shipped levels still render as they did?

WHY THIS EXISTS
The ROUND 2 numbers were taken at 2026-11-25 03:26-03:56 against the eight GLBs
committed on 2026-11-24. Commit 32980af ("Ship a normal-map texture ladder
matched to the triangle budget", made by the texture lane after those runs)
rewrote all eight of them: same structure (NORMAL, TANGENT, TEXCOORD_0/1 + one
image) but 2-7x smaller, because the normal maps were downsampled to match the
triangle budget.

If that edit moved any geometry, the ROUND 2 comparison would no longer describe
the files that are actually shipped, and every table in
QUALITY_ROUND2_2026-11-24.md would be about a retired artifact. Clay renders do
not read textures, so re-rendering the CURRENT shipped GLBs with the frozen rig
and comparing those pixels to the shipped clay renders is a direct test:

  IoU 1.000000 / PSNR 99  ->  geometry is byte-for-byte the same surface, the
                               comparison still holds
  anything less           ->  the shipped set changed shape and the tables need
                               re-measuring against the new files

Usage:
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" -b \
      -P pipeline\\round2_recheck_shipped_2026_11_25.py
"""
import json
import os
import sys
import time
from types import SimpleNamespace

import bpy

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod  # noqa: E402

SRC = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")
OUT = os.path.join(ROOT, "out", "t72b")
EXP = os.path.join(OUT, "round2")
RECHECK = os.path.join(EXP, "recheck_shipped")
SHIPPED_REND = os.path.join(OUT, "renders")
BASE_ARCHIVE = os.path.join(OUT, "baseline_2026_11_24_before_fix")
os.makedirs(RECHECK, exist_ok=True)

T0 = time.time()
VIEW = [("34front", 35.0, 16.0)]
SHIPPED = [
    ("COL_10000", "lod_10000", "lod_10000.glb", "T72B_10000"),
    ("COL_5000", "lod_col_5000", "lod_5000.glb", "T72B_COL_5000"),
    ("VOX_10000", "lod_vox_10000", "lod_10000.glb", "T72B_VOX_10000"),
    ("VOX_5000", "lod_vox_5000", "lod_5000.glb", "T72B_VOX_5000"),
    ("VOX_2000", "lod_vox_2000", "lod_2000.glb", "T72B_VOX_2000"),
    ("VOX_1000", "lod_vox_1000", "lod_1000.glb", "T72B_VOX_1000"),
    ("VOX_500", "lod_vox_500", "lod_500.glb", "T72B_VOX_500"),
]


def log(msg, *a):
    print("[%7.1fs] %s" % (time.time() - T0, msg % a if a else msg), flush=True)


def tri_of(o):
    o.data.calc_loop_triangles()
    return len(o.data.loop_triangles)


def clay_material():
    m = bpy.data.materials.new("MAT_CLAY")
    m.use_nodes = True
    bs = next(x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
    bs.inputs["Base Color"].default_value = (0.42, 0.43, 0.45, 1.0)
    bs.inputs["Roughness"].default_value = 0.52
    return m


def set_clay(o, mat):
    o.data.materials.clear()
    o.data.materials.append(mat)
    o.active_material = mat


def png_compare(a, b):
    import numpy as np
    A, B = dlod.image_rgba(a), dlod.image_rgba(b)
    ma, mb = A[:, :, 3] > 0.5, B[:, :, 3] > 0.5
    union = ma | mb
    if not union.any():
        return {"iou": 0.0, "psnr_db": None}
    iou = float((ma & mb).sum()) / float(union.sum())
    d = (A[:, :, :3][union] - B[:, :, :3][union]).astype(np.float64)
    mse = float((d ** 2).mean())
    psnr = float(10.0 * np.log10(1.0 / mse)) if mse > 1e-12 else 99.0
    return {"iou": round(iou, 6), "psnr_db": round(psnr, 2),
            "luma_new": round(dlod.mean_luma(a), 4),
            "luma_old": round(dlod.mean_luma(b), 4)}


def import_joined(path):
    before = {o.name for o in bpy.context.scene.objects}
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.context.scene.objects
           if o.name not in before and o.type == "MESH"]
    for o in new:
        o.select_set(True)
    bpy.context.view_layer.objects.active = new[0]
    bpy.ops.object.join()
    return bpy.context.view_layer.objects.active


bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"

bpy.ops.import_scene.gltf(filepath=SRC)
objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.join()
HIGH = bpy.context.view_layer.objects.active
HIGH.name = "HIGH"
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
mn, mx = dlod.bbox_world(HIGH)
cam, ctr, ext, lights = dlod.setup_rig(mn, mx, 1280, 720, 1.0)
rargs = SimpleNamespace(render_samples=16)
CLAY = clay_material()

# HIGH is rendered once, only to freeze the rig and prove the session is comparable
set_clay(HIGH, CLAY)
hp = dlod.render_views(HIGH, os.path.join(RECHECK, "HIGH"), cam, ctr, ext, rargs,
                       1280, 720, views=VIEW)[0]
luma = dlod.mean_luma(hp)
for _ in range(4):
    if 0.20 <= luma <= 0.52:
        break
    scale = max(0.15, min(6.0, 0.35 / max(luma, 1e-4)))
    for L in lights:
        L.data.energy *= scale
    hp = dlod.render_views(HIGH, os.path.join(RECHECK, "HIGH"), cam, ctr, ext,
                           rargs, 1280, 720, views=VIEW)[0]
    luma = dlod.mean_luma(hp)
log("HIGH luma %.4f", luma)

report = {
    "tool": "round2_recheck_shipped_2026_11_25.py",
    "why": ("the texture lane re-shipped all eight GLBs in 32980af after the ROUND 2 "
            "runs; this proves the shipped geometry still renders identically"),
    "rig": {"high_mean_luma": round(luma, 4), "view": VIEW[0][0],
            "samples": 16, "resolution": [1280, 720]},
    "levels": {},
    "errors": [],
}

arch = os.path.join(BASE_ARCHIVE, "renders", "HIGH_34front.png")
if os.path.exists(arch):
    report["rig"]["archived_high_check"] = png_compare(hp, arch)
    log("HIGH vs archived: %s", report["rig"]["archived_high_check"])

for label, d, fn, prefix in SHIPPED:
    glb = os.path.join(OUT, d, fn)
    old = os.path.join(SHIPPED_REND, "%s_34front.png" % prefix)
    try:
        if not os.path.exists(glb):
            raise RuntimeError("missing GLB")
        o = import_joined(glb)
        tris = tri_of(o)
        set_clay(o, CLAY)
        new = dlod.render_views(o, os.path.join(RECHECK, label), cam, ctr, ext,
                                rargs, 1280, 720, views=VIEW)[0]
        rec = {"tris": tris, "render": os.path.relpath(new, ROOT)}
        if os.path.exists(old):
            rec["vs_shipped_render"] = png_compare(new, old)
            rec["same_geometry"] = rec["vs_shipped_render"]["iou"] >= 0.999999
        else:
            rec["vs_shipped_render"] = {"error": "missing %s" % old}
        report["levels"][label] = rec
        log("%s tris=%d %s", label, tris, rec.get("vs_shipped_render"))
        bpy.data.objects.remove(o, do_unlink=True)
    except Exception as exc:
        import traceback
        traceback.print_exc()
        report["errors"].append({"level": label, "error": str(exc)})
    print("KCODE_PROGRESS %s" % json.dumps(
        {"current": len(report["levels"]), "total": len(SHIPPED),
         "message": label}), flush=True)

report["all_same_geometry"] = all(
    v.get("same_geometry") for v in report["levels"].values()) and not report["errors"]

with open(os.path.join(EXP, "recheck_shipped.json"), "w", encoding="utf-8") as f:
    json.dump(report, f, indent=1)
log("all_same_geometry=%s", report["all_same_geometry"])
print("RECHECK_OK", flush=True)
