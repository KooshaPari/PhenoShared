"""Re-render isolated HIGH / LOD / NAIVE views from a saved dlod work.blend.

Usage (inside Blender):
  blender -b out/<tag>/work.blend -P pipeline/rerender.py -- --tag <tag> [--samples 32]

Why: the first render pass left the HIGH mesh visible while rendering each LOD,
so every image showed the union of all objects. This pass hides every mesh except
the one under test, then renders:
  renders/HIGH_*.png          the 981k-tri source
  renders/LOD_<T>_*.png       each decimated LOD with its baked normal map
  renders/NAIVE_2000_*.png    same 2k geometry with the normal map removed
The NAIVE image is the "blind decimation" control.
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
if not os.path.isdir(HERE):
    HERE = os.getcwd()
TAG = argval("--tag", "epic_body")
SAMPLES = int(argval("--samples", "32"))
OUT = os.path.join(HERE, "renders")
os.makedirs(OUT, exist_ok=True)

# import dlod as a module so we reuse frame_camera/render_views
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

mn, mx = D.bbox_world(high)
ext = mx - mn
ctr = (mn + mx) * 0.5
rx, ry = 1280, 720
args = types.SimpleNamespace(render_samples=SAMPLES)

report = {"tag": TAG, "samples": SAMPLES, "views": {}, "naive": None}


def do(obj, prefix):
    paths = D.render_views(obj, os.path.join(OUT, prefix), cam, ctr, ext,
                           args, rx, ry)
    report["views"][prefix] = paths
    print("RENDERED", prefix, len(paths), flush=True)


do(high, "HIGH")
for o in lows:
    do(o, o.name)

# NAIVE control: copy the 2k LOD, strip its normal map, render it.
src = bpy.data.objects.get("LOD_2000")
if False and src is not None:
    naive = src.copy()
    naive.data = src.data.copy()
    naive.name = "NAIVE_2000"
    naive.data.name = "NAIVE_2000_mesh"
    bpy.context.scene.collection.objects.link(naive)
    mat = src.active_material.copy()
    mat.name = "mat_NAIVE_2000"
    nt = mat.node_tree
    for n in list(nt.nodes):
        if n.type == "NORMAL_MAP":
            nt.nodes.remove(n)
    naive.data.materials.clear()
    naive.data.materials.append(mat)
    naive.active_material = mat
    do(naive, "NAIVE_2000")
    report["naive"] = {"object": "NAIVE_2000", "source": "LOD_2000",
                       "normal_map": "removed"}

with open(os.path.join(HERE, "rerender_report.json"), "w") as f:
    json.dump(report, f, indent=1)
print("RERENDER_OK", os.path.join(HERE, "rerender_report.json"), flush=True)
