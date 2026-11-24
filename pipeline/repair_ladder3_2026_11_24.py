"""repair_ladder3_2026_11_24.py -- rebuild the voxel ladder with the plate fix.

Difference from repair_ladder2_2026_11_24.py: exactly one setting changes, the
Solidify pre-pass thickness, which is now chosen per rung so that the plate's
thickness exceeds the rung's voxel size. Everything else - source, weld, island
cleanup, barrel capsule and budgets, voxel sizes, rig derivation, exposure
calibration, views, samples, UV strip + Smart UV Project, 2048 normal bake,
export settings - is unchanged.

Why: the controlled matrix in pipeline/voxel_plate_matrix_2026_11_24.py holds
the QEM ratio fixed and varies the voxel size, and hole fraction tracks the
voxel size with eta^2 = 0.999 while the QEM ratio contributes 0.0004. At the
production thickness of 0.05 the plate (0.05 thick) is thinner than the voxel
(0.12-0.16), so the voxeliser drops it: measured hole fraction 12.4% at voxel
0.12. Raising the thickness above the voxel size removes the holes: 0.16
thickness at voxel 0.12 measures 0.21% holes, which is HIGH's own level.

Run:
  blender -b -P pipeline/repair_ladder3_2026_11_24.py
  blender -b -P pipeline/repair_ladder3_2026_11_24.py -- --thickness 1.5
"""
import bpy
import bmesh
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
REND = os.path.join(OUT, "renders")
BASE_ARCHIVE = os.path.join(OUT, "baseline_2026_11_24_before_fix")
os.makedirs(REND, exist_ok=True)
T0 = time.time()

ISLAND_DIAG_PCT = 0.01
BARREL_BUDGET = {10000: 400, 5000: 220, 2000: 100, 1000: 60, 500: 45}
VOXEL = {10000: 0.12, 5000: 0.14, 2000: 0.16, 1000: 0.16, 500: 0.16}
VIEWS = [("34front", 35.0, 16.0), ("side", 90.0, 6.0),
         ("rear", 208.0, 18.0), ("barrel", 12.0, 9.0)]

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
THICK_MULT = 1.5
THICK_FLOOR = 0.16
if "--thickness" in argv:
    THICK_MULT = float(argv[argv.index("--thickness") + 1])
VOXEL_OVERRIDE = None
if "--voxel" in argv:
    VOXEL_OVERRIDE = float(argv[argv.index("--voxel") + 1])
ONLY = None
if "--only" in argv:
    ONLY = [int(t) for t in argv[argv.index("--only") + 1].split(",") if t.strip()]
FLAT_SOLID = None
if "--solid" in argv:
    FLAT_SOLID = float(argv[argv.index("--solid") + 1])
STAGED = "--staged" in argv
VOXEL_MAP = {}
if "--voxel-map" in argv:
    for part in argv[argv.index("--voxel-map") + 1].split(","):
        k, v = part.split(":")
        VOXEL_MAP[int(k)] = float(v)
SOLID_MAP = {}
if "--solid-map" in argv:
    for part in argv[argv.index("--solid-map") + 1].split(","):
        k, v = part.split(":")
        SOLID_MAP[int(k)] = float(v)


def log(msg, *a):
    print("[%7.1fs] %s" % (time.time() - T0, msg % a if a else msg), flush=True)


def tri_of(o):
    o.data.calc_loop_triangles()
    return len(o.data.loop_triangles)


def components(bm):
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    bm.verts.index_update()
    bm.faces.index_update()
    seen = set()
    out = []
    for f0 in bm.faces:
        if f0.index in seen:
            continue
        stack, comp = [f0], []
        seen.add(f0.index)
        while stack:
            f = stack.pop()
            comp.append(f)
            for e in f.edges:
                for g in e.link_faces:
                    if g.index not in seen:
                        seen.add(g.index)
                        stack.append(g)
        out.append(comp)
    return out


