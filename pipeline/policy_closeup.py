import bpy, os, sys
from mathutils import Vector

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod

bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, "out", "epic_body", "work.blend"))
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"
sc.cycles.samples = 48
sc.cycles.use_denoising = True
sc.render.film_transparent = True
sc.render.resolution_x = 1280
sc.render.resolution_y = 720
sc.render.resolution_percentage = 100
sc.view_settings.exposure = -0.35
sc.render.use_persistent_data = False

# Close-up of the right hull wall, where rivets live.
target = Vector((0.60, 0.05, 0.0))
pos = Vector((2.35, 0.15, 0.55))
cam = bpy.data.objects.get("Cam")
cam.location = pos
d = (target - pos).normalized()
cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
cam.data.lens = 55
cam.data.clip_start = 0.01
cam.data.clip_end = 20.0

clay = bpy.data.materials.new("MAT_CLAY_CLOSE")
clay.use_nodes = True
bsdf = next(n for n in clay.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
bsdf.inputs["Base Color"].default_value = (0.42, 0.43, 0.45, 1.0)
bsdf.inputs["Roughness"].default_value = 0.52
bsdf.inputs["Metallic"].default_value = 0.0

out = os.path.join(ROOT, "out", "policy", "current_closeup")
os.makedirs(out, exist_ok=True)

for name in ["HIGH", "LOD_5000", "LOD_2000", "LOD_1000", "LOD_500"]:
    obj = bpy.data.objects.get(name)
    if obj is None:
        print("MISSING", name)
        continue
    for o in sc.objects:
        if o.type == "MESH":
            o.hide_render = (o != obj)
    obj.hide_render = False
    obj.data.materials.clear()
    obj.data.materials.append(clay)
    obj.active_material = clay
    bpy.context.view_layer.update()
    sc.render.filepath = os.path.join(out, name + "_close.png")
    bpy.ops.render.render(write_still=True)
    print("CLOSE", name, flush=True)
