import bpy, bmesh

path = r"E:\koosh\Agents\scratch\cs2-decimation-proof\assets\sketchfab\t72b_destroyed.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.0001)
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode="OBJECT")

obj.data.materials.clear()
while len(obj.data.uv_layers):
    obj.data.uv_layers.remove(obj.data.uv_layers[0])

bm = bmesh.new()
bm.from_mesh(obj.data)
bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method="BEAUTY", ngon_method="BEAUTY")
bm.to_mesh(obj.data)
bm.free()
obj.data.calc_loop_triangles()
n = len(obj.data.loop_triangles)
print("WELDED tris=%d verts=%d" % (n, len(obj.data.vertices)))

m = obj.modifiers.new("dec", "DECIMATE")
m.decimate_type = "COLLAPSE"
m.ratio = 10000.0 / n
m.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier=m.name)
obj.data.calc_loop_triangles()
print("AFTER_10K tris=%d verts=%d" % (len(obj.data.loop_triangles), len(obj.data.vertices)))