def island_count(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    n = len(components(bm))
    bm.free()
    return n


def cleanup_islands(o, pct, diag):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    comps = components(bm)
    nb = len(comps)
    doomed = []
    for comp in comps:
        vs = {v.index for f in comp for v in f.verts}
        co = np.array([bm.verts[i].co[:] for i in vs])
        if np.linalg.norm(co.max(0) - co.min(0)) / diag < pct:
            doomed.append(comp)
    tdel = sum(len(c) for c in doomed)
    if doomed:
        bmesh.ops.delete(bm, geom=[f for c in doomed for f in c], context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()
    return {"before": nb, "after": nb - len(doomed),
            "deleted_islands": len(doomed), "deleted_tris": tdel}


def axis_z(x):
    return 0.51 - 0.28 * (x - 3.6)


def barrel_mask(co):
    return ((co[:, 0] > 2.20) & (co[:, 0] < 5.06)
            & (np.abs(co[:, 1] + 1.10) < 0.40)
            & (co[:, 2] > axis_z(co[:, 0]) - 0.36)
            & (co[:, 2] < axis_z(co[:, 0]) + 0.34))


def vert_mask(o):
    co = np.empty(len(o.data.vertices) * 3, dtype=np.float32)
    o.data.vertices.foreach_get("co", co)
    return barrel_mask(co.reshape(-1, 3).astype(np.float64))


def barrel_tris(o):
    m = vert_mask(o)
    return sum(1 for p in o.data.polygons if all(m[v] for v in p.vertices))


def decimate(o, target):
    n0 = tri_of(o)
    if n0 <= target:
        return {"base": n0, "ratio": 1.0, "result": n0}
    ratio = float(target) / n0
    m = o.modifiers.new("dec", "DECIMATE")
    m.decimate_type = "COLLAPSE"
    m.ratio = ratio
    m.use_collapse_triangulate = True
    dlod.deselect_all()
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=m.name)
    return {"base": n0, "ratio": round(ratio, 8), "result": tri_of(o)}


def decimate_loop(o, target):
    """Halve down to within 2x of the target, then a final pass. Blender's QEM
    cannot always reach a very low count in one jump from a 390k-tri remesh;
    multiple passes get closer without changing anything else."""
    passes = []
    while tri_of(o) > 2.2 * target:
        cur = tri_of(o)
        passes.append(decimate(o, max(target, cur // 2)))
    passes.append(decimate(o, target))
    return passes


def triangulate(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()


def remesh(o, vs):
    m = o.modifiers.new("remesh", "REMESH")
    m.mode = "VOXEL"
    m.voxel_size = vs
    m.use_smooth_shade = False
    dlod.deselect_all()
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=m.name)
    triangulate(o)


def solidify(o, th):
    m = o.modifiers.new("solidify", "SOLIDIFY")
    m.thickness = th
    m.offset = 0.0
    dlod.deselect_all()
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=m.name)


def split_by_face_mask(base, keep_mask, tag):
    a = dlod.new_object_from(base, tag + "_KEEP")
    b = dlod.new_object_from(base, tag + "_DROP")
    for o, keep in ((a, True), (b, False)):
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.verts.ensure_lookup_table()
        bm.verts.index_update()
        if keep:
            kill = [f for f in bm.faces if not all(keep_mask[v.index] for v in f.verts)]
        else:
            kill = [f for f in bm.faces if all(keep_mask[v.index] for v in f.verts)]
        if kill:
            bmesh.ops.delete(bm, geom=kill, context="FACES")
        loose = [v for v in bm.verts if not v.link_faces]
        if loose:
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bm.to_mesh(o.data)
        bm.free()
        o.data.update()
    return a, b


def join(objs, name):
    dlod.deselect_all()
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active
    j.name = name
    j.data.name = name + "_mesh"
    return j


def weld(o, th=0.0001):
    dlod.deselect_all()
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=th)
    bpy.ops.object.mode_set(mode="OBJECT")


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


def plate_area(o, z_lo=0.05, z_hi=0.30, nz_min=0.8):
    me = o.data
    tot = 0.0
    for p in me.polygons:
        c = p.center
        if z_lo <= c.z <= z_hi and abs(p.normal.z) > nz_min:
            tot += p.area
    return round(tot, 3)


def png_compare(a, b):
    """IoU of alpha>0.5 and PSNR over that union, plus luma delta. Used to prove
    the new HIGH render matches the archived one, i.e. the rig did not move."""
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


# --------------------------------------------------------------------------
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
diag = float((mx - mn).length)
log("HIGH tris=%d verts=%d diag=%.4f", n_high, len(HIGH.data.vertices), diag)

BASE = dlod.new_object_from(HIGH, "BASE")
weld(BASE)
triangulate(BASE)
welded_tris = tri_of(BASE)
clean_base = cleanup_islands(BASE, ISLAND_DIAG_PCT, diag)
log("BASE welded=%d cleanup=%s -> %d islands=%d",
    welded_tris, clean_base, tri_of(BASE), island_count(BASE))

m = vert_mask(BASE)
BARREL_SRC, BODY0 = split_by_face_mask(BASE, m, "SPLIT")
bar_rel = cleanup_islands(BARREL_SRC, ISLAND_DIAG_PCT, diag)
log("BARREL tris=%d islands=%s | BODY tris=%d", tri_of(BARREL_SRC), bar_rel, tri_of(BODY0))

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

# rig faithfulness: does the freshly rendered HIGH match the archived one?
rig_check = None
arch = os.path.join(BASE_ARCHIVE, "renders", "HIGH_34front.png")
if os.path.exists(arch):
    rig_check = png_compare(hp[0], arch)
    log("RIG CHECK new HIGH vs archived HIGH: iou=%.6f psnr=%s dB luma %.4f vs %.4f",
        rig_check["iou"], rig_check["psnr_db"], rig_check["luma_a"], rig_check["luma_b"])

if VOXEL_OVERRIDE is not None:
    for T in VOXEL:
        VOXEL[T] = VOXEL_OVERRIDE
    log("VOXEL OVERRIDE: every rung at %.3f (production was 0.12/0.14/0.16)",
        VOXEL_OVERRIDE)
if FLAT_SOLID is not None:
    SOLIDIFY = {T: FLAT_SOLID for T in VOXEL}
else:
    SOLIDIFY = {T: round(max(THICK_FLOOR, THICK_MULT * VOXEL[T]), 3) for T in VOXEL}
if VOXEL_MAP:
    VOXEL.update(VOXEL_MAP)
    log("VOXEL MAP: %s", VOXEL_MAP)
if SOLID_MAP:
    SOLIDIFY.update(SOLID_MAP)
log("solidify per rung: %s (production was a flat 0.05)", SOLIDIFY)

report = {
    "tool": "repair_ladder3_2026_11_24.py",
    "supersedes": "pipeline/repair_ladder2_2026_11_24.py",
    "change": "Solidify pre-pass thickness raised from a flat 0.05 to "
              "max(%.2f, %.2f x voxel_size) per rung, because the matrix "
              "experiment shows hole fraction is governed by voxel size and "
              "not by the QEM ratio." % (THICK_FLOOR, THICK_MULT),
    "blender": bpy.app.version_string,
    "source": "assets/sketchfab/t72b_tank_only.glb",
    "source_tris_blender": n_high,
    "weld_threshold": 0.0001,
    "welded_tris": welded_tris,
    "welded_tris_after_island_cleanup": tri_of(BASE),
    "island_cleanup": dict(clean_base, threshold_pct=ISLAND_DIAG_PCT * 100,
                           model_diag=round(diag, 4),
                           threshold_units=round(ISLAND_DIAG_PCT * diag, 4)),
    "solidify": SOLIDIFY,
    "solidify_before_fix": 0.05,
    "plate_area_band_z": [0.05, 0.30],
    "plate_area_high": plate_area(HIGH),
    "barrel": {"capsule": {"x": [2.20, 5.06], "y": -1.10, "y_radius": 0.40,
                           "z_axis": "0.51 - 0.28*(x-3.6)", "z_minus": 0.36,
                           "z_plus": 0.34},
               "source_tris": tri_of(BARREL_SRC), "island_cleanup": bar_rel,
               "budgets": BARREL_BUDGET},
    "rig": {"camera_bbox_source": "HIGH", "views": [v[0] for v in VIEWS],
            "resolution": [1280, 720], "samples": 16, "high_mean_luma": round(luma, 4),
            "archived_high_check": rig_check},
    "high_renders": [os.path.relpath(p, ROOT) for p in hp],
    "lod": {},
    "errors": [],
}

bake_args = SimpleNamespace(samples_normal=1, samples_ao=8, samples_diffuse=8,
                            cage_scale=0.02, margin=16, tex=2048)


def build(T):
    tag = "T72B_VOX_%d" % T
    rec = {"target": T, "mode": "vox"}
    barrel = dlod.new_object_from(BARREL_SRC, tag + "_bar")
    rec["barrel_decimate"] = decimate(barrel, BARREL_BUDGET[T])
    rec["barrel_tris"] = tri_of(barrel)
    body = dlod.new_object_from(BODY0, tag + "_body")
    solidify(body, SOLIDIFY[T])
    triangulate(body)
    rec["solidified_tris"] = tri_of(body)
    rec["solidify_thickness"] = SOLIDIFY[T]
    vs = VOXEL[T]
    remesh(body, vs)
    rec["voxel"] = vs
    rec["remesh_tris"] = tri_of(body)
    rec["remesh_islands"] = cleanup_islands(body, ISLAND_DIAG_PCT, diag)
    rec["body_plate_area_after_remesh"] = plate_area(body)
    budget = max(120, T - rec["barrel_tris"])
    rec["body_decimate"] = (decimate_loop(body, budget) if STAGED
                            else [decimate(body, budget)])
    rec["body_tris"] = tri_of(body)
    rec["body_plate_area_after_qem"] = plate_area(body)
    lod = join([body, barrel], tag)
    weld(lod)
    triangulate(lod)
    rec["joined_tris"] = tri_of(lod)
    if rec["joined_tris"] > T:
        rec["final_trim"] = (decimate_loop(lod, T) if STAGED
                             else [decimate(lod, T)])
    rec["islands_before_cleanup"] = island_count(lod)
    rec["island_cleanup"] = cleanup_islands(lod, ISLAND_DIAG_PCT, diag)
    rec["tris"] = tri_of(lod)
    rec["plate_area"] = plate_area(lod)
    rec["barrel_tris_final"] = barrel_tris(lod)
    rec["budget_ok"] = rec["tris"] <= T
    return lod, rec


def finish(lod, rec, T):
    tag = "T72B_VOX_%d" % T
    dname = "lod_vox_%d" % T
    rec["renders_clay"] = [os.path.relpath(p, ROOT)
                           for p in render_clay(lod, os.path.join(REND, tag))]
    while len(lod.data.uv_layers):
        lod.data.uv_layers.remove(lod.data.uv_layers[0])
    try:
        rec["uv"] = dlod.prepare_uv(lod, "never", tag)
        island = dlod.uv_island_mask(lod, "UVBake", size=1024)
        img, brec = dlod.bake_pass(lod, HIGH, "NORMAL", 2048, bake_args, tag, island)
        dlod.build_low_material(lod, None, img, None, "mat_" + tag)
        rec["bake"] = brec
        rec["bake_fill"] = round(1.0 - brec.get("sentinel_fraction", 1.0), 4)
        rec["baked"] = True
    except Exception as exc:
        log("BAKE_FAIL %s: %s", tag, exc)
        rec["baked"] = False
        rec["bake_error"] = str(exc)
        set_clay(lod, CLAY)
    rec["export"] = dlod.export_lod(lod, os.path.join(OUT, dname), tag, T)
    sp = dlod.render_views(lod, os.path.join(REND, tag + "_SHADED"), cam, ctr, ext,
                           rargs, 1280, 720, views=[("34front", 35.0, 16.0)])
    rec["renders_shaded"] = [os.path.relpath(p, ROOT) for p in sp]
    return rec


order = [10000, 5000, 2000, 1000, 500]
if ONLY:
    order = [t for t in order if t in ONLY]
for i, T in enumerate(order):
    try:
        lod, rec = build(T)
        rec = finish(lod, rec, T)
        report["lod"]["vox_%d" % T] = rec
        log("vox_%d tris=%d barrel=%d plate_area=%s m2 bake_fill=%s budget_ok=%s",
            T, rec["tris"], rec["barrel_tris_final"], rec["plate_area"],
            rec.get("bake_fill"), rec["budget_ok"])
        bpy.data.objects.remove(lod, do_unlink=True)
    except Exception as exc:
        import traceback
        traceback.print_exc()
        report["errors"].append({"lod": T, "error": str(exc)})
    print("KCODE_PROGRESS %s" % json.dumps(
        {"percent": int(100 * (i + 1) / len(order)), "message": "vox_%d" % T}),
        flush=True)

with open(os.path.join(OUT, "pipeline_repair3_2026_11_24.json"), "w",
          encoding="utf-8") as fh:
    json.dump(report, fh, indent=1)
log("wrote pipeline_repair3_2026_11_24.json")
print("REPAIR3_OK", flush=True)
