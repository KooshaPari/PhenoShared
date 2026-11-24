"""
prove_glb.py -- render a mesh from its shipped file and burn its parsed
triangle count + SHA-256 into the image.

Run inside Blender, one file per process:

  blender -b -P pipeline/prove_glb.py -- <input> <label> [shaded|wire]

The point: the image is produced from the same file that is shipped. The
stamp is written programmatically from len(mesh.loop_triangles) and the
SHA-256 of the file, not typed by hand.
"""

import bpy, bmesh, sys, os, json, hashlib, time
from mathutils import Vector

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod

argv = sys.argv
rest = argv[argv.index("--") + 1:] if "--" in argv else []
inp = rest[0]
label = rest[1]
mode = rest[2] if len(rest) > 2 else "shaded"  # shaded | wire

outdir = os.path.join(ROOT, "out", "proof_glb")
os.makedirs(outdir, exist_ok=True)

# ---------------------------------------------------------------- clean scene
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

ext = os.path.splitext(inp)[1].lower()
if ext in (".glb", ".gltf"):
    bpy.ops.import_scene.gltf(filepath=inp)
elif ext == ".fbx":
    bpy.ops.import_scene.fbx(filepath=inp)
elif ext in (".stl",):
    try:
        bpy.ops.wm.stl_import(filepath=inp)
    except Exception:
        bpy.ops.import_mesh.stl(filepath=inp)
else:
    raise RuntimeError("unsupported input: %s" % inp)

meshes = [o for o in sc.objects if o.type == "MESH"]
if not meshes:
    raise RuntimeError("no mesh imported from %s" % inp)
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
obj.name = label
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# ---------------------------------------------------------------- triangulate
bm = bmesh.new()
bm.from_mesh(obj.data)
bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method="BEAUTY", ngon_method="BEAUTY")
bm.to_mesh(obj.data)
bm.free()
obj.data.calc_loop_triangles()

tris = len(obj.data.loop_triangles)
verts = len(obj.data.vertices)
print("PARSED %s tris=%d verts=%d" % (label, tris, verts), flush=True)

# ---------------------------------------------------------------- hash file
h = hashlib.sha256()
with open(inp, "rb") as f:
    for chunk in iter(lambda: f.read(1 << 20), b""):
        h.update(chunk)
sha = h.hexdigest()
print("SHA256 %s %s" % (label, sha), flush=True)

# ---------------------------------------------------------------- camera+light
mn, mx = dlod.bbox_world(obj)
ctr = (mn + mx) * 0.5
extv = mx - mn
diag = extv.length
cam, ctr, extv, lights = dlod.setup_rig(mn, mx, 1280, 720, 1.0)
dlod.frame_camera(cam, ctr, extv, 35.0, 16.0, 1280, 720)

r = sc.render
r.engine = "CYCLES"
r.resolution_x = 1280
r.resolution_y = 720
r.resolution_percentage = 100
r.film_transparent = True
r.use_persistent_data = False
sc.cycles.device = "CPU"
sc.cycles.samples = 32
sc.cycles.use_denoising = True
try:
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
except Exception:
    pass
sc.view_settings.exposure = -0.35

# ---------------------------------------------------------------- stamp
r.use_stamp = True
for a in ("use_stamp_date", "use_stamp_time", "use_stamp_render_time",
          "use_stamp_frame", "use_stamp_scene", "use_stamp_camera",
          "use_stamp_filename", "use_stamp_lens", "use_stamp_marker",
          "use_stamp_sequencer_strip", "use_stamp_memory", "use_stamp_hostname",
          "use_stamp_frame_range", "use_stamp_camera"):
    try:
        setattr(r, a, False)
    except Exception:
        pass
r.use_stamp_note = True
r.stamp_note_text = "%s  tris=%s  verts=%s  sha256=%s" % (
    label, format(tris, ","), format(verts, ","), sha[:16])
r.stamp_font_size = 22
r.stamp_background = (0.0, 0.0, 0.0, 0.75)
r.stamp_foreground = (1.0, 1.0, 1.0, 1.0)

# ---------------------------------------------------------------- clay material
clay = bpy.data.materials.new("MAT_CLAY")
clay.use_nodes = True
bsdf = next((n for n in clay.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
if bsdf:
    bsdf.inputs["Base Color"].default_value = (0.42, 0.43, 0.45, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.52
    bsdf.inputs["Metallic"].default_value = 0.0
obj.data.materials.clear()
obj.data.materials.append(clay)
obj.active_material = clay

files = []


def render_to(path):
    r.filepath = path
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print("RENDER %s %.1fs" % (path, time.time() - t), flush=True)
    files.append(os.path.relpath(path, ROOT))


if mode == "shaded":
    render_to(os.path.join(outdir, label + "_shaded.png"))
else:
    # Clean per-pixel wireframe: the Wireframe node draws triangle edges
    # procedurally, so the rendered mesh is exactly the imported shipped mesh.
    # No Wireframe modifier, no duplicated geometry, no stray boundary quads.
    mat = bpy.data.materials.new("MAT_WIRE")
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        if n.type not in ("BSDF_PRINCIPLED", "OUTPUT_MATERIAL"):
            nt.nodes.remove(n)
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    outn = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.03, 0.035, 0.045, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.75
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (0.95, 0.97, 1.0, 1.0)
    em.inputs["Strength"].default_value = 3.0
    wf = nt.nodes.new("ShaderNodeWireframe")
    wf.use_pixel_size = True
    wf.inputs["Size"].default_value = 1.15
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(wf.outputs["Fac"], mix.inputs["Fac"])
    nt.links.new(bsdf.outputs["BSDF"], mix.inputs[1])
    nt.links.new(em.outputs["Emission"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], outn.inputs["Surface"])
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    obj.active_material = mat
    render_to(os.path.join(outdir, label + "_wire.png"))

# ---------------------------------------------------------------- manifest
mfile = os.path.join(outdir, "manifest.json")
manifest = {}
if os.path.exists(mfile):
    with open(mfile) as f:
        manifest = json.load(f)
manifest[label] = {
    "input": os.path.relpath(inp, ROOT),
    "sha256": sha,
    "tris": tris,
    "verts": verts,
    "mode": mode,
    "stamp": r.stamp_note_text,
    "files": files,
    "rendered_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
}
with open(mfile, "w") as f:
    json.dump(manifest, f, indent=1)
print("MANIFEST_OK", mfile, flush=True)
