import bpy, bmesh, os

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
obj.data.calc_loop_triangles()
print("REMESHED", len(obj.data.loop_triangles), flush=True)

bpy.ops.object.select_all(action="DESELECT")
obj.select_set(True)
bpy.context.view_layer.objects.active = obj
bpy.ops.mesh.separate(type="LOOSE")
parts = [o for o in bpy.context.selected_objects if o.type == "MESH"]
sizes = sorted([len(o.data.polygons) for o in parts], reverse=True)
print("PARTS", len(parts), "TOTAL_FACES", sum(sizes), flush=True)
print("TOP20", sizes[:20], flush=True)
for thr in [0, 10, 50, 100, 200, 500]:
    kept = [i for i, s in enumerate(sizes) if s >= thr]
    print("MIN_FACES", thr, "PARTS_KEPT", len(kept), "FACES_KEPT", sum(s for s in sizes if s >= thr), flush=True)
