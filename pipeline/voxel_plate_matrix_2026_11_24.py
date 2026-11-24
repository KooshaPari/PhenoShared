"""voxel_plate_matrix_2026_11_24.py -- controlled voxel-size x QEM-ratio matrix.

Purpose: isolate what causes the base-plate holes on the voxel path. The
production ladder sets a voxel size AND then decimates the remesh by QEM to a
triangle target, so hole fraction could be driven by the remesh (voxel size),
by the QEM collapse, or by their interaction. This script varies the two
factors independently while holding everything else at production settings.

Production reference (pipeline/repair_ladder2_2026_11_24.py):
  SOLIDIFY = 0.05, barrel capsule split + 400-tri budget, voxel 0.12 for the
  10k rung, body decimated to 10000 - barrel, island cleanup at 1% of diagonal.
  At voxel 0.12 the body remesh is 25,284 tris and the production ratio is
  0.3798 -> 9,602 body tris -> 9,998 shipped. The cell (0.12, 0.38) here is
  therefore the production control.

Cells: voxel in {0.04, 0.06, 0.12, 0.16}, keep-ratio in {1.00, 0.38, 0.10},
where keep-ratio is the QEM ratio applied to the remeshed body (1.00 = remesh
only, no QEM at all).

Everything else is byte-identical to the production script: same import, same
weld, same island cleanup, same barrel split and budget, same Solidify pre-pass
(except the thickness arm below), same clay material, same frozen rig derived
from HIGH, same exposure calibration, same 4 views, same 1280x720, same
samples=16.

Two extra single-arm cells test candidate fixes at the 10k target:
  FIX_SOLID_0.16 : voxel 0.12, solidify 0.16 (> voxel size), ratio 0.38
  FIX_VOX_0.06   : voxel 0.06, solidify 0.05, ratio 3800/9600 ~= to land on 10k

Run:
  blender -b -P pipeline/voxel_plate_matrix_2026_11_24.py -- --cells all
  blender -b -P pipeline/voxel_plate_matrix_2026_11_24.py -- --cells 0.12x0.38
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
MATRIX = os.path.join(ROOT, "out", "t72b", "matrix")
REND = os.path.join(MATRIX, "renders")
JSON_OUT = os.path.join(MATRIX, "matrix.json")
os.makedirs(REND, exist_ok=True)

ISLAND_DIAG_PCT = 0.01
BARREL_BUDGET_10K = 400
BODY_BUDGET_10K = 9600          # production: 10000 - 398 barrel tris
VIEWS = [("34front", 35.0, 16.0), ("side", 90.0, 6.0),
         ("rear", 208.0, 18.0), ("barrel", 12.0, 9.0)]
T0 = time.time()


def log(msg, *a):
    print("[%7.1fs] %s" % (time.time() - T0, msg % a if a else msg), flush=True)


# ---- verbatim helpers from repair_ladder2_2026_11_24.py --------------------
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


def decimate_ratio(o, ratio):
    kept = max(1e-6, min(1.0, float(ratio)))
    n0 = tri_of(o)
    m = o.modifiers.new("dec", "DECIMATE")
    m.decimate_type = "COLLAPSE"
    m.ratio = kept
    m.use_collapse_triangulate = True
    dlod.deselect_all()
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=m.name)
    return {"base": n0, "ratio": kept, "result": tri_of(o)}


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
    m.use_smooth_shade = False       # production setting (flat shaded VOX path)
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


def plate_zone_tris(o, z_lo, z_hi):
    """Triangles whose centroid lies in a thin horizontal band above the model
    floor. The base plate is the only object that spans the full 10.8 x 5.5
    footprint down there, so this counts the plate's triangle share."""
    n = 0
    for p in o.data.polygons:
        c = p.center
        if z_lo <= c.z <= z_hi:
            n += 1
    return n


def plate_area(o, z_lo=0.05, z_hi=0.30, nz_min=0.8):
    """Absolute-z horizontal surface area in the plate band, measured on the
    evaluated mesh. 0.05-0.30 is the band where the welded source carries its
    single largest horizontal surface (22.8 m2 measured by
    pipeline/probe_plate_area_2026_11_24.py); absolute z is used so different
    zmin values do not shift the band between cells."""
    me = o.data
    me.calc_loop_triangles()
    tot = 0.0
    for p in me.polygons:
        c = p.center
        if z_lo <= c.z <= z_hi and abs(p.normal.z) > nz_min:
            tot += p.area
    return round(tot, 3)


def export_glb(obj, path):
    dlod.activate(obj)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True,
        export_apply=True, export_yup=True, export_normals=True,
        export_tangents=True, export_texcoords=True,
        export_materials="EXPORT", export_image_format="AUTO",
        export_animations=False, export_cameras=False, export_lights=False,
        export_extras=False, export_skins=False, export_morph=False)
    return os.path.getsize(path)


