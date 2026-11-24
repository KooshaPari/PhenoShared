"""repair_ladder_2026_11_24.py -- the repaired T72B proof ladder.

Repairs performed here, all from ONE source mesh (assets/sketchfab/t72b_tank_only.glb):

  1. single-source provenance: HIGH, the voxel ladder and the collapse ladder are
     all built and rendered in one Blender session from one rig, so HIGH is a true
     baseline for every LOD.
  2. island cleanup before and after decimation: delete disconnected components
     whose bbox diagonal is < 1% of the model bbox diagonal (12.6 cm on this
     10.8 m asset). This is also what removes the plain-COLLAPSE stall, which was
     caused by 419-451 debris islands.
  3. gun barrel: segmented out of the welded source by a capsule around the axis
     measured in probe_hist_2026_11_24, carried as its own object with a protected
     triangle budget, then rejoined. The capsule starts inside the hull so the
     seam is occluded.
  4. body: voxel remesh at a fine voxel (>= 0.10, not 0.2-0.5 as before) ->
     island cleanup -> QEM collapse to the remaining budget, retrying coarser
     voxel sizes only if the collapse cannot reach the target.
  5. plain collapse path: welded source -> island cleanup -> QEM collapse, no
     remesh, for the COL ladder.

Everything is exported as .glb + .fbx with a baked normal map, and rendered in
clay with byte-identical camera/lights for HIGH and every LOD, plus a barrel-check
view.

Run: blender -b -P pipeline/repair_ladder_2026_11_24.py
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

ISLAND_DIAG_PCT = 0.01          # delete islands smaller than 1% of model diagonal
BARREL_BUDGET = {10000: 400, 5000: 220, 2000: 100, 1000: 60, 500: 45}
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


def island_count(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    n = len(components(bm))
    bm.free()
    return n


def cleanup_islands(obj, pct, diag):
    """Delete connected components with bbox diagonal < pct * model diagonal.
    Returns dict(before, after, deleted_islands, deleted_tris)."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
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
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    return {"before": nb, "after": nb - len(doomed),
            "deleted_islands": len(doomed), "deleted_tris": tdel}


def axis_z(x):
    return 0.51 - 0.28 * (x - 3.6)


def barrel_mask(co):
    return ((co[:, 0] > 2.20) & (co[:, 0] < 5.06)
            & (np.abs(co[:, 1] + 1.10) < 0.40)
            & (co[:, 2] > axis_z(co[:, 0]) - 0.36)
            & (co[:, 2] < axis_z(co[:, 0]) + 0.34))


def vert_mask(obj):
    co = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
    obj.data.vertices.foreach_get("co", co)
    return barrel_mask(co.reshape(-1, 3).astype(np.float64))


def barrel_tris(obj):
    m = vert_mask(obj)
    return sum(1 for p in obj.data.polygons if all(m[v] for v in p.vertices))


def decimate(obj, target):
    n0 = tri_of(obj)
    if n0 <= target:
        return {"base": n0, "ratio": 1.0, "result": n0}
    ratio = float(target) / n0
    m = obj.modifiers.new("dec", "DECIMATE")
    m.decimate_type = "COLLAPSE"
    m.ratio = ratio
    m.use_collapse_triangulate = True
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=m.name)
    return {"base": n0, "ratio": round(ratio, 8), "result": tri_of(obj)}


def triangulate(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def remesh(obj, vs):
    m = obj.modifiers.new("remesh", "REMESH")
    m.mode = "VOXEL"
    m.voxel_size = vs
    m.use_smooth_shade = False
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=m.name)
    triangulate(obj)


