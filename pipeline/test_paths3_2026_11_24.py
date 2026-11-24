"""Path test #3, 2026-11-24. Remaining unknowns.

Q3: does closing the open boundaries (mesh.fill_holes) let plain COLLAPSE go
    below the 4,935-tri floor measured in test_paths2?
Q4: which voxel size makes the voxel path reach <=500 and <=1000 after cleanup?
Q5: does a second collapse pass on an already-collapsed mesh get past a stall?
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


def cleanup(obj, pct, model_diag):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    comps = components(bm)
    nb = len(comps)
    doomed = []
    for comp in comps:
        vs = {v.index for f in comp for v in f.verts}
        co = np.array([bm.verts[i].co[:] for i in vs])
        if np.linalg.norm(co.max(0) - co.min(0)) / model_diag < pct:
            doomed.append(comp)
    if doomed:
        bmesh.ops.delete(bm, geom=[f for c in doomed for f in c], context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    return nb, len(comps) - len(doomed)


def island_count(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    n = len(components(bm))
    bm.free()
    return n


def decimate(obj, target):
    n0 = tri_of(obj)
    ratio = min(1.0, float(target) / n0)
    m = obj.modifiers.new("dec", "DECIMATE")
    m.decimate_type = "COLLAPSE"
    m.ratio = ratio
    m.use_collapse_triangulate = True
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=m.name)
    return ratio, n0, tri_of(obj)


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
cleanup(weld, 0.01, model_diag)
log("Q3 base cleaned tris=%d islands=%d", tri_of(weld), island_count(weld))

# ---- Q3: fill holes then collapse ----
fh = dlod.new_object_from(weld, "FILL")
bpy.ops.object.select_all(action="DESELECT")
fh.select_set(True)
bpy.context.view_layer.objects.active = fh
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
t = time.time()
bpy.ops.mesh.fill_holes(sides=0)
bpy.ops.object.mode_set(mode="OBJECT")
log("Q3 fill_holes %.1fs -> tris=%d islands=%d", time.time() - t, tri_of(fh), island_count(fh))
for T in (2000, 500):
    d = dlod.new_object_from(fh, "Q3_%d" % T)
    ratio, n0, got = decimate(d, T)
    log("Q3 filled collapse ask=%d ratio=%.6f base=%d -> %d islands=%d %s",
        T, ratio, n0, got, island_count(d), "OK" if got <= T else "OVERSHOOT")
    bpy.data.objects.remove(d, do_unlink=True)
bpy.data.objects.remove(fh, do_unlink=True)

# ---- Q5: two-pass collapse past the floor ----
d = dlod.new_object_from(weld, "Q5")
ratio, n0, got = decimate(d, 1000)
log("Q5 pass1 ask=1000 ratio=%.7f -> %d", ratio, got)
if got > 1000:
    ratio2, n0b, got2 = decimate(d, 1000)
    log("Q5 pass2 ask=1000 ratio=%.7f base=%d -> %d islands=%d", ratio2, n0b, got2, island_count(d))
bpy.data.objects.remove(d, do_unlink=True)

# ---- Q4: coarse voxel to reach 500 / 1000 ----
for vs in (0.14, 0.16, 0.20):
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
    nb, na = cleanup(rem, 0.01, model_diag)
    log("Q4 voxel %.2f tris=%d islands %d->%d", vs, tri_of(rem), nb, na)
    for T in (1000, 500):
        d = dlod.new_object_from(rem, "Q4_%g_%d" % (vs, T))
        ratio, n0, got = decimate(d, T)
        log("Q4 vox %.2f ask=%d ratio=%.6f base=%d -> %d islands=%d %s",
            vs, T, ratio, n0, got, island_count(d), "OK" if got <= T else "OVERSHOOT")
        bpy.data.objects.remove(d, do_unlink=True)
    bpy.data.objects.remove(rem, do_unlink=True)

print("DONE_PATHS3", flush=True)
