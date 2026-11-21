"""Clay-shaded isolated renders for a fair geometry comparison.

Every object (HIGH and every LOD) gets the same neutral Principled material, so
the only variable is geometry. This is the honest "does decimation look bad?"
test: no normal maps, no albedo, no material differences.

  blender -b out/<tag>/work.blend -P pipeline/rerender_clay.py -- --tag <tag> --samples 32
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
SAMPLES = int(argval("--samples", "32"))
OUT = os.path.join(HERE, "renders_clay")
os.makedirs(OUT, exist_ok=True)

spec = importlib.util.spec_from_file_location(
    "dlod", os.path.join(HERE, "..", "..", "pipeline", "dlod.py"))
D = importlib.util.module_from_spec(spec)
spec.loader.exec_module(D)

sc = bpy.context.scene
cam = bpy.data.objects["Cam"]
high = bpy.data.objects["HIGH"]
lows = sorted([o for o in bpy.data.objects
               if o.type == "MESH" and o.name.startswith("LOD_")],
              key=lambda o: len(o.data.polygons))

clay = bpy.data.materials.new("CLAY_compare")
clay.use_nodes = True
bsdf = next(n for n in clay.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
bsdf.inputs["Base Color"].default_value = (0.72, 0.72, 0.72, 1.0)
bsdf.inputs["Roughness"].default_value = 0.5
bsdf.inputs["Metallic"].default_value = 0.0

mn, mx = D.bbox_world(high)
ext = mx - mn
ctr = (mn + mx) * 0.5
args = types.SimpleNamespace(render_samples=SAMPLES)
report = {"tag": TAG, "material": "clay", "samples": SAMPLES, "views": {}}


def do(obj, prefix):
    obj.data.materials.clear()
    obj.data.materials.append(clay)
    obj.active_material = clay
    paths = D.render_views(obj, os.path.join(OUT, prefix), cam, ctr, ext,
                           args, 1280, 720)
    report["views"][prefix] = paths
    print("RENDERED", prefix, flush=True)


do(high, "HIGH")
for o in lows:
    do(o, o.name)

with open(os.path.join(HERE, "rerender_clay_report.json"), "w") as f:
    json.dump(report, f, indent=1)
print("CLAY_OK", flush=True)
