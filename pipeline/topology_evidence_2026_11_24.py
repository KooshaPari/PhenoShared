"""Topology evidence for the plain-collapse floor, 2026-11-24.

Counts, on the welded + island-cleaned scan (the input the plain-collapse path
uses):
  tris, verts, edges
  boundary edges (1 linked face)
  non-manifold edges (>2 linked faces)
  wire edges (0 linked faces)
  islands
and repeats the 2,000-tri collapse request to show the floor on the same data.

Run: blender -b -P pipeline/topology_evidence_2026_11_24.py
"""
import bpy, bmesh, os, sys
import numpy as np

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod

SRC = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")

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
diag = float((mx - mn).length)

base = dlod.new_object_from(src, "BASE")
dlod.deselect_all()
base.select_set(True)
bpy.context.view_layer.objects.active = base
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.0001)
bpy.ops.object.mode_set(mode="OBJECT")

# island cleanup, same rule as the repair pipeline
bm = bmesh.new()
bm.from_mesh(base.data)
bmesh.ops.triangulate(bm, faces=bm.faces[:])
bm.verts.ensure_lookup_table()
bm.faces.ensure_lookup_table()
bm.verts.index_update()
bm.faces.index_update()
seen = set()
comps = []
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
    comps.append(comp)
doomed = []
for comp in comps:
    vs = {v.index for f in comp for v in f.verts}
    co = np.array([bm.verts[i].co[:] for i in vs])
    if np.linalg.norm(co.max(0) - co.min(0)) / diag < 0.01:
        doomed.append(comp)
if doomed:
    bmesh.ops.delete(bm, geom=[f for c in doomed for f in c], context="FACES")
loose = [v for v in bm.verts if not v.link_faces]
if loose:
    bmesh.ops.delete(bm, geom=loose, context="VERTS")
bm.verts.ensure_lookup_table()
bm.edges.ensure_lookup_table()
bm.faces.ensure_lookup_table()
n_tris = len(bm.faces)
n_verts = len(bm.verts)
n_edges = len(bm.edges)
boundary = sum(1 for e in bm.edges if len(e.link_faces) == 1)
nonman = sum(1 for e in bm.edges if len(e.link_faces) > 2)
wire = sum(1 for e in bm.edges if len(e.link_faces) == 0)
bm.to_mesh(base.data)
bm.free()
base.data.update()
bm2 = bmesh.new()
bm2.from_mesh(base.data)
bmesh.ops.triangulate(bm2, faces=bm2.faces[:])
bm2.to_mesh(base.data)
bm2.free()
base.data.update()
base.data.calc_loop_triangles()

print("TOPO welded+cleaned: tris=%d verts=%d edges=%d boundary_edges=%d nonmanifold_edges=%d wire_edges=%d islands_after=%d islands_before=%d deleted_islands=%d"
      % (n_tris, n_verts, n_edges, boundary, nonman, wire, len(comps) - len(doomed),
         len(comps), len(doomed)), flush=True)
print("TOPO ratios: boundary=%.1f%% of edges, nonmanifold=%.2f%% of edges"
      % (100.0 * boundary / n_edges, 100.0 * nonman / n_edges), flush=True)

# same floor check on this exact object
d = dlod.new_object_from(base, "FLOOR")
dlod.deselect_all()
d.select_set(True)
bpy.context.view_layer.objects.active = d
d.data.calc_loop_triangles()
n0 = len(d.data.loop_triangles)
m = d.modifiers.new("dec", "DECIMATE")
m.decimate_type = "COLLAPSE"
m.ratio = 2000.0 / n0
m.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier=m.name)
d.data.calc_loop_triangles()
print("TOPO collapse ask=2000 base=%d ratio=%.8f -> %d tris" % (n0, 2000.0 / n0,
                                                                len(d.data.loop_triangles)),
      flush=True)
print("DONE_TOPO", flush=True)
