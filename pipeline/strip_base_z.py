import bpy, bmesh, os
from mathutils import Vector

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
path = os.path.join(ROOT, "assets", "sketchfab", "t72b_destroyed.glb")
out = os.path.join(ROOT, "out", "t72b")
os.makedirs(out, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH" and o.name.startswith("Model_material2_0")]
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

bm = bmesh.new()
bm.from_mesh(obj.data)
bm.verts.ensure_lookup_table()
zs = [v.co.z for v in bm.verts]
zmin, zmax = min(zs), max(zs)
h = zmax - zmin
for frac in [0.16]:
    zcut = zmin + frac * h
    geom = [f for f in bm.faces if all(v.co.z < zcut for v in f.verts)]
    bmesh.ops.delete(bm, geom=geom, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context="VERTS")
bm.to_mesh(obj.data)
bm.free()
obj.data.calc_loop_triangles()
print("STRIPPED zmin=%.3f zmax=%.3f cut=%.3f tris=%d verts=%d" % (
    zmin, zmax, zmin + 0.16 * h, len(obj.data.loop_triangles), len(obj.data.vertices)), flush=True)

out_glb = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")
bpy.ops.object.select_all(action="DESELECT")
obj.select_set(True)
bpy.context.view_layer.objects.active = obj
bpy.ops.export_scene.gltf(filepath=out_glb, export_format="GLB", use_selection=True,
                          export_apply=True, export_yup=True, export_materials="EXPORT")

# quick front + top workbench views
sc = bpy.context.scene
sc.render.engine = "BLENDER_WORKBENCH"
sc.display.shading.light = "STUDIO"
sc.display.shading.color_type = "SINGLE"
sc.display.shading.single_color = (0.55, 0.55, 0.58)
sc.render.resolution_x = 1280
sc.render.resolution_y = 720
bb = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
mn = Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb)))
mx = Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb)))
ctr = (mn + mx) * 0.5
ext = mx - mn
cd = bpy.data.cameras.new("C")
cam = bpy.data.objects.new("C", cd)
sc.collection.objects.link(cam)
sc.camera = cam
cd.lens = 50
cam.location = (ctr.x + ext.x * 0.8, ctr.y - ext.y * 1.6, ctr.z + ext.z * 0.9)
d = (ctr - cam.location).normalized()
cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
sc.render.filepath = os.path.join(out, "tank_only_34.png")
bpy.ops.render.render(write_still=True)
print("RENDERED", flush=True)