# ---- arguments ------------------------------------------------------------
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
WANT = "all"
if "--cells" in argv:
    WANT = argv[argv.index("--cells") + 1]
RESUME = "--resume" in argv

# ---- scene + source -------------------------------------------------------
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
log("HIGH tris=%d diag=%.4f bbox z=[%.4f, %.4f]", n_high, diag, mn.z, mx.z)

BASE = dlod.new_object_from(HIGH, "BASE")
weld(BASE)
triangulate(BASE)
welded_tris = tri_of(BASE)
clean_base = cleanup_islands(BASE, ISLAND_DIAG_PCT, diag)
log("BASE welded=%d cleanup=%s -> tris=%d islands=%d",
    welded_tris, clean_base, tri_of(BASE), island_count(BASE))

m = vert_mask(BASE)
BARREL_SRC, BODY0 = split_by_face_mask(BASE, m, "SPLIT")
bar_rel = cleanup_islands(BARREL_SRC, ISLAND_DIAG_PCT, diag)
log("BARREL tris=%d | BODY unsolidified tris=%d", tri_of(BARREL_SRC), tri_of(BODY0))

cam, ctr, ext, lights = dlod.setup_rig(mn, mx, 1280, 720, 1.0)
rargs = SimpleNamespace(render_samples=16)
CLAY = clay_material()

# ---- HIGH render + exposure calibration, exactly as production -------------
set_clay(HIGH, CLAY)
hp = dlod.render_views(HIGH, os.path.join(REND, "HIGH"), cam, ctr, ext, rargs,
                       1280, 720, views=VIEWS)
luma = dlod.mean_luma(hp[0])
for _ in range(4):
    if 0.20 <= luma <= 0.52:
        break
    scale = max(0.15, min(6.0, 0.35 / max(luma, 1e-4)))
    log("exposure fix x%.3f (luma %.4f)", scale, luma)
    for L in lights:
        L.data.energy *= scale
    hp = dlod.render_views(HIGH, os.path.join(REND, "HIGH"), cam, ctr, ext,
                           rargs, 1280, 720, views=VIEWS)
    luma = dlod.mean_luma(hp[0])
log("HIGH luma %.4f (lights frozen)", luma)

Z_LO, Z_HI = 0.05, 0.30      # absolute plate band, see plate_area()
PLATE_AREA_SOURCE = plate_area(HIGH, Z_LO, Z_HI)
log("plate band z=[%.2f, %.2f] HIGH horizontal area=%.2f m2 (welded BASE=%.2f)",
    Z_LO, Z_HI, PLATE_AREA_SOURCE, plate_area(BASE, Z_LO, Z_HI))

# ---- cell definitions ------------------------------------------------------
CELLS = []
for vs in (0.04, 0.06, 0.12, 0.16):
    for qr in (1.00, 0.38, 0.10):
        CELLS.append({"name": "V%.2f_Q%.2f" % (vs, qr), "voxel": vs,
                      "qem": "ratio", "ratio": qr, "solidify": 0.05})
CELLS.append({"name": "FIX_SOLID_0.16", "voxel": 0.12, "qem": "ratio",
              "ratio": 0.38, "solidify": 0.16})
CELLS.append({"name": "FIX_SOLID_0.10", "voxel": 0.12, "qem": "ratio",
              "ratio": 0.38, "solidify": 0.10})
# budget-matched fine-voxel arms: same ~9,600-tri body budget as production,
# reached by a deeper QEM cut from a much finer remesh. Ratios are computed
# from the measured remesh counts above (389,732 at 0.04 and 150,944 at 0.06).
CELLS.append({"name": "FIX_VOX_0.04", "voxel": 0.04, "qem": "ratio",
              "ratio": 0.02464, "solidify": 0.05})
CELLS.append({"name": "FIX_VOX_0.06", "voxel": 0.06, "qem": "ratio",
              "ratio": 0.0637, "solidify": 0.05})

if WANT != "all":
    wanted = {c.strip() for c in WANT.split(",")}
    CELLS = [c for c in CELLS if c["name"] in wanted]

report = {}
if RESUME and os.path.exists(JSON_OUT):
    with open(JSON_OUT, encoding="utf-8") as fh:
        report = json.load(fh)
else:
    report = {}

BASE_REPORT = {
    "script": "pipeline/voxel_plate_matrix_2026_11_24.py",
    "source": "assets/sketchfab/t72b_tank_only.glb",
    "high_tris": n_high,
    "high_renders": [os.path.relpath(p, ROOT) for p in hp],
    "high_luma": round(luma, 4),
    "diag": round(diag, 4),
    "island_threshold_pct": ISLAND_DIAG_PCT * 100,
    "barrel": {"source_tris": tri_of(BARREL_SRC), "budget": BARREL_BUDGET_10K,
               "island_cleanup": bar_rel},
    "body_unsolidified_tris": tri_of(BODY0),
    "welded_tris": welded_tris,
    "base_island_cleanup": clean_base,
    "rig": {"camera_bbox_source": "HIGH", "views": [v[0] for v in VIEWS],
            "resolution": [1280, 720], "samples": 16, "light_scale": 1.0},
    "plate_band_z": [round(Z_LO, 4), round(Z_HI, 4)],
    "cells": report.get("cells", {}),
}
report = BASE_REPORT


