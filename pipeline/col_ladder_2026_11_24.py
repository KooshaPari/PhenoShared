"""Plain-collapse ladder, rebuilt without the Solidify pre-pass, 2026-11-24.

Measured facts that drive this script:
  * welded source -> island cleanup removes 419 debris islands (6,315 tris) and
    the 8-attempt COLLAPSE stall at 6,217 disappears: 10,000 and 4,999 are hit.
  * Solidify(0.05) (needed for the plate, see repair_ladder2) raises the
    collapse floor to ~11,050 tris, so it cannot be used on this path.
  * without Solidify the plate is a single-sided sheet and QEM flattens it to an
    edge-on strip in the collapse LODs. That is stated in the report; it is why
    the shipping ladder does not use this path.
  * COLLAPSE floors at ~4,935 for this mesh (fill_holes does not lift it, a
    second pass does not lift it), so 2k/1k/500 are not produced here.

Builds T72B_10000 and T72B_COL_5000 only, with the protected barrel, renders,
bakes and exports them with the same rig/lights as repair_ladder2.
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
T0 = time.time()
ISLAND_DIAG_PCT = 0.01
BARREL_BUDGET = {10000: 400, 5000: 220}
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
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    n = len(components(bm)); bm.free()
    return n


def cleanup_islands(o, pct, diag):
    bm = bmesh.new(); bm.from_mesh(o.data)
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
    bm.to_mesh(o.data); bm.free(); o.data.update()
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
    dlod.deselect_all(); o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=m.name)
    return {"base": n0, "ratio": round(ratio, 8), "result": tri_of(o)}


def triangulate(o):
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(o.data); bm.free()
    o.data.update()


def split_by_face_mask(base, keep_mask, tag):
    a = dlod.new_object_from(base, tag + "_KEEP")
    b = dlod.new_object_from(base, tag + "_DROP")
    for o, keep in ((a, True), (b, False)):
        bm = bmesh.new(); bm.from_mesh(o.data)
        bm.verts.ensure_lookup_table(); bm.verts.index_update()
        kill = ([f for f in bm.faces if not all(keep_mask[v.index] for v in f.verts)]
                if keep else
                [f for f in bm.faces if all(keep_mask[v.index] for v in f.verts)])
        if kill:
            bmesh.ops.delete(bm, geom=kill, context="FACES")
        loose = [v for v in bm.verts if not v.link_faces]
        if loose:
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bm.to_mesh(o.data); bm.free(); o.data.update()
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
    dlod.deselect_all(); o.select_set(True)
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


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.engine = "CYCLES"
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
log("HIGH tris=%d diag=%.4f", n_high, diag)

BASE = dlod.new_object_from(HIGH, "BASE")
weld(BASE)
triangulate(BASE)
welded = tri_of(BASE)
clean = cleanup_islands(BASE, ISLAND_DIAG_PCT, diag)
log("BASE welded=%d cleanup=%s -> %d islands=%d", welded, clean, tri_of(BASE), island_count(BASE))

m = vert_mask(BASE)
BARREL_SRC, BODY_SRC = split_by_face_mask(BASE, m, "COLSPLIT")
cleanup_islands(BARREL_SRC, ISLAND_DIAG_PCT, diag)
log("BARREL tris=%d BODY tris=%d (no solidify)", tri_of(BARREL_SRC), tri_of(BODY_SRC))

cam, ctr, ext, lights = dlod.setup_rig(mn, mx, 1280, 720, 1.0)
rargs = SimpleNamespace(render_samples=16)
CLAY = clay_material()
set_clay(HIGH, CLAY)
bake_args = SimpleNamespace(samples_normal=1, samples_ao=8, samples_diffuse=8,
                            cage_scale=0.02, margin=16, tex=2048)
report = {"tool": "col_ladder_2026_11_24.py",
          "source": "assets/sketchfab/t72b_tank_only.glb",
          "high_tris": n_high, "welded_tris": welded,
          "island_cleanup": clean, "solidify": 0,
          "note": "plain COLLAPSE path; plate is a single-sided sheet in this path "
                  "and QEM flattens it to an edge-on strip",
          "lod": {}, "errors": []}

for T in (10000, 5000):
    tag = "T72B_%d" % T if T == 10000 else "T72B_COL_%d" % T
    dname = "lod_%d" % T if T == 10000 else "lod_col_%d" % T
    rec = {"target": T, "mode": "collapse"}
    try:
        barrel = dlod.new_object_from(BARREL_SRC, tag + "_bar")
        rec["barrel_decimate"] = decimate(barrel, BARREL_BUDGET[T])
        rec["barrel_tris"] = tri_of(barrel)
        body = dlod.new_object_from(BODY_SRC, tag + "_body")
        rec["body_decimate"] = decimate(body, T - rec["barrel_tris"])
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
        set_clay(lod, CLAY)
        rec["renders_clay"] = [os.path.relpath(p, ROOT) for p in
                               dlod.render_views(lod, os.path.join(REND, tag), cam, ctr,
                                                 ext, rargs, 1280, 720, views=VIEWS)]
        while len(lod.data.uv_layers):
            lod.data.uv_layers.remove(lod.data.uv_layers[0])
        rec["uv"] = dlod.prepare_uv(lod, "never", tag)
        island = dlod.uv_island_mask(lod, "UVBake", size=1024)
        img, brec = dlod.bake_pass(lod, HIGH, "NORMAL", 2048, bake_args, tag, island)
        dlod.build_low_material(lod, None, img, None, "mat_" + tag)
        rec["bake"] = brec
        rec["bake_fill"] = round(1.0 - brec.get("sentinel_fraction", 1.0), 4)
        rec["export"] = dlod.export_lod(lod, os.path.join(OUT, dname), tag, T)
        rec["renders_shaded"] = [os.path.relpath(p, ROOT) for p in
                                 dlod.render_views(lod, os.path.join(REND, tag + "_SHADED"),
                                                   cam, ctr, ext, rargs, 1280, 720,
                                                   views=[("34front", 35.0, 16.0)])]
        log("%s tris=%d barrel=%d islands=%s bake_fill=%s budget_ok=%s",
            tag, rec["tris"], rec["barrel_tris_final"], rec["island_cleanup"],
            rec["bake_fill"], rec["budget_ok"])
        bpy.data.objects.remove(lod, do_unlink=True)
    except Exception as exc:
        import traceback
        traceback.print_exc()
        report["errors"].append({"lod": T, "error": str(exc)})
    report["lod"][str(T)] = rec

with open(os.path.join(OUT, "pipeline_col_2026_11_24.json"), "w") as f:
    json.dump(report, f, indent=1)
log("wrote pipeline_col_2026_11_24.json")
print("COL_OK", flush=True)
