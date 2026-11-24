"""Final design test, 2026-11-24.

Decides, with renders, the two open choices:
  A. how to carry the base plate: identified as islands that are flat in z and
     wide in x/y, then decimated on its own with plain QEM (no voxel remesh).
  B. body voxel size for the 500 and 1000 LODs: coarse (0.28 / 0.24) or a
     moderate remesh (0.16) followed by hard QEM.

Everything is composed the same way the final ladder will be: body + barrel +
plate, joined.
"""
import bpy, bmesh, os, sys
from types import SimpleNamespace
import numpy as np

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod

SRC = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")
OUT = os.path.join(ROOT, "out", "t72b", "probe")
os.makedirs(OUT, exist_ok=True)
BARREL_BUDGET = {1000: 60, 500: 45}
PLATE_BUDGET = 32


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


def decimate(o, target):
    n0 = tri_of(o)
    if n0 <= target:
        return n0
    m = o.modifiers.new("dec", "DECIMATE")
    m.decimate_type = "COLLAPSE"
    m.ratio = float(target) / n0
    m.use_collapse_triangulate = True
    dlod.deselect_all()
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=m.name)
    return tri_of(o)


def axis_z(x):
    return 0.51 - 0.28 * (x - 3.6)


def barrel_mask(co):
    return ((co[:, 0] > 2.20) & (co[:, 0] < 5.06)
            & (np.abs(co[:, 1] + 1.10) < 0.40)
            & (co[:, 2] > axis_z(co[:, 0]) - 0.36)
            & (co[:, 2] < axis_z(co[:, 0]) + 0.34))


def vert_co(o):
    co = np.empty(len(o.data.vertices) * 3, dtype=np.float32)
    o.data.vertices.foreach_get("co", co)
    return co.reshape(-1, 3).astype(np.float64)


def delete_faces(o, mask):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.verts.ensure_lookup_table()
    bm.verts.index_update()
    kill = [f for f in bm.faces if all(mask[v.index] for v in f.verts)]
    if kill:
        bmesh.ops.delete(bm, geom=kill, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()


def keep_faces(o, mask):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.verts.ensure_lookup_table()
    bm.verts.index_update()
    kill = [f for f in bm.faces if not all(mask[v.index] for v in f.verts)]
    if kill:
        bmesh.ops.delete(bm, geom=kill, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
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
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(o.data); bm.free()
    o.data.update()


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
    if doomed:
        bmesh.ops.delete(bm, geom=[f for c in doomed for f in c], context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()
    return nb, nb - len(doomed)


def join(objs, name):
    dlod.deselect_all()
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active
    j.name = name
    return j


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
if len(objs) > 1:
    bpy.ops.object.join()
H = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
mn, mx = dlod.bbox_world(H)
diag = float((mx - mn).length)

BASE = dlod.new_object_from(H, "BASE")
dlod.deselect_all()
BASE.select_set(True)
bpy.context.view_layer.objects.active = BASE
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.0001)
bpy.ops.object.mode_set(mode="OBJECT")
cleanup_islands(BASE, 0.01, diag)

# ---- plate identification -------------------------------------------------
bm = bmesh.new()
bm.from_mesh(BASE.data)
bmesh.ops.triangulate(bm, faces=bm.faces[:])
comps = components(bm)
plate_verts = np.zeros(len(bm.verts), dtype=bool)
plate_rows = []
for comp in comps:
    vs = sorted({v.index for f in comp for v in f.verts})
    co = np.array([bm.verts[i].co[:] for i in vs])
    d = co.max(0) - co.min(0)
    zfrac = d[2] / diag
    xy = max(d[0], d[1]) / diag
    if zfrac < 0.05 and xy > 0.20 and co[:, 2].mean() < 0.40:
        plate_verts[vs] = True
        plate_rows.append((len(comp), d, co.mean(0)))
bm.free()
print("PLATE islands=%d tris=%d" % (len(plate_rows), sum(r[0] for r in plate_rows)), flush=True)
for r in plate_rows:
    print("   plate island tris=%d dim=(%.3f,%.3f,%.3f) ctr=(%.3f,%.3f,%.3f)"
          % (r[0], r[1][0], r[1][1], r[1][2], r[2][0], r[2][1], r[2][2]), flush=True)

PLATE = dlod.new_object_from(BASE, "PLATE")
keep_faces(PLATE, plate_verts)
TANK = dlod.new_object_from(BASE, "TANK")
delete_faces(TANK, plate_verts)
print("PLATE tris=%d  TANK tris=%d" % (tri_of(PLATE), tri_of(TANK)), flush=True)
plate_low = decimate(PLATE, PLATE_BUDGET)
print("PLATE decimated to %d tris" % plate_low, flush=True)

# barrel from tank
tco = vert_co(TANK)
bmask = barrel_mask(tco)
BARREL = dlod.new_object_from(TANK, "BARREL")
keep_faces(BARREL, bmask)
BODY = dlod.new_object_from(TANK, "BODY")
delete_faces(BODY, bmask)
cleanup_islands(BARREL, 0.01, diag)
print("BARREL tris=%d islands  BODY tris=%d" % (tri_of(BARREL), tri_of(BODY)), flush=True)

cam, ctr, ext, lights = dlod.setup_rig(mn, mx, 1280, 720, 3.0)
args = SimpleNamespace(render_samples=12)
CLAY = bpy.data.materials.new("CLAY")
CLAY.use_nodes = True
bs = next(x for x in CLAY.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
bs.inputs["Base Color"].default_value = (0.42, 0.43, 0.45, 1.0)
bs.inputs["Roughness"].default_value = 0.52

for vs, T in ((0.16, 500), (0.28, 500), (0.16, 1000), (0.24, 1000)):
    body = dlod.new_object_from(BODY, "B_%g_%d" % (vs, T))
    remesh(body, vs)
    n_rem = tri_of(body)
    cs = cleanup_islands(body, 0.01, diag)
    bar = dlod.new_object_from(BARREL, "K_%g_%d" % (vs, T))
    bt = decimate(bar, BARREL_BUDGET[T])
    budget = T - bt
    got = decimate(body, budget)
    pl = dlod.new_object_from(PLATE, "P_%g_%d" % (vs, T))
    pt = decimate(pl, PLATE_BUDGET)
    lod = join([body, bar, pl], "L_%g_%d" % (vs, T))
    print("CAND vs=%.2f T=%d remesh=%d islands %s body=%d barrel=%d plate=%d total=%d"
          % (vs, T, n_rem, cs, got, bt, pt, tri_of(lod)), flush=True)
    lod.data.materials.clear()
    lod.data.materials.append(CLAY)
    dlod.render_views(lod, os.path.join(OUT, "F_%g_%d" % (vs, T)), cam, ctr, ext, args,
                      1280, 720, views=[("34front", 35.0, 16.0), ("side", 90.0, 6.0)])
    bpy.data.objects.remove(lod, do_unlink=True)

# plate-only render
PLATE.data.materials.clear()
PLATE.data.materials.append(CLAY)
dlod.render_views(PLATE, os.path.join(OUT, "PLATE_HI"), cam, ctr, ext, args, 1280, 720,
                  views=[("34front", 35.0, 16.0)])
print("DONE_FINALDESIGN", flush=True)
