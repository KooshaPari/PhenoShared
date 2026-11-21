"""Render the repaired-normal-map LODs with the exact clay-comparison camera.

The worker's fixed renders use their own exposure/framing. This pass reuses the
same camera, lights and clay base color as renders_clay, so the only difference
between the A and B images is the normal map toggle.

  blender -b out/epic_body/work.blend -P pipeline/render_fixed_matched.py -- --tag epic_body
"""

import os
import sys
import json
import types
import importlib.util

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
OUT = os.path.join(HERE, "renders_fixed_matched")
os.makedirs(OUT, exist_ok=True)

spec = importlib.util.spec_from_file_location(
    "dlod", os.path.join(HERE, "..", "..", "pipeline", "dlod.py"))
D = importlib.util.module_from_spec(spec)
spec.loader.exec_module(D)

cam = bpy.data.objects["Cam"]
high = bpy.data.objects["HIGH"]
mn, mx = D.bbox_world(high)
ext = mx - mn
ctr = (mn + mx) * 0.5
args = types.SimpleNamespace(render_samples=32)
report = {"tag": TAG, "views": {}}

for T in (10000, 2000):
    low = bpy.data.objects.get("LOD_%d" % T)
    if low is None:
        continue
    tex = os.path.join(HERE, "lod_%d" % T, "tex", "LOD_%d_normal_dt.png" % T)
    if not os.path.exists(tex):
        print("MISSING", tex, flush=True)
        continue
    img = bpy.data.images.load(tex, check_existing=False)
    img.colorspace_settings.name = "Non-Color"
    mat = low.active_material
    texnode = next((n for n in mat.node_tree.nodes if n.type == "TEX_IMAGE"), None)
    if texnode is None:
        print("NO_TEX_NODE", T, flush=True)
        continue
    texnode.image = img
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is not None:
        bsdf.inputs["Base Color"].default_value = (0.72, 0.72, 0.72, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.5
        bsdf.inputs["Metallic"].default_value = 0.0
    paths = D.render_views(low, os.path.join(OUT, "LOD_%d" % T), cam, ctr, ext,
                           args, 1280, 720)
    report["views"]["LOD_%d" % T] = paths
    print("RENDERED", T, flush=True)

with open(os.path.join(HERE, "render_fixed_matched.json"), "w") as f:
    json.dump(report, f, indent=1)
print("FIXED_MATCHED_OK", flush=True)
