"""Quality + bake diagnostic, 2026-11-24.

Part 1 builds a 5,000-tri body with a MILDER decimation (voxel 0.16 -> 11.4k ->
5k) instead of the pipeline's 0.10 -> 30k -> 5k, and renders two views so the
difference can be compared visually.

Part 2 diagnoses why the normal bake wrote nothing: prints the number of UV
layers, the bake-target image statistics after each attempt, and retries with
recalculated normals.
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


def tri_of(o):
    o.data.calc_loop_triangles()
    return len(o.data.loop_triangles)


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
if len(objs) > 1:
    bpy.ops.object.join()
SRC_HIGH = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
print("SRC tris=%d" % tri_of(SRC_HIGH), flush=True)

mn, mx = dlod.bbox_world(SRC_HIGH)
diag = float((mx - mn).length)

# weld
BASE = dlod.new_object_from(SRC_HIGH, "BASE")
dlod.deselect_all()
BASE.select_set(True)
bpy.context.view_layer.objects.active = BASE
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.0001)
bpy.ops.object.mode_set(mode="OBJECT")

for vs, T in ((0.16, 5000), (0.28, 500)):
    d = dlod.new_object_from(BASE, "B_%g" % vs)
    dlod.deselect_all()
    d.select_set(True)
    bpy.context.view_layer.objects.active = d
    m = d.modifiers.new("remesh", "REMESH")
    m.mode = "VOXEL"
    m.voxel_size = vs
    m.use_smooth_shade = False
    bpy.ops.object.modifier_apply(modifier=m.name)
    bm = bmesh.new(); bm.from_mesh(d.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(d.data); bm.free()
    d.data.update()
    n0 = tri_of(d)
    md = d.modifiers.new("dec", "DECIMATE")
    md.decimate_type = "COLLAPSE"
    md.ratio = min(1.0, T / n0)
    md.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=md.name)
    print("TEST voxel %.2f remesh=%d -> collapse ratio %.4f -> %d tris"
          % (vs, n0, min(1.0, T / n0), tri_of(d)), flush=True)
    cam, ctr, ext, lights = dlod.setup_rig(mn, mx, 1280, 720, 3.0)
    for L in lights:
        L.data.energy *= 1.0
    clay = bpy.data.materials.new("CLAY_%g" % vs)
    clay.use_nodes = True
    bs = next(x for x in clay.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
    bs.inputs["Base Color"].default_value = (0.42, 0.43, 0.45, 1.0)
    bs.inputs["Roughness"].default_value = 0.52
    d.data.materials.clear()
    d.data.materials.append(clay)
    args = SimpleNamespace(render_samples=16)
    dlod.render_views(d, os.path.join(OUT, "Q_%g" % vs), cam, ctr, ext, args, 1280, 720,
                      views=[("34front", 35.0, 16.0), ("side", 90.0, 6.0)])
    if vs == 0.16:
        KEEP = d
        CAM = (cam, ctr, ext, lights)

# ---------------------------------------------------------------- bake tests
d = KEEP
cam, ctr, ext, lights = CAM
print("BAKE uv layers before prepare:", [l.name for l in d.data.uv_layers], flush=True)
uvinfo = dlod.prepare_uv(d, "never", "BAKETEST")
print("BAKE uv layers after prepare:", [l.name for l in d.data.uv_layers],
      "active=", d.data.uv_layers.active.name, flush=True)
uvs = np.empty(len(d.data.loops) * 2, dtype=np.float32)
d.data.uv_layers["UVBake"].data.foreach_get("uv", uvs)
uvs = uvs.reshape(-1, 2)
print("BAKE UVBake range u[%.3f,%.3f] v[%.3f,%.3f] zero_uv_loops=%d/%d"
      % (uvs[:, 0].min(), uvs[:, 0].max(), uvs[:, 1].min(), uvs[:, 1].max(),
         int((np.abs(uvs).max(axis=1) < 1e-9).sum()), len(uvs)), flush=True)

# normals check
d.data.calc_loop_triangles()
me = d.data
n_up = 0
for p in me.polygons:
    if p.normal.z > 0:
        n_up += 1
print("BAKE polygons=%d with normal.z>0: %d" % (len(me.polygons), n_up), flush=True)

island = dlod.uv_island_mask(d, "UVBake", size=1024)
print("BAKE island mask coverage %.3f%%" % (100.0 * island.mean()), flush=True)

args = SimpleNamespace(samples_normal=1, samples_ao=8, samples_diffuse=8,
                       cage_scale=0.02, margin=16, tex=2048)
img, rec = dlod.bake_pass(d, SRC_HIGH, "NORMAL", 2048, args, "BAKETEST", island)
arr = dlod.image_array(img)
print("BAKE after bake_pass: mean=%.4f min=%.4f max=%.4f  coverage=%.4f%% rec=%s"
      % (arr[:, :, :3].mean(), arr[:, :, :3].min(), arr[:, :, :3].max(),
         100.0 * (1.0 - dlod.bake_coverage(img, dlod.SENTINEL["NORMAL"], island)), rec), flush=True)

# retry with recalculation of normals on the low
dlod.deselect_all()
d.select_set(True)
bpy.context.view_layer.objects.active = d
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode="OBJECT")
img2, rec2 = dlod.bake_pass(d, SRC_HIGH, "NORMAL", 2048, args, "BAKETEST2", island)
arr2 = dlod.image_array(img2)
print("BAKE retry after normals_make_consistent: mean=%.4f coverage=%.4f%% rec=%s"
      % (arr2[:, :, :3].mean(),
         100.0 * (1.0 - dlod.bake_coverage(img2, dlod.SENTINEL["NORMAL"], island)), rec2),
      flush=True)
print("DONE_QBAKE", flush=True)
