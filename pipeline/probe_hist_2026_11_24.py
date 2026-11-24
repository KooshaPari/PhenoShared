"""Locate the gun tube in the +X forward region, 2026-11-24.

The plate rim lives at z 0.10-0.22 across the whole footprint, so a 2D (y,z)
histogram above the rim is printed for the forward x slabs where the tube is the
only structure besides the plate.
"""
import bpy, os, sys
import numpy as np

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
SRC = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
allco = []
for o in objs:
    for v in o.data.vertices:
        allco.append(tuple(o.matrix_world @ v.co))
co = np.array(allco, dtype=np.float64)

for lo, hi in ((2.6, 3.0), (3.0, 3.4), (3.4, 3.8), (3.8, 4.2), (4.2, 4.6), (4.6, 5.0)):
    band = co[(co[:, 0] >= lo) & (co[:, 0] < hi) & (co[:, 2] > 0.245)]
    print("\nSLAB x=[%.1f,%.1f) verts_above_rim=%d" % (lo, hi, len(band)), flush=True)
    if len(band) < 20:
        continue
    yb = np.arange(-2.9, 2.9, 0.4)
    zb = np.arange(0.24, 1.2, 0.12)
    H, _, _ = np.histogram2d(band[:, 1], band[:, 2], bins=(yb, zb))
    print("      z\\y " + " ".join("%6.2f" % v for v in yb[:-1]), flush=True)
    for j in range(len(zb) - 1):
        row = " ".join("%6d" % H[i, j] for i in range(len(yb) - 1))
        print("  z%5.2f %s" % (zb[j], row), flush=True)

print("DONE_HIST", flush=True)
