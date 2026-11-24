import bpy, bmesh, os, sys, json, time
from types import SimpleNamespace
from mathutils import Vector

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod

path = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")
outdir = os.path.join(ROOT, "out", "t72b")
render_dir = os.path.join(outdir, "renders")
os.makedirs(render_dir, exist_ok=True)
T0 = time.time()

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH" and o.name.startswith("Model_material2_0")]
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.join()
high_orig = bpy.context.view_layer.objects.active
high_orig.name = "HIGH_ORIG"
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
high_orig.data.calc_loop_triangles()
print("HIGH_ORIG tris=%d verts=%d" % (len(high_orig.data.loop_triangles), len(high_orig.data.vertices)), flush=True)

# Welded, seam-free source for voxel remesh (no remesh yet).
base = dlod.new_object_from(high_orig, "BASE_WELD")
base.hide_viewport = False
base.hide_render = True
bpy.ops.object.select_all(action="DESELECT")
base.select_set(True)
bpy.context.view_layer.objects.active = base
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.0001)
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode="OBJECT")
base.data.materials.clear()
while len(base.data.uv_layers):
    base.data.uv_layers.remove(base.data.uv_layers[0])
base.data.calc_loop_triangles()
print("WELDED tris=%d verts=%d" % (len(base.data.loop_triangles), len(base.data.vertices)), flush=True)
base.hide_viewport = True

mn, mx = dlod.bbox_world(high_orig)
ctr = (mn + mx) * 0.5
extv = mx - mn
cam, ctr, extv, lights = dlod.setup_rig(mn, mx, 1280, 720, 1.0)
args = SimpleNamespace(render_samples=24, samples_normal=1, samples_ao=8,
                       samples_diffuse=8, cage_scale=0.02, margin=16, tex=2048)
bake_args = SimpleNamespace(samples_normal=1, samples_ao=8, samples_diffuse=8,
                            cage_scale=0.02, margin=16, tex=2048)

report = {"source": "assets/sketchfab/t72b_tank_only.glb",
          "policy": "direct voxel remesh + gentle collapse",
          "high_tris": len(high_orig.data.loop_triangles), "lod": {}, "errors": []}

# Target tris, voxel size. Coarse voxel keeps the mesh manifold and single-island,
# so the small closing collapse does not tear it into ribbons.
configs = [(5000, 0.20), (2000, 0.30), (1000, 0.40), (500, 0.50)]

for T, vs in configs:
    name = "T72B_VOX_%d" % T
    try:
        rem = dlod.new_object_from(base, name + "_remesh")
        rem.hide_viewport = False
        rem.hide_render = False
        rem.hide_set(False)
        m = rem.modifiers.new("remesh", "REMESH")
        m.mode = "VOXEL"
        m.voxel_size = vs
        m.use_smooth_shade = True
        bpy.ops.object.select_all(action="DESELECT")
        rem.select_set(True)
        bpy.context.view_layer.objects.active = rem
        bpy.ops.object.modifier_apply(modifier=m.name)
        bm = bmesh.new()
        bm.from_mesh(rem.data)
        bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method="BEAUTY", ngon_method="BEAUTY")
        bm.to_mesh(rem.data)
        bm.free()
        rem.data.calc_loop_triangles()
        nr = len(rem.data.loop_triangles)
        if nr > T:
            d = rem.modifiers.new("dec", "DECIMATE")
            d.decimate_type = "COLLAPSE"
            d.ratio = float(T) / float(nr)
            d.use_collapse_triangulate = True
            bpy.ops.object.modifier_apply(modifier=d.name)
        rem.data.calc_loop_triangles()
        nt = len(rem.data.loop_triangles)
        print("%s vox=%.2f remeshed=%d -> tris=%d verts=%d" % (name, vs, nr, nt, len(rem.data.vertices)), flush=True)
        uvinfo = dlod.prepare_uv(rem, "never", name)
        try:
            island = dlod.uv_island_mask(rem, "UVBake", size=1024)
            img, brec = dlod.bake_pass(rem, high_orig, "NORMAL", 2048, bake_args, name, island)
            dlod.build_low_material(rem, None, img, None, "mat_" + name)
        except Exception as be:
            print("BAKE_FAIL %s: %s" % (name, be), flush=True)
            brec = {"error": str(be)}
            mat = bpy.data.materials.new("mat_" + name)
            mat.use_nodes = True
            bs = next(x for x in mat.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
            bs.inputs["Base Color"].default_value = (0.42, 0.43, 0.45, 1.0)
            bs.inputs["Roughness"].default_value = 0.52
            rem.data.materials.clear()
            rem.data.materials.append(mat)
            rem.active_material = mat
        lod_dir = os.path.join(outdir, "lod_vox_%d" % T)
        info = dlod.export_lod(rem, lod_dir, name, T)
        paths = dlod.render_views(rem, os.path.join(render_dir, name), cam, ctr, extv, args, 1280, 720)
        report["lod"][str(T)] = {"voxel": vs, "remesh_tris": nr, "tris": nt, "verts": len(rem.data.vertices),
                                 "uv": uvinfo, "bake": brec, "export": info, "renders": paths}
    except Exception as e:
        import traceback
        traceback.print_exc()
        report["errors"].append({"lod": T, "error": str(e)})
    finally:
        try:
            bpy.data.objects.remove(rem, do_unlink=True)
        except Exception:
            pass

with open(os.path.join(outdir, "pipeline_voxel.json"), "w") as f:
    json.dump(report, f, indent=1)
print("DONE %.1fs" % (time.time() - T0), flush=True)
