"""round2_exp2_normals_2026_11_25.py -- EXPERIMENT 2: remove the voxel flat-shading penalty.

Established fact being attacked: VOX_10000 (9,999 tris) scores SSIM 0.8980 against
COL_10000's 0.9040, and every voxel rung renders +4.4% to +10.4% brighter in mean luma
than HIGH, because the voxel remesh is applied with use_smooth_shade = False
(repair_ladder3_2026_11_24.py::remesh) and therefore every voxel face is flat shaded
while HIGH is smooth shaded from its imported normals.

This experiment changes shading only. Geometry is read from the SHIPPED voxel LODs
(out/t72b/lod_vox_<T>/lod_<T>.glb) and every triangle count is re-measured before and
after each variant so "geometry unchanged" is a measurement, not a claim.

Variants per rung, all rendered with the frozen rig:
  CTL      as shipped, untouched. Positive control: must reproduce the shipped render.
  AUTO30   custom split normals cleared, weld 0.0001, all faces smooth, edges sharper
           than 30 deg marked sharp -> split normals from the LOD's own surface.
  AUTO180  custom split normals cleared, weld, every face smooth -> no sharp edges.
  XFER     custom split normals cleared, weld, then HIGH's smooth normals transferred
           onto the LOD surface (DATA_TRANSFER, loop CUSTOM_NORMAL,
           POLYINTERP_NEAREST, applied) -> the surface normal field of the source.

Nothing is written over a shipped level. New renders go to
out/t72b/round2/normals/renders/, the modified GLBs (geometry + new normals, no
textures) to out/t72b/round2/normals/lod_<variant>_<T>/.

Run:
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" -b \
      -P pipeline\\round2_exp2_normals_2026_11_25.py
"""
import bmesh
import bpy
import json
import os
import sys
import time
from types import SimpleNamespace

import numpy as np

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod  # noqa: E402

SRC = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")
OUT = os.path.join(ROOT, "out", "t72b")
EXP = os.path.join(OUT, "round2")
EXP2 = os.path.join(EXP, "normals")
REND = os.path.join(EXP2, "renders")
SHIPPED_REND = os.path.join(OUT, "renders")
BASE_ARCHIVE = os.path.join(OUT, "baseline_2026_11_24_before_fix")
for d in (REND,):
    os.makedirs(d, exist_ok=True)

T0 = time.time()
TARGETS = [10000, 5000, 2000, 1000, 500]
VIEWS = [("34front", 35.0, 16.0), ("side", 90.0, 6.0),
         ("rear", 208.0, 18.0), ("barrel", 12.0, 9.0)]
VARIANTS = ["CTL", "AUTO30", "AUTO180", "XFER"]


def log(msg, *a):
    print("[%7.1fs] %s" % (time.time() - T0, msg % a if a else msg), flush=True)


def tri_of(o):
    o.data.calc_loop_triangles()
    return len(o.data.loop_triangles)


def weld(o, th=0.0001):
    dlod.deselect_all()
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=th)
    bpy.ops.object.mode_set(mode="OBJECT")
    o.data.update()