def build_cell(cell):
    tag = cell["name"]
    rec = dict(cell)
    t_start = time.time()
    # barrel, decimated on its own budget, never voxel-remeshed
    barrel = dlod.new_object_from(BARREL_SRC, tag + "_bar")
    rec["barrel_decimate"] = decimate(barrel, BARREL_BUDGET_10K)
    rec["barrel_tris"] = tri_of(barrel)
    # body: solidify -> remesh -> island cleanup -> QEM
    body = dlod.new_object_from(BODY0, tag + "_body")
    solidify(body, cell["solidify"])
    triangulate(body)
    rec["solidified_tris"] = tri_of(body)
    remesh(body, cell["voxel"])
    rec["remesh_tris"] = tri_of(body)
    rec["remesh_islands"] = cleanup_islands(body, ISLAND_DIAG_PCT, diag)
    rec["remesh_tris_after_islands"] = tri_of(body)
    rec["remesh_plate_zone_tris"] = plate_zone_tris(body, Z_LO, Z_HI)
    rec["remesh_plate_area"] = plate_area(body, Z_LO, Z_HI)
    rec["qem"] = decimate_ratio(body, cell["ratio"])
    rec["body_tris"] = tri_of(body)
    rec["body_plate_zone_tris"] = plate_zone_tris(body, Z_LO, Z_HI)
    rec["body_plate_area"] = plate_area(body, Z_LO, Z_HI)
    lod = join([body, barrel], tag)
    weld(lod)
    triangulate(lod)
    rec["joined_tris"] = tri_of(lod)
    rec["islands_before_final_cleanup"] = island_count(lod)
    rec["final_island_cleanup"] = cleanup_islands(lod, ISLAND_DIAG_PCT, diag)
    rec["tris"] = tri_of(lod)
    rec["plate_zone_tris"] = plate_zone_tris(lod, Z_LO, Z_HI)
    rec["plate_area"] = plate_area(lod, Z_LO, Z_HI)
    rec["plate_area_source"] = PLATE_AREA_SOURCE
    rec["plate_area_frac"] = (round(rec["plate_area"] / PLATE_AREA_SOURCE, 4)
                              if PLATE_AREA_SOURCE else None)
    rec["barrel_tris_final"] = barrel_tris(lod)
    # clay everywhere, exactly as production renders the LOD ladder; without
    # this the LOD keeps the inherited textured material and the render is not
    # comparable with HIGH
    set_clay(lod, CLAY)
    # export + render
    glb = os.path.join(MATRIX, tag, "lod_10000.glb")
    rec["glb"] = os.path.relpath(glb, ROOT)
    rec["glb_bytes"] = export_glb(lod, glb)
    rec["renders"] = [os.path.relpath(p, ROOT)
                      for p in dlod.render_views(lod, os.path.join(REND, tag),
                                                 cam, ctr, ext, rargs, 1280, 720,
                                                 views=VIEWS)]
    # mean_luma needs an absolute path (dlod.image_rgba does not resolve paths
    # relative to the work root).
    rec["luma_34front"] = round(
        dlod.mean_luma(os.path.join(ROOT, rec["renders"][0])), 4)
    rec["seconds"] = round(time.time() - t_start, 1)
    bpy.data.objects.remove(lod, do_unlink=True)
    return rec


for i, cell in enumerate(CELLS):
    if cell["name"] in report["cells"]:
        log("skip existing %s", cell["name"])
        continue
    log("CELL %s voxel=%.2f qem_ratio=%.2f solidify=%.2f",
        cell["name"], cell["voxel"], cell["ratio"], cell["solidify"])
    try:
        rec = build_cell(cell)
        report["cells"][cell["name"]] = rec
        log("  -> remesh=%d body=%d tris=%d plate_zone=%d barrel=%d",
            rec["remesh_tris"], rec["body_tris"], rec["tris"],
            rec["plate_zone_tris"], rec["barrel_tris_final"])
    except Exception as exc:
        import traceback
        traceback.print_exc()
        report.setdefault("errors", []).append({"cell": cell["name"], "error": str(exc)})
    with open(JSON_OUT, "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=1)
    print("KCODE_PROGRESS %s" % json.dumps(
        {"percent": int(100 * (i + 1) / len(CELLS)), "message": cell["name"]}),
        flush=True)

with open(JSON_OUT, "w", encoding="utf-8") as fh:
    json.dump(report, fh, indent=1)
log("wrote %s", JSON_OUT)
print("MATRIX_OK", flush=True)
