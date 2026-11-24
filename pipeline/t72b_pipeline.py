import bpy, bmesh, os, sys, json, time
from types import SimpleNamespace

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod

path = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")
outdir = os.path.join(ROOT, "out", "t72b")
os.makedirs(outdir, exist_ok=True)
render_dir = os.path.join(outdir, "renders")
os.makedirs(render_dir, exist_ok=True)

T0 = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
meshes = [o for o in meshes if o.name.startswith("Model_material2_0")]
print("TANK_PARTS", len(meshes), flush=True)
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.join()
high = bpy.context.view_layer.objects.active
high.name = "HIGH"
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
high.data.calc_loop_triangles()
print("IMPORTED tris=%d verts=%d" % (len(high.data.loop_triangles), len(high.data.vertices)), flush=True)

# Keep an untouched copy for the normal bake.
high_orig = dlod.new_object_from(high, "HIGH_ORIG")
high_orig.hide_render = True

# Weld the scan chunks. The 19 primitives overlap at their boundaries; without
# welding and without stripping UV/material seams, collapse floors at ~26k.
bpy.context.view_layer.objects.active = high
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.0001)
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode="OBJECT")
high.data.materials.clear()
while len(high.data.uv_layers):
    high.data.uv_layers.remove(high.data.uv_layers[0])
bm = bmesh.new()
bm.from_mesh(high.data)
bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method="BEAUTY", ngon_method="BEAUTY")
bm.to_mesh(high.data)
bm.free()
high.data.calc_loop_triangles()
n_high = len(high.data.loop_triangles)
print("WELDED tris=%d verts=%d" % (n_high, len(high.data.vertices)), flush=True)

mn, mx = dlod.bbox_world(high)
ctr = (mn + mx) * 0.5
extv = mx - mn
cam, ctr, extv, lights = dlod.setup_rig(mn, mx, 1280, 720, 1.0)
args = SimpleNamespace(render_samples=24, samples_normal=1, samples_ao=8,
                       samples_diffuse=8, cage_scale=0.02, margin=16, tex=2048)
bake_args = SimpleNamespace(samples_normal=1, samples_ao=8, samples_diffuse=8,
                            cage_scale=0.02, margin=16, tex=2048)

clay = bpy.data.materials.new("MAT_HIGH_CLAY")
clay.use_nodes = True
bsdf = next(x for x in clay.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
bsdf.inputs["Base Color"].default_value = (0.42, 0.43, 0.45, 1.0)
bsdf.inputs["Roughness"].default_value = 0.52
bsdf.inputs["Metallic"].default_value = 0.0

# HIGH clay reference
high.data.materials.clear()
high.data.materials.append(clay)
high.active_material = clay
dlod.render_views(high, os.path.join(render_dir, "HIGH"), cam, ctr, extv, args, 1280, 720)

# Provenance correction 2026-11-24: this script has always imported
# t72b_tank_only.glb (see `path` above). The label used to say
# t72b_destroyed.glb, which is a different 1,479,562-tri asset, so the
# 1,300,021 welded count was being attributed to the wrong file.
report = {"source": "assets/sketchfab/t72b_tank_only.glb",
          "high_tris": n_high,
          "high_tris_note": "n_high is measured AFTER merge-by-distance 0.0001; "
                            "the imported count is 1,300,098",
          "high_verts": len(high.data.vertices), "lod": {}, "errors": []}

for T in [10000]:
    name = "T72B_%d" % T
    try:
        low, dinfo = dlod.decimate_to(high, T, name)
        nt = dlod.tri_count(low)
        nv = dlod.vert_count(low)
        print("%s tris=%d verts=%d" % (name, nt, nv), flush=True)
        uvinfo = dlod.prepare_uv(low, "never", name)
        island = dlod.uv_island_mask(low, "UVBake", size=1024)
        img, brec = dlod.bake_pass(low, high_orig, "NORMAL", 2048, bake_args, name, island)
        dlod.build_low_material(low, None, img, None, "mat_" + name)
        lod_dir = os.path.join(outdir, "lod_%d" % T)
        info = dlod.export_lod(low, lod_dir, name, T)
        paths = dlod.render_views(low, os.path.join(render_dir, name), cam, ctr, extv, args, 1280, 720)
        report["lod"][str(T)] = {"tris": nt, "verts": nv, "decimate": dinfo, "uv": uvinfo,
                                 "bake": brec, "export": info, "renders": paths}
    except Exception as e:
        import traceback
        traceback.print_exc()
        report["errors"].append({"lod": T, "error": str(e)})

with open(os.path.join(outdir, "pipeline.json"), "w") as f:
    json.dump(report, f, indent=1)
print("DONE %.1fs" % (time.time() - T0), flush=True)
