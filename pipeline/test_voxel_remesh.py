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

for vs in [0.02, 0.03, 0.05, 0.08]:
    dup = base.copy()
    dup.data = base.data.copy()
    bpy.context.scene.collection.objects.link(dup)
    bpy.context.view_layer.objects.active = dup
    dup.data.materials.clear()
    while len(dup.data.uv_layers):
        dup.data.uv_layers.remove(dup.data.uv_layers[0])
    m = dup.modifiers.new("remesh", "REMESH")
    m.mode = "VOXEL"
    m.voxel_size = vs
    m.use_smooth_shade = True
    try:
        bpy.ops.object.modifier_apply(modifier=m.name)
    except Exception as e:
        print("VOXEL %.3f REMESH_FAIL %s" % (vs, e), flush=True)
        bpy.data.objects.remove(dup, do_unlink=True)
        continue
    dup.data.calc_loop_triangles()
    nr = len(dup.data.loop_triangles)
    d = dup.modifiers.new("dec", "DECIMATE")
    d.decimate_type = "COLLAPSE"
    d.ratio = 2000.0 / max(nr, 1)
    d.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=d.name)
    dup.data.calc_loop_triangles()
    print("VOXEL %.3f remeshed=%d after_2000=%d verts=%d" % (
        vs, nr, len(dup.data.loop_triangles), len(dup.data.vertices)), flush=True)
    bpy.data.objects.remove(dup, do_unlink=True)
