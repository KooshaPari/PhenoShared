"""repair_ladder2_2026_11_24.py -- final repaired T72B ladder (supersedes v1).

Differences from v1 (pipeline/repair_ladder_2026_11_24.py):
  * body gets SOLIDIFY(0.05) before the remesh/collapse. The source's base plate
    and several scan patches are single-sided sheets; without thickness, QEM
    flattens the plate into edge-on slivers (verified in probe_plate_2026_11_24).
  * per-target voxel sizes chosen by measured quality instead of "first that
    reaches the budget": 0.12 / 0.14 / 0.16 / 0.16 / 0.16.
  * UV layers are stripped before Smart UV Project. v1 baked an empty normal map
    because the joined mesh already carried a UV layer from the barrel half;
    with no pre-existing UV layer the same bake fills 99.99% (verified in
    probe_quality_bake_2026_11_24).

Everything is built and rendered from ONE source (t72b_tank_only.glb) in one
session with one calibrated rig.

Run: blender -b -P pipeline/repair_ladder2_2026_11_24.py
"""
import bpy, bmesh, os, sys, json, time
from types import SimpleNamespace
import numpy as np

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod

SRC = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")
OUT = os.path.join(ROOT, "out", "t72b")
REND = os.path.join(OUT, "renders")
os.makedirs(REND, exist_ok=True)
T0 = time.time()

ISLAND_DIAG_PCT = 0.01
SOLIDIFY = 0.05
BARREL_BUDGET = {10000: 400, 5000: 220, 2000: 100, 1000: 60, 500: 45}
VOXEL = {10000: 0.12, 5000: 0.14, 2000: 0.16, 1000: 0.16, 500: 0.16}
VIEWS = [("34front", 35.0, 16.0), ("side", 90.0, 6.0),
         ("rear", 208.0, 18.0), ("barrel", 12.0, 9.0)]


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


def triangulate(o):
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(o.data); bm.free()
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

# barrel first (no solidify: it must stay a tube)
m = vert_mask(BASE)
BARREL_SRC, BODY0 = split_by_face_mask(BASE, m, "SPLIT")
bar_rel = cleanup_islands(BARREL_SRC, ISLAND_DIAG_PCT, diag)
log("BARREL tris=%d islands=%s | BODY tris=%d", tri_of(BARREL_SRC), bar_rel, tri_of(BODY0))

BODY_SRC = dlod.new_object_from(BODY0, "BODY_SOLID")
solidify(BODY_SRC, SOLIDIFY)
triangulate(BODY_SRC)
log("BODY solidified tris=%d (%.3f thickness)", tri_of(BODY_SRC), SOLIDIFY)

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

report = {
    "tool": "repair_ladder2_2026_11_24.py",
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
    "barrel": {"capsule": {"x": [2.20, 5.06], "y": -1.10, "y_radius": 0.40,
                           "z_axis": "0.51 - 0.28*(x-3.6)", "z_minus": 0.36, "z_plus": 0.34},
               "source_tris": tri_of(BARREL_SRC), "island_cleanup": bar_rel,
               "budgets": BARREL_BUDGET},
    "rig": {"camera_bbox_source": "HIGH", "views": [v[0] for v in VIEWS],
            "resolution": [1280, 720], "samples": 16, "high_mean_luma": round(luma, 4)},
    "high_renders": [os.path.relpath(p, ROOT) for p in hp],
    "lod": {},
    "errors": [],
}

bake_args = SimpleNamespace(samples_normal=1, samples_ao=8, samples_diffuse=8,
                            cage_scale=0.02, margin=16, tex=2048)


def build(T, mode):
    tag = ("T72B_VOX_%d" % T) if mode == "vox" else (
        "T72B_%d" % T if T == 10000 else "T72B_COL_%d" % T)
    rec = {"target": T, "mode": mode}
    barrel = dlod.new_object_from(BARREL_SRC, tag + "_bar")
    rec["barrel_decimate"] = decimate(barrel, BARREL_BUDGET[T])
    rec["barrel_tris"] = tri_of(barrel)
    body = dlod.new_object_from(BODY_SRC, tag + "_body")
    if mode == "vox":
        vs = VOXEL[T]
        remesh(body, vs)
        rec["voxel"] = vs
        rec["remesh_tris"] = tri_of(body)
        rec["remesh_islands"] = cleanup_islands(body, ISLAND_DIAG_PCT, diag)
    budget = max(120, T - rec["barrel_tris"])
    rec["body_decimate"] = decimate(body, budget)
    rec["body_tris"] = tri_of(body)
    lod = join([body, barrel], tag)
    weld(lod)
    triangulate(lod)
    rec["joined_tris"] = tri_of(lod)
    if rec["joined_tris"] > T:
        rec["final_trim"] = decimate(lod, T)
    rec["islands_before_cleanup"] = island_count(lod)
    rec["island_cleanup"] = cleanup_islands(lod, ISLAND_DIAG_PCT, diag)
    rec["tris"] = tri_of(lod)
    rec["barrel_tris_final"] = barrel_tris(lod)
    rec["budget_ok"] = rec["tris"] <= T
    return lod, rec


def finish(lod, rec, T, mode):
    tag = ("T72B_VOX_%d" % T) if mode == "vox" else (
        "T72B_%d" % T if T == 10000 else "T72B_COL_%d" % T)
    dname = ("lod_vox_%d" % T) if mode == "vox" else (
        "lod_%d" % T if T == 10000 else "lod_col_%d" % T)
    rec["renders_clay"] = [os.path.relpath(p, ROOT)
                           for p in render_clay(lod, os.path.join(REND, tag))]
    # strip inherited UVs, then unwrap once and bake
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


order = [("vox", 10000), ("vox", 5000), ("vox", 2000), ("vox", 1000), ("vox", 500),
         ("col", 10000), ("col", 5000)]
pct = 20
for mode, T in order:
    try:
        lod, rec = build(T, mode)
        rec = finish(lod, rec, T, mode)
        report["lod"]["%s_%d" % (mode, T)] = rec
        log("%s_%d tris=%d barrel=%d islands=%s bake_fill=%s budget_ok=%s",
            mode, T, rec["tris"], rec["barrel_tris_final"], rec["island_cleanup"],
            rec.get("bake_fill"), rec["budget_ok"])
        bpy.data.objects.remove(lod, do_unlink=True)
    except Exception as exc:
        import traceback
        traceback.print_exc()
        report["errors"].append({"lod": "%s_%d" % (mode, T), "error": str(exc)})
    pct = min(95, pct + 8)
    print("KCODE_PROGRESS %s" % json.dumps({"percent": pct, "message": "%s_%d" % (mode, T)}),
          flush=True)

with open(os.path.join(OUT, "pipeline_repair2_2026_11_24.json"), "w") as f:
    json.dump(report, f, indent=1)
log("wrote pipeline_repair2_2026_11_24.json")
print("REPAIR2_OK", flush=True)
