import bpy, os
from mathutils import Vector

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
path = os.path.join(ROOT, "assets", "sketchfab", "military_landvehicle_kit.glb")
out = os.path.join(ROOT, "out")
os.makedirs(out, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
pts = []
for o in objs:
    pts += [o.matrix_world @ Vector(c) for c in o.bound_box]
mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
ctr = (mn + mx) * 0.5
ext = mx - mn

sc = bpy.context.scene
cd = bpy.data.cameras.new("Cam")
cam = bpy.data.objects.new("Cam", cd)
sc.collection.objects.link(cam)
sc.camera = cam
sc.render.engine = "BLENDER_WORKBENCH"
sh = sc.display.shading
sh.light = "FLAT"
sh.color_type = "RANDOM"
sh.show_object_outline = False
sh.show_shadows = False
sc.render.resolution_x = 1600
sc.render.resolution_y = 900
sc.render.resolution_percentage = 100
sc.render.film_transparent = False

# Top view
cd.type = "ORTHO"
cd.ortho_scale = max(ext.x, ext.y) * 1.12
cam.location = (ctr.x, ctr.y, mx.z + max(ext) * 2.0)
cam.rotation_euler = (0.0, 0.0, 0.0)
sc.render.filepath = os.path.join(out, "kit_top.png")
bpy.ops.render.render(write_still=True)
print("RENDERED top", flush=True)

# 3/4 view
cd.type = "PERSP"
cd.lens = 50.0
cam.location = (ctr.x + ext.x * 1.1, ctr.y - ext.y * 1.4, ctr.z + ext.z * 1.6)
d = (ctr - cam.location).normalized()
cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
cd.clip_start = 0.01
cd.clip_end = 500.0
sc.render.filepath = os.path.join(out, "kit_34.png")
bpy.ops.render.render(write_still=True)
print("RENDERED 34", flush=True)
