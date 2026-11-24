import bpy, bmesh, os
from mathutils import Vector

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb"))
ms = [o for o in bpy.context.scene.objects if o.type == "MESH" and o.name.startswith("Model_material2_0")]
for o in ms:
    o.select_set(True)
bpy.context.view_layer.objects.active = ms[0]
bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.0001)
bpy.ops.object.mode_set(mode="OBJECT")
obj.data.materials.clear()
while len(obj.data.uv_layers):
    obj.data.uv_layers.remove(obj.data.uv_layers[0])
m = obj.modifiers.new("remesh", "REMESH")
m.mode = "VOXEL"
m.voxel_size = 0.05
bpy.ops.object.modifier_apply(modifier=m.name)
bm = bmesh.new()
bm.from_mesh(obj.data)
bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method="BEAUTY", ngon_method="BEAUTY")
bm.to_mesh(obj.data)
bm.free()
bpy.ops.object.select_all(action="DESELECT")
obj.select_set(True)
bpy.context.view_layer.objects.active = obj
bpy.ops.mesh.separate(type="LOOSE")
parts = [o for o in bpy.context.selected_objects if o.type == "MESH"]
parts.sort(key=lambda o: len(o.data.polygons), reverse=True)
print("TOTAL", len(parts), sum(len(o.data.polygons) for o in parts), flush=True)
for i, o in enumerate(parts[:15]):
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
    mn = Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb)))
    mx = Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb)))
    d = mx - mn
    print("PART %d faces=%d dx=%.2f dy=%.2f dz=%.2f zmin=%.3f zmax=%.3f" % (
        i, len(o.data.polygons), d.x, d.y, d.z, mn.z, mx.z), flush=True)