def split_barrel(base, tag):
    """Return (body, barrel) objects split by the barrel capsule."""
    m = vert_mask(base)
    body = dlod.new_object_from(base, tag + "_BODY")
    barrel = dlod.new_object_from(base, tag + "_BARREL")

    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.verts.ensure_lookup_table()
    kill = [f for f in bm.faces if all(m[v.index] for v in f.verts)]
    bmesh.ops.delete(bm, geom=kill, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(body.data)
    bm.free()
    body.data.update()

    bm = bmesh.new()
    bm.from_mesh(barrel.data)
    bm.verts.ensure_lookup_table()
    kill = [f for f in bm.faces if not all(m[v.index] for v in f.verts)]
    bmesh.ops.delete(bm, geom=kill, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(barrel.data)
    bm.free()
    barrel.data.update()

    return body, barrel


def join_objs(objs, name):
    dlod.deselect_all()
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active
    j.name = name
    j.data.name = name + "_mesh"
    return j


def weld_small(obj, th=0.0001):
    dlod.deselect_all()
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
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
    bs.inputs["Metallic"].default_value = 0.0
    return m


def set_clay(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    obj.active_material = mat


# ---------------------------------------------------------------------------
# scene, source
# ---------------------------------------------------------------------------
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
model_diag = float((mx - mn).length)
log("HIGH tris=%d verts=%d diag=%.4f", n_high, len(HIGH.data.vertices), model_diag)
print("KCODE_PROGRESS %s" % json.dumps({"percent": 5, "message": "source imported"}), flush=True)

# welded, island-cleaned base
BASE = dlod.new_object_from(HIGH, "BASE")
weld_small(BASE)
triangulate(BASE)
log("BASE welded tris=%d islands=%d", tri_of(BASE), island_count(BASE))
welded_tris = tri_of(BASE)
clean_base = cleanup_islands(BASE, ISLAND_DIAG_PCT, model_diag)
log("BASE cleanup %s -> tris=%d", clean_base, tri_of(BASE))
n_base = tri_of(BASE)

# barrel split
BODY_SRC, BARREL_SRC = split_barrel(BASE, "SRC")
bar_rel_islands = cleanup_islands(BARREL_SRC, ISLAND_DIAG_PCT, model_diag)
log("split: body tris=%d islands=%d | barrel tris=%d islands=%s barrel_tris_metric=%d",
    tri_of(BODY_SRC), island_count(BODY_SRC), tri_of(BARREL_SRC),
    bar_rel_islands, barrel_tris(BASE))
print("KCODE_PROGRESS %s" % json.dumps({"percent": 10, "message": "barrel segmented"}), flush=True)

# ---------------------------------------------------------------------------
# rig: built from HIGH bbox only, then exposure-calibrated once and frozen
# ---------------------------------------------------------------------------
cam, ctr, ext, lights = dlod.setup_rig(mn, mx, 1280, 720, 1.0)
rargs = SimpleNamespace(render_samples=16)
CLAY = clay_material()
set_clay(HIGH, CLAY)


def mean_luma(path):
    return dlod.mean_luma(path)


def render_clay(obj, prefix):
    set_clay(obj, CLAY)
    return dlod.render_views(obj, prefix, cam, ctr, ext, rargs, 1280, 720, views=VIEWS)


# HIGH render + exposure calibration, once
hp = render_clay(HIGH, os.path.join(REND, "HIGH"))
luma = mean_luma(hp[0])
for _ in range(4):
    if 0.20 <= luma <= 0.52:
        break
    scale = max(0.15, min(6.0, 0.35 / max(luma, 1e-4)))
    log("exposure fix x%.3f (luma %.4f)", scale, luma)
    for L in lights:
        L.data.energy *= scale
    hp = render_clay(HIGH, os.path.join(REND, "HIGH"))
    luma = mean_luma(hp[0])
log("HIGH luma after calibration %.4f (lights frozen from here)", luma)
print("KCODE_PROGRESS %s" % json.dumps({"percent": 15, "message": "HIGH rendered, lights frozen"}), flush=True)

report = {
    "tool": "repair_ladder_2026_11_24.py",
    "blender": bpy.app.version_string,
    "source": "assets/sketchfab/t72b_tank_only.glb",
    "source_tris_blender": n_high,
    "weld_threshold": 0.0001,
    "welded_tris": welded_tris,
    "welded_tris_after_island_cleanup": n_base,
    "island_cleanup": dict(clean_base, threshold_pct=ISLAND_DIAG_PCT * 100,
                          model_diag=round(model_diag, 4),
                          threshold_units=round(ISLAND_DIAG_PCT * model_diag, 4)),
    "barrel": {
        "capsule": {"x": [2.20, 5.06], "y": -1.10, "y_radius": 0.40,
                    "z_axis": "0.51 - 0.28*(x-3.6)", "z_minus": 0.36, "z_plus": 0.34},
        "source_tris": tri_of(BARREL_SRC),
        "island_cleanup": bar_rel_islands,
    },
    "rig": {"camera_bbox_source": "HIGH", "views": [v[0] for v in VIEWS],
            "resolution": [1280, 720], "samples": 16,
            "high_mean_luma": round(luma, 4)},
    "high_renders": [os.path.relpath(p, ROOT) for p in hp],
    "lod": {},
    "errors": [],
}

bake_args = SimpleNamespace(samples_normal=1, samples_ao=8, samples_diffuse=8,
                            cage_scale=0.02, margin=16, tex=2048)


def build_lod(T, mode, vs=None):
    """mode: 'vox' or 'col'. Returns the finished object plus a record."""
    tag = ("T72B_VOX_%d" % T) if mode == "vox" else (
        "T72B_%d" % T if T == 10000 else "T72B_COL_%d" % T)
    budget_barrel = BARREL_BUDGET[T]
    rec = {"target": T, "mode": mode, "barrel_budget": budget_barrel}

    # protected barrel
    barrel = dlod.new_object_from(BARREL_SRC, tag + "_bar")
    rec["barrel_decimate"] = decimate(barrel, budget_barrel)
    rec["barrel_tris"] = tri_of(barrel)
    body_budget = max(120, T - rec["barrel_tris"])

    body = dlod.new_object_from(BODY_SRC, tag + "_body")
    if mode == "vox":
        tries = []
        best = None
        for cand in ([vs] if vs else []) + [0.10, 0.12, 0.14, 0.16, 0.20, 0.24, 0.28, 0.32]:
            if cand in [t[0] for t in tries]:
                continue
            trial = dlod.new_object_from(BODY_SRC, tag + "_try")
            remesh(trial, cand)
            c = cleanup_islands(trial, ISLAND_DIAG_PCT, model_diag)
            r = decimate(trial, body_budget)
            tries.append((cand, tri_of(trial), c, r))
            if best is None or r["result"] < best[1]:
                if best is not None:
                    bpy.data.objects.remove(best[0], do_unlink=True)
                best = (trial, r["result"], cand, c, r)
            else:
                bpy.data.objects.remove(trial, do_unlink=True)
            if r["result"] <= body_budget:
                break
        bpy.data.objects.remove(body, do_unlink=True)
        body, best_tris, rec["voxel"], c, r = best
        rec["voxel_islands"] = c
        rec["voxel_decimate"] = r
        rec["voxel_reached_budget"] = best_tris <= body_budget
        rec["voxel_tries"] = [{"voxel": t[0], "tris": t[1],
                               "islands": t[2]["before"], "after_cleanup": t[2]["after"],
                               "decimated_to": t[3]["result"]} for t in tries]
    else:
        rec["body_decimate"] = decimate(body, body_budget)
    rec["body_tris"] = tri_of(body)

    lod = join_objs([body, barrel], tag)
    weld_small(lod, 0.0001)
    triangulate(lod)
    rec["joined_tris"] = tri_of(lod)
    rec["barrel_tris_after_join"] = barrel_tris(lod)

    if rec["joined_tris"] > T:
        rec["final_trim"] = decimate(lod, T)
        rec["joined_tris"] = tri_of(lod)
    rec["budget_ok"] = rec["joined_tris"] <= T
    rec["islands_before_cleanup"] = island_count(lod)
    c = cleanup_islands(lod, ISLAND_DIAG_PCT, model_diag)
    rec["island_cleanup"] = c
    rec["tris"] = tri_of(lod)
    rec["barrel_tris_final"] = barrel_tris(lod)
    return lod, rec


def finish_lod(lod, rec, T, mode):
    tag = ("T72B_VOX_%d" % T) if mode == "vox" else (
        "T72B_%d" % T if T == 10000 else "T72B_COL_%d" % T)
    lod_dir_name = ("lod_vox_%d" % T) if mode == "vox" else (
        "lod_%d" % T if T == 10000 else "lod_col_%d" % T)
    # clay renders (matched rig)
    rec["renders_clay"] = [os.path.relpath(p, ROOT)
                           for p in render_clay(lod, os.path.join(REND, tag))]
    # bake + material + export
    try:
        uvinfo = dlod.prepare_uv(lod, "never", tag)
        island = dlod.uv_island_mask(lod, "UVBake", size=1024)
        img, brec = dlod.bake_pass(lod, HIGH, "NORMAL", 2048, bake_args, tag, island)
        dlod.build_low_material(lod, None, img, None, "mat_" + tag)
        rec["uv"] = uvinfo
        rec["bake"] = brec
        rec["baked"] = True
    except Exception as exc:
        log("BAKE_FAIL %s: %s", tag, exc)
        rec["bake_error"] = str(exc)
        set_clay(lod, CLAY)
        rec["baked"] = False
    lod_dir = os.path.join(OUT, lod_dir_name)
    rec["export"] = dlod.export_lod(lod, lod_dir, tag, T)
    # one shaded render to show the bake
    try:
        sp = dlod.render_views(lod, os.path.join(REND, tag + "_SHADED"), cam, ctr, ext,
                               rargs, 1280, 720, views=[("34front", 35.0, 16.0)])
        rec["renders_shaded"] = [os.path.relpath(p, ROOT) for p in sp]
    except Exception as exc:
        rec["shaded_error"] = str(exc)
    return rec


# ---------------------------------------------------------------------------
# ladders
# ---------------------------------------------------------------------------
order = [("vox", 10000), ("vox", 5000), ("vox", 2000), ("vox", 1000), ("vox", 500),
         ("col", 10000), ("col", 5000)]
pct = 20
for mode, T in order:
    try:
        lod, rec = build_lod(T, mode)
        rec = finish_lod(lod, rec, T, mode)
        report["lod"]["%s_%d" % (mode, T)] = rec
        log("%s_%d tris=%d barrel=%d islands %s", mode, T, rec["tris"],
            rec["barrel_tris_final"], rec["island_cleanup"])
        bpy.data.objects.remove(lod, do_unlink=True)
    except Exception as exc:
        import traceback
        traceback.print_exc()
        report["errors"].append({"lod": "%s_%d" % (mode, T), "error": str(exc)})
    pct = min(95, pct + 8)
    print("KCODE_PROGRESS %s" % json.dumps({"percent": pct, "message": "ladder %s_%d" % (mode, T)}), flush=True)

with open(os.path.join(OUT, "pipeline_repair_2026_11_24.json"), "w") as f:
    json.dump(report, f, indent=1)
log("wrote pipeline_repair_2026_11_24.json")
print("REPAIR_OK", os.path.join(OUT, "pipeline_repair_2026_11_24.json"), flush=True)
