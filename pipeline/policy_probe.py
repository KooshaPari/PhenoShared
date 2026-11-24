"""Timing probe: dissolve cost, collapse cost, one render cost."""
import bpy, os, sys, time, math
ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod
from mathutils import Vector

T0 = time.time()
argv = sys.argv
rest = argv[argv.index("--") + 1:] if "--" in argv else []
blend = rest[0] if rest else os.path.join(ROOT, "out", "epic_body", "work.blend")


def p(msg):
    print("[probe %7.2fs] %s" % (time.time() - T0, msg), flush=True)


p("opening " + blend)
bpy.ops.wm.open_mainfile(filepath=blend)
p("opened")
high = bpy.data.objects.get("HIGH")
p("HIGH tris=%d verts=%d" % (dlod.tri_count(high), len(high.data.vertices)))

for angle in (5.0, 10.0, 15.0):
    t = time.time()
    dup = dlod.new_object_from(high, "PROBE_%d" % int(angle))
    m = dup.modifiers.new("planar", "DECIMATE")
    m.decimate_type = "DISSOLVE"
    m.angle_limit = math.radians(angle)
    m.use_dissolve_boundaries = True
    dlod.apply_all_modifiers(dup)
    faces = len(dup.data.polygons)
    t1 = time.time()
    dlod.tri_me(dup.data)
    p("angle %.0f: faces=%d tris=%d dissolve=%.1fs tri=%.1fs"
      % (angle, faces, dlod.tri_count(dup), t1 - t, time.time() - t1))
    dlod.delete_object(dup)

t = time.time()
lod, info = dlod.decimate_to(high, 500, "PROBE_COLLAPSE_500")
p("collapse 500: tris=%d %.1fs" % (dlod.tri_count(lod), time.time() - t))
dlod.delete_object(lod)

sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"
sc.cycles.samples = 6
sc.cycles.use_denoising = True
sc.render.film_transparent = True
sc.render.resolution_x = 1280
sc.render.resolution_y = 720
sc.render.image_settings.file_format = "PNG"
sc.view_settings.view_transform = "Standard"
cam = bpy.data.objects.get("Cam")
target, pos = Vector((0.60, 0.05, 0.0)), Vector((2.35, 0.15, 0.55))
cam.location = pos
cam.rotation_euler = (target - pos).normalized().to_track_quat("-Z", "Y").to_euler()
cam.data.lens = 55
cam.data.clip_start = 0.01
cam.data.clip_end = 50.0
sc.camera = cam
for o in sc.objects:
    if o.type == "MESH":
        o.hide_render = (o.name != "HIGH")
out = os.path.join(ROOT, "out", "policy_probe")
os.makedirs(out, exist_ok=True)
t = time.time()
sc.render.filepath = os.path.join(out, "HIGH_close_6spp.png")
bpy.ops.render.render(write_still=True)
p("render HIGH close 6spp: %.1fs" % (time.time() - t))
p("DONE")
