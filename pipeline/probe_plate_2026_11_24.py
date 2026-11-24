"""Plate survival test, 2026-11-24.

The base plate is welded to the tank (not a separate island), is largely a
single-sided sheet, and QEM collapse flattens it into edge-on slivers. Two
candidate cures, both applied to the BODY before the collapse:

  A. DECIMATE/PLANAR pre-pass (angle 10 deg) - merges coplanar faces first, so
     the flat surfaces survive as large triangles instead of collapsing to a
     zero-thickness strip.
  B. SOLIDIFY 0.05 before the voxel remesh - makes the sheet a real slab before
     voxelisation.

Renders 500-tri candidates for both plus a no-pre-pass control.
"""
import bpy, bmesh, os, sys
from types import SimpleNamespace
import numpy as np

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod

SRC = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")
OUT = os.path.join(ROOT, "out", "t72b", "probe")


def tri_of(o):
    o.data.calc_loop_triangles()
    return len(o.data.loop_triangles)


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


def planar(o, angle_deg):
    m = o.modifiers.new("planar", "DECIMATE")
    m.decimate_type = "DISSOLVE"
    m.angle_limit = np.radians(angle_deg)
    m.use_dissolve_boundaries = False
    dlod.deselect_all()
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=m.name)
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(o.data); bm.free()
    o.data.update()
    return tri_of(o)


def solidify(o, th):
    m = o.modifiers.new("sol", "SOLIDIFY")
    m.thickness = th
    m.offset = 0.0
    dlod.deselect_all()
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=m.name)
    return tri_of(o)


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

cam, ctr, ext, lights = dlod.setup_rig(mn, mx, 1280, 720, 3.0)
args = SimpleNamespace(render_samples=12)
CLAY = bpy.data.materials.new("CLAY")
CLAY.use_nodes = True
bs = next(x for x in CLAY.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
bs.inputs["Base Color"].default_value = (0.42, 0.43, 0.45, 1.0)
bs.inputs["Roughness"].default_value = 0.52


def show(o, tag):
    o.data.materials.clear()
    o.data.materials.append(CLAY)
    dlod.render_views(o, os.path.join(OUT, tag), cam, ctr, ext, args, 1280, 720,
                      views=[("34front", 35.0, 16.0), ("side", 90.0, 6.0)])


# control: no pre-pass
a = dlod.new_object_from(BASE, "PL_A")
remesh(a, 0.16)
n = tri_of(a)
planar_n = planar(a, 10.0)
print("A control: remesh=%d planar->%d collapse->%d" % (n, planar_n, decimate(a, 500)), flush=True)
show(a, "PL_A_control")
bpy.data.objects.remove(a, do_unlink=True)

# B: solidify then remesh
b = dlod.new_object_from(BASE, "PL_B")
sn = solidify(b, 0.05)
print("B solidify -> %d tris" % sn, flush=True)
remesh(b, 0.16)
print("B remesh -> %d tris, collapse -> %d" % (tri_of(b), decimate(b, 500)), flush=True)
show(b, "PL_B_solidify")
bpy.data.objects.remove(b, do_unlink=True)

# C: planar 5 then collapse (finer angle)
c = dlod.new_object_from(BASE, "PL_C")
remesh(c, 0.16)
print("C remesh -> %d tris, planar5 -> %d, collapse -> %d"
      % (tri_of(c), planar(c, 5.0), decimate(c, 500)), flush=True)
show(c, "PL_C_planar5")
bpy.data.objects.remove(c, do_unlink=True)

print("DONE_PLATE", flush=True)
