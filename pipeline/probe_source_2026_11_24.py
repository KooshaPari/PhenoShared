"""Diagnostics for the T72B repair, 2026-11-24.

Answers, with numbers:
  1. source bbox / scale
  2. loose-part (connected island) count of the welded source at several weld thresholds
  3. per-island tri counts for the welded source (how much of the mesh is debris)
  4. where the gun barrel is (extreme point + axis probe)
  5. why DECIMATE/COLLAPSE floors at 6,217 (island floor vs weld threshold vs cleanup)
"""
import bpy, bmesh, os, sys
import numpy as np
from mathutils import Vector

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod

SRC = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")


def tri_of(obj):
    me = obj.data
    me.calc_loop_triangles()
    return len(me.loop_triangles)


def islands(obj):
    """Return list of (tri_count, bbox_min, bbox_max) per connected component."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.verts.ensure_lookup_table()
    seen = set()
    out = []
    for f0 in bm.faces:
        if f0.index in seen:
            continue
        stack = [f0]
        comp = []
        seen.add(f0.index)
        while stack:
            f = stack.pop()
            comp.append(f)
            for e in f.edges:
                for g in e.link_faces:
                    if g.index not in seen:
                        seen.add(g.index)
                        stack.append(g)
        vs = set()
        for f in comp:
            for v in f.verts:
                vs.add(v.index)
        co = np.array([bm.verts[i].co[:] for i in vs])
        out.append((len(comp), co.min(0), co.max(0)))
    bm.free()
    return out


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
print("MESH_OBJECTS", [(o.name, len(o.data.polygons)) for o in meshes], flush=True)
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1:
    bpy.ops.object.join()
src = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
print("RAW tris=%d verts=%d" % (tri_of(src), len(src.data.vertices)), flush=True)

mn, mx = dlod.bbox_world(src)
print("BBOX_MIN", ["%.4f" % v for v in mn], flush=True)
print("BBOX_MAX", ["%.4f" % v for v in mx], flush=True)
print("BBOX_DIM", ["%.4f" % v for v in (mx - mn)], flush=True)

# Loose parts on the raw imported mesh
raw_isl = islands(src)
print("RAW_ISLANDS", len(raw_isl), "tris_total", sum(i[0] for i in raw_isl), flush=True)
raw_isl.sort(reverse=True, key=lambda i: i[0])
print("RAW_TOP10", [i[0] for i in raw_isl[:10]], flush=True)
print("RAW_ISLANDS_LE_4TRIS", sum(1 for i in raw_isl if i[0] <= 4), flush=True)
print("RAW_ISLANDS_LE_20TRIS", sum(1 for i in raw_isl if i[0] <= 20), flush=True)

# Weld then re-check
for th in (0.0001, 0.001, 0.01, 0.05):
    dup = dlod.new_object_from(src, "W_%g" % th)
    bpy.ops.object.select_all(action="DESELECT")
    dup.select_set(True)
    bpy.context.view_layer.objects.active = dup
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=th)
    bpy.ops.object.mode_set(mode="OBJECT")
    bm = bmesh.new(); bm.from_mesh(dup.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(dup.data); bm.free()
    isl = islands(dup)
    isl.sort(reverse=True, key=lambda i: i[0])
    print("WELD %g tris=%d islands=%d top=%s le4=%d le20=%d"
          % (th, tri_of(dup), len(isl), [i[0] for i in isl[:6]],
             sum(1 for i in isl if i[0] <= 4), sum(1 for i in isl if i[0] <= 20)),
          flush=True)
    # collapse floor test at target 5000
    d = dup.modifiers.new("d", "DECIMATE")
    d.decimate_type = "COLLAPSE"
    d.ratio = min(1.0, 5000.0 / max(tri_of(dup), 1))
    d.use_collapse_triangulate = True
    bpy.ops.object.select_all(action="DESELECT")
    dup.select_set(True)
    bpy.context.view_layer.objects.active = dup
    bpy.ops.object.modifier_apply(modifier=d.name)
    print("WELD %g -> collapse ratio %.6f gives %d tris" % (th, d.ratio, tri_of(dup)), flush=True)
    dlod.delete_object(dup)

# Barrel probe: farthest points from centroid in each horizontal direction
co = np.empty(len(src.data.vertices) * 3, dtype=np.float32)
src.data.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
ctr = (mn + mx) * 0.5
print("CENTER", ["%.4f" % v for v in ctr], flush=True)
for axis, nm in ((0, "X"), (1, "Y"), (2, "Z")):
    i_min = int(co[:, axis].argmin()); i_max = int(co[:, axis].argmax())
    print("EXTREME_%s min=%s (v%d) max=%s (v%d)"
          % (nm, ["%.4f" % v for v in co[i_min]], i_min,
             ["%.4f" % v for v in co[i_max]], i_max), flush=True)
# Longest horizontal extent of points above ground
print("DONE_PROBE", flush=True)
