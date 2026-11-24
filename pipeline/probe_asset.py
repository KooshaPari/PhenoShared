import bpy, bmesh, sys

path = r"E:\koosh\Agents\scratch\cs2-decimation-proof\assets\sketchfab\military_landvehicle_kit.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
print("OBJECTS", len(meshes))
for o in meshes[:10]:
    print("  obj", o.name, len(o.data.polygons), len(o.data.vertices))
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bm = bmesh.new()
bm.from_mesh(obj.data)
bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method="BEAUTY", ngon_method="BEAUTY")
bm.to_mesh(obj.data)
bm.free()
obj.data.calc_loop_triangles()
print("PARSED tris=%d verts=%d materials=%d uv_layers=%d" % (
    len(obj.data.loop_triangles), len(obj.data.vertices),
    len(obj.data.materials), len(obj.data.uv_layers)))
print("BBOX", [round(v, 4) for v in obj.dimensions])
