import bpy, bmesh, os, sys
ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb"))
ms = [o for o in bpy.context.scene.objects if o.type == "MESH" and o.name.startswith("Model_material2_0")]
for o in ms:
    o.select_set(True)
bpy.context.view_layer.objects.active = ms[0]
bpy.ops.object.join()
src = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.0001)
bpy.ops.object.mode_set(mode="OBJECT")
src.data.materials.clear()
while len(src.data.uv_layers):
    src.data.uv_layers.remove(src.data.uv_layers[0])

for s in [0.08, 0.1, 0.12, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6]:
    o = dlod.new_object_from(src, "sweep_%s" % s)
    o.hide_viewport = False
    m = o.modifiers.new("r", "REMESH")
    m.mode = "VOXEL"
    m.voxel_size = s
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=m.name)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method="BEAUTY", ngon_method="BEAUTY")
    bm.to_mesh(o.data)
    bm.free()
    o.data.calc_loop_triangles()
    nt = len(o.data.loop_triangles)
    bpy.ops.mesh.separate(type="LOOSE")
    parts = [p for p in bpy.context.selected_objects if p.type == "MESH"] or [o]
    small = sum(1 for p in parts if len(p.data.polygons) < 100)
    print("VOX %.2f tris=%d islands=%d small=%d" % (s, nt, len(parts), small), flush=True)
    for p in parts:
        bpy.data.objects.remove(p, do_unlink=True)
print("SWEEP_DONE", flush=True)
