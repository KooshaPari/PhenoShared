import bpy, os, sys, time

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod

argv = sys.argv
rest = argv[argv.index("--") + 1:] if "--" in argv else []
target = rest[0] if rest else "HIGH"
tag = rest[1] if len(rest) > 1 else "epic_body"

sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"
sc.cycles.samples = 32
sc.cycles.use_denoising = True
try:
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
except Exception:
    pass
sc.render.use_persistent_data = False
sc.render.film_transparent = True
sc.render.resolution_x = 1280
sc.render.resolution_y = 720
sc.render.resolution_percentage = 100

# Common framing: always use the HIGH object's bbox so every LOD is shot from
# the exact same camera distance. Compute it before HIGH is deleted.
ref = bpy.data.objects.get("HIGH") or bpy.data.objects[target]
mn, mx = dlod.bbox_world(ref)
ctr = (mn + mx) * 0.5
ext = mx - mn

# Hard isolation: physically delete every other mesh so no render-cache
# or visibility staleness can leak the HIGH object into a LOD frame.
for o in list(sc.objects):
    if o.type == "MESH" and o.name != target:
        bpy.data.objects.remove(o, do_unlink=True)

obj = bpy.data.objects[target]
obj.hide_render = False
bpy.context.view_layer.update()

cam = bpy.data.objects.get("Cam")

out = os.path.join(ROOT, "out", tag, "renders_fixed")
os.makedirs(out, exist_ok=True)

for vname, az, el in dlod.VIEWS:
    dlod.frame_camera(cam, ctr, ext, az, el, 1280, 720)
    sc.render.filepath = os.path.join(out, "%s_%s.png" % (target, vname))
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print("RENDERED %s %s %.1fs" % (target, vname, time.time() - t), flush=True)
