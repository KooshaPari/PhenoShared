"""probe_plate_area_2026_11_24.py -- locate the base plate and measure its area.

The renders show a flat rectangular display plate under the tank. To measure
its survival objectively I need (a) the z band it occupies and (b) how much of
its surface area any LOD keeps.

Method: bucket triangle area by (z band, orientation). Horizontal area is the
sum of triangle areas with |normal.z| > 0.8, i.e. surfaces you could stand a
level on. The plate is the one wide horizontal surface whose area does not
depend on the tank's small features, so it shows up as a tall spike in one
z band.

Prints a per-band table for the welded source and for each named GLB.

Run: blender -b -P pipeline/probe_plate_area_2026_11_24.py
"""
import json
import os
import sys

import bmesh
import bpy
import numpy as np

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
OUTJSON = os.path.join(ROOT, "out", "t72b", "matrix", "plate_area.json")


def measure(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.normal_update()
    zs = np.array([v.co.z for v in bm.verts])
    zmin, zmax = float(zs.min()), float(zs.max())
    band = 0.1
    nb = int(np.ceil((zmax - zmin) / band))
    total = np.zeros(nb)
    horiz = np.zeros(nb)
    for f in bm.faces:
        c = f.calc_center_median()
        a = f.calc_area()
        i = min(nb - 1, int((c.z - zmin) / band))
        total[i] += a
        if abs(f.normal.z) > 0.8:
            horiz[i] += a
    bm.free()
    return {"path": os.path.relpath(path, ROOT), "tris": sum(1 for _ in []),
            "zmin": round(zmin, 4), "zmax": round(zmax, 4), "band": band,
            "bands": [{"i": i, "z0": round(zmin + i * band, 3),
                       "z1": round(zmin + (i + 1) * band, 3),
                       "total_area": round(float(total[i]), 3),
                       "horizontal_area": round(float(horiz[i]), 3)}
                      for i in range(nb)]}


targets = [(os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb"), "source")]
mroot = os.path.join(ROOT, "out", "t72b", "matrix")
for name in sorted(os.listdir(mroot)):
    p = os.path.join(mroot, name, "lod_10000.glb")
    if os.path.exists(p):
        targets.append((p, name))
for lvl in ("lod_vox_10000", "lod_vox_5000"):
    p = os.path.join(ROOT, "out", "t72b", lvl, "lod_%s.glb" % lvl.split("_")[-1])
    if os.path.exists(p):
        targets.append((p, "shipped_" + lvl))

res = {}
for path, name in targets:
    r = measure(path)
    res[name] = r
    top = sorted(r["bands"], key=lambda b: -b["horizontal_area"])[:3]
    print("%-16s z=[%.3f, %.3f] horizontal-area top bands: %s" % (
        name, r["zmin"], r["zmax"],
        ", ".join("z %.2f-%.2f: %.1f m2" % (b["z0"], b["z1"], b["horizontal_area"])
                  for b in top)), flush=True)

# dump the full source profile
with open(OUTJSON, "w", encoding="utf-8") as fh:
    json.dump(res, fh, indent=1)
print("SOURCE_BANDS")
for b in res["source"]["bands"]:
    print("  z %.2f-%.2f total=%8.2f horizontal=%8.2f" % (
        b["z0"], b["z1"], b["total_area"], b["horizontal_area"]))
print("DONE_PLATE_AREA")
