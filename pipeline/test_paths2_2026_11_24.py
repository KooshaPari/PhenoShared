"""Focused path test #2, 2026-11-24.

Fixes the measurement bug of test_paths (modifier.ratio read after apply) and
answers exactly two questions:

  Q1 plain collapse: from the welded source, after deleting disconnected islands
     whose bbox diagonal is < 1% of the model diagonal, does COLLAPSE reach
     5000 / 2000 / 1000 / 500? Record requested vs actual for every ratio.
  Q2 body path: voxel remesh at 0.10 and 0.12, island cleanup, then collapse to
     10000/5000/2000/1000/500. Record islands before/after cleanup and the
     actual counts.
"""
import bpy, bmesh, os, sys, time
import numpy as np

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod

SRC = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")
T0 = time.time()


def log(msg, *a):
    print("[%6.1fs] %s" % (time.time() - T0, msg % a if a else msg), flush=True)


def tri_of(o):
    o.data.calc_loop_triangles()
    return len(o.data.loop_triangles)


def components(bm):
    bm.verts.ensure_lookup_table()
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


def islands_and_cleanup(obj, min_diag_pct, model_diag):
    """Delete islands whose bbox diagonal < min_diag_pct of the model diagonal.
    Returns (n_before, n_after, tris_deleted)."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    comps = components(bm)
    n_before = len(comps)
    doomed = []
    for comp in comps:
        vs = {v.index for f in comp for v in f.verts}
        co = np.array([bm.verts[i].co[:] for i in vs])
        if np.linalg.norm(co.max(0) - co.min(0)) / model_diag < min_diag_pct:
            doomed.append(comp)
    tdel = sum(len(c) for c in doomed)
    if doomed:
        bmesh.ops.delete(bm, geom=[f for c in doomed for f in c], context="FACES")
    # drop now-loose verts
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    return n_before, n_before - len(doomed), tdel


def island_count(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    n = len(components(bm))
    bm.free()
    return n


def decimate_copy(src, target, tag):
    n0 = tri_of(src)
    ratio = min(1.0, float(target) / n0)
    d = dlod.new_object_from(src, tag)
    m = d.modifiers.new("dec", "DECIMATE")
    m.decimate_type = "COLLAPSE"
    m.ratio = ratio
    m.use_collapse_triangulate = True
    bpy.ops.object.select_all(action="DESELECT")
    d.select_set(True)
    bpy.context.view_layer.objects.active = d
    bpy.ops.object.modifier_apply(modifier=m.name)
    return d, ratio, n0, tri_of(d)


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
if len(objs) > 1:
    bpy.ops.object.join()
src = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
mn, mx = dlod.bbox_world(src)
model_diag = float((mx - mn).length)

weld = dlod.new_object_from(src, "WELD")
bpy.ops.object.select_all(action="DESELECT")
weld.select_set(True)
bpy.context.view_layer.objects.active = weld
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.0001)
bpy.ops.object.mode_set(mode="OBJECT")
log("welded tris=%d islands=%d", tri_of(weld), island_count(weld))

# ---------------- Q1: plain collapse ----------------
for pct in (0.005, 0.01, 0.02):
    d = dlod.new_object_from(weld, "Q1_%g" % pct)
    nb, na, tdel = islands_and_cleanup(d, pct, model_diag)
    log("Q1 clean pct=%.3f islands %d->%d deleted_tris=%d tris=%d", pct, nb, na, tdel, tri_of(d))
    bpy.data.objects.remove(d, do_unlink=True)

clean = dlod.new_object_from(weld, "CLEAN")
islands_and_cleanup(clean, 0.01, model_diag)
log("Q1 base cleaned tris=%d islands=%d", tri_of(clean), island_count(clean))
for T in (10000, 5000, 2000, 1000, 500):
    d, ratio, n0, got = decimate_copy(clean, T, "Q1_%d" % T)
    log("Q1 collapse ask=%5d ratio=%.7f base=%d -> %d  islands=%d  %s",
        T, ratio, n0, got, island_count(d), "OK" if got <= T else "OVERSHOOT")
    bpy.data.objects.remove(d, do_unlink=True)

# ---------------- Q2: voxel body path ----------------
for vs in (0.10, 0.12):
    rem = dlod.new_object_from(weld, "REM_%g" % vs)
    bpy.ops.object.select_all(action="DESELECT")
    rem.select_set(True)
    bpy.context.view_layer.objects.active = rem
    m = rem.modifiers.new("remesh", "REMESH")
    m.mode = "VOXEL"
    m.voxel_size = vs
    bpy.ops.object.modifier_apply(modifier=m.name)
    bm = bmesh.new()
    bm.from_mesh(rem.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(rem.data)
    bm.free()
    rem.data.update()
    nb, na, tdel = islands_and_cleanup(rem, 0.01, model_diag)
    log("Q2 voxel %.2f -> %d tris; islands %d->%d (deleted %d tris)",
        vs, tri_of(rem), nb, na, tdel)
    for T in (10000, 5000, 2000, 1000, 500):
        d, ratio, n0, got = decimate_copy(rem, T, "Q2_%g_%d" % (vs, T))
        log("Q2 vox %.2f ask=%5d ratio=%.6f base=%d -> %d islands=%d %s",
            vs, T, ratio, n0, got, island_count(d), "OK" if got <= T else "OVERSHOOT")
        bpy.data.objects.remove(d, do_unlink=True)
    bpy.data.objects.remove(rem, do_unlink=True)

print("DONE_PATHS2", flush=True)