def triangulate(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()


def clear_custom_normals(o):
    """Custom split normals come in from the GLB (flat shading is exported as
    per-face split normals). They override use_smooth and sharp edges, so they have
    to go before any smoothing can take effect."""
    dlod.deselect_all()
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    had = bool(getattr(o.data, "has_custom_normals", False))
    try:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except RuntimeError as e:
        log("WARN customdata_custom_splitnormals_clear: %s", e)
    me = o.data
    att = me.attributes.get("custom_normal")
    if att is not None:
        me.attributes.remove(att)
    me.update()
    return {"had_custom_normals": had,
            "still_has": bool(getattr(o.data, "has_custom_normals", False))}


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
    A, B = dlod.image_rgba(a), dlod.image_rgba(b)
    ma, mb = A[:, :, 3] > 0.5, B[:, :, 3] > 0.5
    union = ma | mb
    if not union.any():
        return {"iou": 0.0, "psnr_db": None, "luma_a": 0.0, "luma_b": 0.0}
    iou = float((ma & mb).sum()) / float(union.sum())
    d = (A[:, :, :3][union] - B[:, :, :3][union]).astype(np.float64)
    mse = float((d ** 2).mean())
    psnr = float(10.0 * np.log10(1.0 / mse)) if mse > 1e-12 else 99.0
    return {"iou": round(iou, 6), "psnr_db": round(psnr, 2),
            "luma_a": round(float(A[:, :, :3][ma].mean()), 4),
            "luma_b": round(float(B[:, :, :3][mb].mean()), 4)}


def export_normals_glb(o, path):
    """Geometry plus the new normals; no material, no images, no textures."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    dlod.deselect_all()
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True,
        export_apply=True, export_yup=True, export_normals=True,
        export_texcoords=True, export_tangents=False, export_materials="NONE",
        export_animations=False, export_cameras=False, export_lights=False,
        export_extras=False, export_skins=False, export_morph=False)
    return path


def import_shipped_glb(path):
    before = {o.name for o in bpy.context.scene.objects}
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.context.scene.objects
           if o.name not in before and o.type == "MESH"]
    for o in new:
        o.select_set(True)
    bpy.context.view_layer.objects.active = new[0]
    bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active
    return j


def transfer_normals(lod, high):
    """Copy HIGH's interpolated surface normals onto the LOD's loop normals."""
    mod = lod.modifiers.new("dt_normals", "DATA_TRANSFER")
    mod.object = high
    mod.use_vert_data = False
    mod.use_edge_data = False
    mod.use_loop_data = True
    mod.data_types_loops = {"CUSTOM_NORMAL"}
    mod.loop_mapping = "POLYINTERP_NEAREST"
    mod.use_object_transform = True
    dlod.deselect_all()
    lod.select_set(True)
    bpy.context.view_layer.objects.active = lod
    bpy.ops.object.modifier_apply(modifier=mod.name)
    lod.data.update()
    return {"has_custom_normals": bool(getattr(lod.data, "has_custom_normals",
                                              False))}


# ---------------------------------------------------------------------- build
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
n_high = tri_of(HIGH)
mn, mx = dlod.bbox_world(HIGH)
log("HIGH tris=%d", n_high)

cam, ctr, ext, lights = dlod.setup_rig(mn, mx, 1280, 720, 1.0)
rargs = SimpleNamespace(render_samples=16)
CLAY = clay_material()
set_clay(HIGH, CLAY)


def render_clay(o, prefix):
    set_clay(o, CLAY)
    return dlod.render_views(o, prefix, cam, ctr, ext, rargs, 1280, 720, views=VIEWS)


hp = render_clay(HIGH, os.path.join(REND, "HIGH"))
luma = dlod.mean_luma(hp[0])
for _ in range(4):
    if 0.20 <= luma <= 0.52:
        break
    scale = max(0.15, min(6.0, 0.35 / max(luma, 1e-4)))
    log("exposure fix x%.3f (luma %.4f)", scale, luma)
    for L in lights:
        L.data.energy *= scale
    hp = render_clay(HIGH, os.path.join(REND, "HIGH"))
    luma = dlod.mean_luma(hp[0])
log("HIGH luma %.4f (lights frozen)", luma)

rig_check = None
arch = os.path.join(BASE_ARCHIVE, "renders", "HIGH_34front.png")
if os.path.exists(arch):
    rig_check = png_compare(hp[0], arch)
    log("RIG CHECK new HIGH vs archived HIGH: iou=%.6f psnr=%s dB luma %.4f vs %.4f",
        rig_check["iou"], rig_check["psnr_db"], rig_check["luma_a"],
        rig_check["luma_b"])
if rig_check and rig_check["iou"] < 0.999:
    log("ABORT: rig check failed")
    sys.exit(2)

report = {
    "tool": "round2_exp2_normals_2026_11_25.py",
    "experiment": "remove the voxel flat-shading penalty without changing geometry",
    "blender": bpy.app.version_string,
    "source": "assets/sketchfab/t72b_tank_only.glb",
    "high_tris": n_high,
    "rig": {"camera_bbox_source": "HIGH", "views": [v[0] for v in VIEWS],
            "resolution": [1280, 720], "samples": 16,
            "high_mean_luma": round(luma, 4),
            "archived_high_check": rig_check},
    "high_renders": [os.path.relpath(p, ROOT) for p in hp],
    "variants": {
        "CTL": "as shipped (flat normals from the GLB)",
        "AUTO30": "custom normals cleared, weld 0.0001, smooth, sharp > 30 deg",
        "AUTO180": "custom normals cleared, weld 0.0001, all faces smooth",
        "XFER": "custom normals cleared, weld 0.0001, HIGH loop normals transferred",
    },
    "levels": {},
    "errors": [],
}


def apply_variant(o, variant):
    info = {"variant": variant, "tris_before": tri_of(o),
            "verts_before": len(o.data.vertices)}
    if variant == "CTL":
        info["tris_after"] = tri_of(o)
        info["verts_after"] = len(o.data.vertices)
        return info
    info["custom_normals_cleared"] = clear_custom_normals(o)
    weld(o)
    triangulate(o)
    if variant == "AUTO30":
        dlod.shade_smooth_sharp(o, 30.0)
        info["has_custom_normals_after"] = bool(
            getattr(o.data, "has_custom_normals", False))
    elif variant == "AUTO180":
        n = len(o.data.polygons)
        o.data.polygons.foreach_set("use_smooth", [True] * n)
        o.data.update()
        for e in o.data.edges:
            e.use_edge_sharp = False
        o.data.update()
        info["has_custom_normals_after"] = bool(
            getattr(o.data, "has_custom_normals", False))
    elif variant == "XFER":
        info["transfer"] = transfer_normals(o, HIGH)
        info["has_custom_normals_after"] = info["transfer"]["has_custom_normals"]
    info["tris_after"] = tri_of(o)
    info["verts_after"] = len(o.data.vertices)
    info["geometry_unchanged"] = (info["tris_after"] == info["tris_before"])
    return info


for T in TARGETS:
    shipped = os.path.join(OUT, "lod_vox_%d" % T, "lod_%d.glb" % T)
    rec = {"target": T, "shipped_glb": os.path.relpath(shipped, ROOT),
           "variants": {}}
    if not os.path.exists(shipped):
        rec["error"] = "missing shipped GLB"
        report["levels"][str(T)] = rec
        continue
    for variant in VARIANTS:
        tag = "T72B_VOX_%d_%s" % (T, variant)
        try:
            o = import_shipped_glb(shipped)
            info = apply_variant(o, variant)
            info["renders"] = [os.path.relpath(p, ROOT) for p in
                               render_clay(o, os.path.join(REND, tag))]
            if variant == "CTL":
                for v in ("34front", "side", "rear", "barrel"):
                    a = os.path.join(REND, "%s_%s.png" % (tag, v))
                    b = os.path.join(SHIPPED_REND, "T72B_VOX_%d_%s.png" % (T, v))
                    if os.path.exists(b):
                        info.setdefault("reproduces_shipped_render", {})[v] = \
                            png_compare(a, b)
            else:
                info["export"] = os.path.relpath(
                    export_normals_glb(
                        o, os.path.join(EXP2, "glb", "%s.glb" % tag)), ROOT)
            rec["variants"][variant] = info
            log("%s tris=%s/%s verts=%s/%s", tag, info["tris_after"],
                info["tris_before"], info["verts_after"], info["verts_before"])
            bpy.data.objects.remove(o, do_unlink=True)
        except Exception as exc:
            import traceback
            traceback.print_exc()
            report["errors"].append({"level": T, "variant": variant,
                                     "error": str(exc)})
            rec["variants"][variant] = {"error": str(exc)}
    report["levels"][str(T)] = rec
    print("KCODE_PROGRESS %s" % json.dumps(
        {"percent": int(100 * (TARGETS.index(T) + 1) / len(TARGETS)),
         "message": "vox_%d normals" % T}), flush=True)

with open(os.path.join(EXP2, "exp2_normals.json"), "w", encoding="utf-8") as f:
    json.dump(report, f, indent=1)
log("wrote %s", os.path.join(EXP2, "exp2_normals.json"))
print("EXP2_OK", flush=True)
