"""Second barrel probe, 2026-11-24: the -X side.

The first probe showed the base plate occupies x[-0.65, 5.80] and the hull
reaches x=-5.00, so the gun barrel points along -X. This probe:
  1. slices the mesh in -X and reports the narrow cluster per slice
  2. builds a capsule candidate around the fitted line
  3. renders ONLY the candidate geometry (2 views) so the selection can be
     confirmed visually as "the gun barrel".
"""
import bpy, bmesh, sys, os
import numpy as np
from types import SimpleNamespace

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod

SRC = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")
OUT = os.path.join(ROOT, "out", "t72b", "probe")
os.makedirs(OUT, exist_ok=True)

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
src.data.calc_loop_triangles()
print("SRC tris=%d" % len(src.data.loop_triangles), flush=True)

co = np.empty(len(src.data.vertices) * 3, dtype=np.float32)
src.data.vertices.foreach_get("co", co)
co = co.reshape(-1, 3).astype(np.float64)

for x0 in np.arange(-5.2, -0.4, 0.2):
    band = co[(co[:, 0] >= x0) & (co[:, 0] < x0 + 0.2)]
    if len(band) == 0:
        print("SLICE x=%6.2f..%6.2f count=0" % (x0, x0 + 0.2), flush=True)
        continue
    print("SLICE x=%6.2f..%6.2f count=%6d y[%6.3f,%6.3f] z[%6.3f,%6.3f] ymed=%6.3f zmed=%6.3f"
          % (x0, x0 + 0.2, len(band), band[:, 1].min(), band[:, 1].max(),
             band[:, 2].min(), band[:, 2].max(),
             np.median(band[:, 1]), np.median(band[:, 2])), flush=True)

# Candidate axis: from the slice medians in the -X tail
pts = []
for x0 in np.arange(-5.1, -1.0, 0.1):
    band = co[(co[:, 0] >= x0) & (co[:, 0] < x0 + 0.1)]
    if len(band) < 20:
        continue
    pts.append((x0, np.median(band[:, 1]), np.median(band[:, 2]), len(band)))
print("MEDIANS", ["x=%.2f y=%.3f z=%.3f n=%d" % p for p in pts], flush=True)

xs = np.array([p[0] for p in pts])
ys = np.array([p[1] for p in pts])
zs = np.array([p[2] for p in pts])
# fit only the tail (x < -2.0) where the barrel is alone
tail = xs < -2.0
if tail.sum() >= 3:
    fy = np.polyfit(xs[tail], ys[tail], 1)
    fz = np.polyfit(xs[tail], zs[tail], 1)
    print("AXIS y=%.4f*x+%.4f  z=%.4f*x+%.4f  (n=%d)"
          % (fy[0], fy[1], fz[0], fz[1], int(tail.sum())), flush=True)
else:
    fy = np.array([0.0, -0.25]); fz = np.array([0.0, 1.2])
    print("AXIS fallback", flush=True)

# Distance of every vertex to the axis line, over the forward region x < -1.6
def axis_y(x): return fy[0] * x + fy[1]
def axis_z(x): return fz[0] * x + fz[1]

xmin_sel, xmax_sel, rad = -5.2, -1.6, 0.34
dy = co[:, 1] - axis_y(co[:, 0])
dz = co[:, 2] - axis_z(co[:, 0])
r = np.sqrt(dy * dy + dz * dz)
sel_v = (co[:, 0] < xmax_sel) & (co[:, 0] > xmin_sel) & (r < rad)
print("CANDIDATE verts=%d of %d" % (int(sel_v.sum()), len(co)), flush=True)

# Build a selection-only copy
bm = bmesh.new()
bm.from_mesh(src.data)
bm.verts.ensure_lookup_table()
keep = set(np.nonzero(sel_v)[0].tolist())
for v in list(bm.verts):
    if v.index not in keep:
        bm.verts.remove(v)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if any(v.index not in keep for v in f.verts)], context="FACES")
cand = bpy.data.meshes.new("CANDIDATE")
bm.to_mesh(cand)
bm.free()
cand.calc_loop_triangles()
cobj = bpy.data.objects.new("CANDIDATE", cand)
bpy.context.scene.collection.objects.link(cobj)
print("CANDIDATE tris=%d" % len(cand.loop_triangles), flush=True)

mn, mx = dlod.bbox_world(src)
cam, ctr, ext, lights = dlod.setup_rig(mn, mx, 1280, 720, 2.0)
args = SimpleNamespace(render_samples=16)
for o in bpy.context.scene.objects:
    if o.type == "MESH":
        o.hide_render = (o != cobj)
cobj.hide_render = False
paths = dlod.render_views(cobj, os.path.join(OUT, "CANDIDATE"), cam, ctr, ext, args, 1280, 720)
print("RENDERED", paths, flush=True)
print("DONE_BARREL2", flush=True)
