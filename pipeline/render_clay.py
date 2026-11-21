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
sc.cycles.samples = 48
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
sc.view_settings.exposure = -0.35

# Common framing from HIGH, before it is removed.
ref = bpy.data.objects.get("HIGH") or bpy.data.objects[target]
mn, mx = dlod.bbox_world(ref)
ctr = (mn + mx) * 0.5
ext = mx - mn

# Uniform mid-grey clay so HIGH geometry and LOD normal-mapped detail are lit
# identically. The only difference is where the surface detail lives.
def clayify(obj):
    mat = None
    if obj.active_material and obj.active_material.use_nodes:
        mat = obj.active_material
    if mat is None:
        mat = bpy.data.materials.new("MAT_CLAY")
        mat.use_nodes = True
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.42, 0.43, 0.45, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.52
        bsdf.inputs["Metallic"].default_value = 0.0
    if not obj.data.materials:
        obj.data.materials.append(mat)
    obj.active_material = mat
    # attach repaired normal map if it exists (LODs only)
    if target != "HIGH":
        t = target.replace("LOD_", "")
        dt = os.path.join(ROOT, "out", tag, "lod_%s" % t, "tex", "LOD_%s_normal_dt.png" % t)
        if os.path.exists(dt):
            img = bpy.data.images.load(dt, check_existing=True)
            try:
                img.colorspace_settings.name = "Non-Color"
            except Exception:
                pass
            nmap = next((n for n in mat.node_tree.nodes if n.type == "NORMAL_MAP"), None)
            if nmap is None:
                nmap = mat.node_tree.nodes.new("ShaderNodeNormalMap")
                nmap.space = "TANGENT"
                mat.node_tree.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
            src = next((n for n in mat.node_tree.nodes
                        if n.type == "TEX_IMAGE" and n.image == img), None)
            if src is None:
                src = mat.node_tree.nodes.new("ShaderNodeTexImage")
                src.image = img
            for l in list(nmap.inputs["Color"].links):
                mat.node_tree.links.remove(l)
            mat.node_tree.links.new(src.outputs["Color"], nmap.inputs["Color"])

clayify(bpy.data.objects[target])

for L in [o for o in sc.objects if o.type == "LIGHT"]:
    L.data.energy *= 0.45

for o in list(sc.objects):
    if o.type == "MESH" and o.name != target:
        bpy.data.objects.remove(o, do_unlink=True)
obj = bpy.data.objects[target]
obj.hide_render = False
bpy.context.view_layer.update()

cam = bpy.data.objects.get("Cam")
out = os.path.join(ROOT, "out", tag, "renders_clay")
os.makedirs(out, exist_ok=True)

for vname, az, el in dlod.VIEWS:
    dlod.frame_camera(cam, ctr, ext, az, el, 1280, 720)
    sc.render.filepath = os.path.join(out, "%s_%s.png" % (target, vname))
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print("CLAY %s %s %.1fs" % (target, vname, time.time() - t), flush=True)
