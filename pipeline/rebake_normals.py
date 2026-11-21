"""Rebake each LOD's normal map with a working selected-to-active setup.

The first pipeline pass produced flat normal maps. This pass bakes into the same
image datablock each LOD material already references, using the settings proven
by bake_test.py (cage 0.05, ray 2.0, margin 8, 4 samples), then writes the PNG.

  blender -b out/<tag>/work.blend -P pipeline/rebake_normals.py -- --tag <tag>
"""

import os
import sys
import numpy as np
import bpy


def argval(flag, default=None):
    argv = sys.argv
    argv = argv[argv.index("--") + 1:] if "--" in argv else []
    if flag in argv:
        i = argv.index(flag)
        if i + 1 < len(argv):
            return argv[i + 1]
    return default


HERE = os.path.dirname(os.path.abspath(bpy.data.filepath))
TAG = argval("--tag", "epic_body")
high = bpy.data.objects["HIGH"]
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"

bk = sc.render.bake
bk.use_selected_to_active = True
bk.use_cage = False
bk.cage_extrusion = 0.05
bk.max_ray_distance = 2.0
bk.margin = 8
bk.margin_type = "EXTEND"
bk.use_clear = False

report = {}
for low in [o for o in bpy.data.objects
            if o.type == "MESH" and o.name.startswith("LOD_")]:
    T = int(low.name.split("_")[1])
    img = bpy.data.images.get("LOD_%d_normal" % T)
    if img is None:
        print("SKIP", T, "no image", flush=True)
        continue
    # Normal maps are data, not color: bake and read as Non-Color so the
    # sRGB transfer is not applied twice.
    img.colorspace_settings.name = "Non-Color"
    orig = low.active_material

    mat = bpy.data.materials.new("rebake_%d" % T)
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        if n.type not in ("BSDF_PRINCIPLED", "OUTPUT_MATERIAL"):
            nt.nodes.remove(n)
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.select = True
    nt.nodes.active = tex
    low.data.materials.clear()
    low.data.materials.append(mat)
    low.active_material = mat

    for o in sc.objects:
        if o.type == "MESH":
            o.hide_render = o not in (high, low)
    high.hide_render = False
    low.hide_render = False

    bpy.ops.object.select_all(action="DESELECT")
    high.select_set(True)
    low.select_set(True)
    bpy.context.view_layer.objects.active = low

    sc.cycles.samples = 4
    bpy.ops.object.bake(type="NORMAL")

    arr = np.array(img.pixels[:], dtype=np.float32).reshape(-1, 4)[:, :3]
    neutral = np.abs(arr - np.array([0.5, 0.5, 1.0], dtype=np.float32)).max(axis=1)
    frac = float((neutral > 0.01).mean())

    path = os.path.join(HERE, "lod_%d" % T, "tex", "LOD_%d_normal.png" % T)
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    report[T] = {"path": path, "frac_nonneutral": round(frac, 4),
                 "mean": [round(float(x), 3) for x in arr.mean(0)]}
    print("REBAKED", T, report[T], flush=True)

    low.data.materials.clear()
    low.data.materials.append(orig)
    low.active_material = orig

import json
with open(os.path.join(HERE, "rebake_normals_report.json"), "w") as f:
    json.dump(report, f, indent=1)
print("REBAKE_OK", flush=True)
