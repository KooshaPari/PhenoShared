import bpy, bmesh

path = r"E:\koosh\Agents\scratch\cs2-decimation-proof\assets\sketchfab\t72b_destroyed.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.join()
base = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

for thr in [0.0001, 0.001, 0.005, 0.01, 0.02, 0.05]:
    dup = base.copy()
    dup.data = base.data.copy()
    bpy.context.scene.collection.objects.link(dup)
    bm = bmesh.new()
    bm.from_mesh(dup.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=thr)
    bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method="BEAUTY", ngon_method="BEAUTY")
    bm.to_mesh(dup.data)
    bm.free()
    dup.data.materials.clear()
    while len(dup.data.uv_layers):
        dup.data.uv_layers.remove(dup.data.uv_layers[0])
    dup.data.calc_loop_triangles()
    n = len(dup.data.loop_triangles)
    v = len(dup.data.vertices)
    bpy.context.view_layer.objects.active = dup
    m = dup.modifiers.new("dec", "DECIMATE")
    m.decimate_type = "COLLAPSE"
    m.ratio = 2000.0 / max(n, 1)
    m.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=m.name)
    dup.data.calc_loop_triangles()
    print("THR %.4f welded_tris=%d welded_verts=%d after_2000=%d verts=%d" % (
        thr, n, v, len(dup.data.loop_triangles), len(dup.data.vertices)), flush=True)
    bpy.data.objects.remove(dup, do_unlink=True)
