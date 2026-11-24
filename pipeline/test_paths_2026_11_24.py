"""Path test for the 2026-11-24 repair.

Tests, without rendering:
  A. voxel remesh at several fine sizes -> tri count, island count
  B. QEM collapse from each remesh to 10000/5000/2000/1000/500 -> actual tris,
     island count, barrel-capsule triangle count
  C. the plain-collapse path on the welded raw mesh -> the stall floor, and the
     same after island cleanup, to explain why it stalls

Barrel capsule (derived in probe_hist_2026_11_24.py from the 1.3M-vert cloud):
  y(x) = -1.10 ; z(x) = 0.51 - 0.28*(x-3.6) ; x in [2.6, 5.05] ; r <= 0.35
"""
import bpy, bmesh, os, sys, time
import numpy as np

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod

SRC = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")
T0 = time.time()


def log(*a):
    print("[%.1fs]" % (time.time() - T0), *a, flush=True)


def tri_of(o):
    o.data.calc_loop_triangles()
    return len(o.data.loop_triangles)


def axis_z(x):
    return 0.51 - 0.28 * (x - 3.6)


def barrel_mask_from_verts(o):
    co = np.empty(len(o.data.vertices) * 3, dtype=np.float32)
    o.data.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3).astype(np.float64)
    m = ((co[:, 0] > 2.6) & (co[:, 0] < 5.05)
         & (np.abs(co[:, 1] + 1.10) < 0.38)
         & (co[:, 2] > axis_z(co[:, 0]) - 0.34)
         & (co[:, 2] < axis_z(co[:, 0]) + 0.32))
    return m


def barrel_tris(o):
    m = barrel_mask_from_verts(o)
    n = 0
    for p in o.data.polygons:
        if all(m[v] for v in p.vertices):
            n += 1
    return n


def island_stats(o, model_diag, min_diag_pct=0.0):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.verts.ensure_lookup_table()
    seen = set()
    rows = []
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
        vs = {v.index for f in comp for v in f.verts}
        co = np.array([bm.verts[i].co[:] for i in vs])
        diag = float(np.linalg.norm(co.max(0) - co.min(0)))
        rows.append((len(comp), diag / model_diag))
    bm.free()
    rows.sort(reverse=True)
    return rows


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
log("source tris=%d diag=%.3f" % (tri_of(src), model_diag))
log("source barrel_tris=%d" % barrel_tris(src))

weld = dlod.new_object_from(src, "WELD")
bpy.ops.object.select_all(action="DESELECT")
weld.select_set(True)
bpy.context.view_layer.objects.active = weld
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.0001)
bpy.ops.object.mode_set(mode="OBJECT")
log("welded tris=%d barrel_tris=%d" % (tri_of(weld), barrel_tris(weld)))

# ---- C: plain collapse stall, and after island cleanup -------------------
for tag, clean in (("raw_weld", False), ("island_cleanup", True)):
    d = dlod.new_object_from(weld, "C_" + tag)
    if clean:
        bm = bmesh.new()
        bm.from_mesh(d.data)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        # delete components smaller than 1% of the model diagonal
        bm.verts.ensure_lookup_table()
        seen = set()
        doomed = []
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
            vs = {v.index for f in comp for v in f.verts}
            co = np.array([bm.verts[i].co[:] for i in vs])
            if np.linalg.norm(co.max(0) - co.min(0)) / model_diag < 0.01:
                doomed.append(comp)
        n_del = len(doomed)
        t_del = sum(len(c) for c in doomed)
        geom = [f for comp in doomed for f in comp]
        bmesh.ops.delete(bm, geom=geom, context="FACES")
        bm.to_mesh(d.data)
        bm.free()
        log("island_cleanup deleted %d islands / %d tris -> %d tris" % (n_del, t_del, tri_of(d)))
    n0 = tri_of(d)
    for T in (5000, 2000):
        m = d.modifiers.new("d%d" % T, "DECIMATE")
        m.decimate_type = "COLLAPSE"
        m.ratio = float(T) / n0
        m.use_collapse_triangulate = True
        bpy.ops.object.select_all(action="DESELECT")
        d.select_set(True)
        bpy.context.view_layer.objects.active = d
        bpy.ops.object.modifier_apply(modifier=m.name)
        got = tri_of(d)
        log("  %s collapse ask=%d ratio=%.6f -> %d tris  (overshoot %+d)" % (tag, T, m.ratio, got, got - T))
        # restore for next target
        bpy.data.objects.remove(d, do_unlink=True)
        d = dlod.new_object_from(weld, "C_%s_%d" % (tag, T))
        if clean:
            # re-apply the same cleanup cheaply by copying the cleaned mesh is complex;
            # skip second target for the cleaned case
            break
    bpy.data.objects.remove(d, do_unlink=True)

# ---- A/B: fine voxel remesh then collapse --------------------------------
for vs in (0.04, 0.05, 0.06, 0.08):
    rem = dlod.new_object_from(weld, "REM_%g" % vs)
    bpy.ops.object.select_all(action="DESELECT")
    rem.select_set(True)
    bpy.context.view_layer.objects.active = rem
    m = rem.modifiers.new("remesh", "REMESH")
    m.mode = "VOXEL"
    m.voxel_size = vs
    m.use_smooth_shade = False
    bpy.ops.object.modifier_apply(modifier=m.name)
    bm = bmesh.new()
    bm.from_mesh(rem.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(rem.data)
    bm.free()
    n = tri_of(rem)
    isl = island_stats(rem, model_diag)
    log("voxel %.2f -> %d tris islands=%d biggest=%.1f%% barrel_tris=%d"
        % (vs, n, len(isl), isl[0][1] * 100, barrel_tris(rem)))
    for T in (10000, 5000, 2000, 1000, 500):
        d = dlod.new_object_from(rem, "L_%g_%d" % (vs, T))
        md = d.modifiers.new("dec", "DECIMATE")
        md.decimate_type = "COLLAPSE"
        md.ratio = min(1.0, float(T) / n)
        md.use_collapse_triangulate = True
        bpy.ops.object.select_all(action="DESELECT")
        d.select_set(True)
        bpy.context.view_layer.objects.active = d
        bpy.ops.object.modifier_apply(modifier=md.name)
        got = tri_of(d)
        isl = island_stats(d, model_diag)
        small = [r for r in isl if r[1] < 0.05]
        log("   vox %.2f T=%5d -> %5d tris islands=%3d (diag<5%%: %3d, %d tris) barrel_tris=%3d"
            % (vs, T, got, len(isl), len(small), sum(r[0] for r in small), barrel_tris(d)))
        bpy.data.objects.remove(d, do_unlink=True)
    bpy.data.objects.remove(rem, do_unlink=True)

print("DONE_PATHS", flush=True)
