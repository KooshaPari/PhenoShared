"""round2_probe_dihedral_2026_11_25.py -- dihedral-angle distribution of the voxel LODs.

Why: AUTO30 (smooth with sharp edges above 30 deg) measured almost identical to the
flat-shaded control, which only makes sense if most of the voxel mesh's dihedral angles
are already above 30 deg. This measures that directly, on the shipped GLBs, before any
welding (the geometry that is rendered) and after welding (the geometry the variant
renders).

Run:
  blender -b -P pipeline\\round2_probe_dihedral_2026_11_25.py
"""
import bmesh
import bpy
import json
import math
import os
import sys

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod  # noqa: E402

OUT = os.path.join(ROOT, "out", "t72b", "round2", "probe_dihedral.json")
THRESH = [10, 20, 30, 45, 60, 90]


def dihedral_stats(bm):
    angles = []
    for e in bm.edges:
        if len(e.link_faces) == 2:
            a, b = e.link_faces
            try:
                ang = a.normal.angle(b.normal, 0.0)
            except ValueError:
                ang = math.pi
            angles.append(math.degrees(ang))
    if not angles:
        return {"edges": 0}
    n = len(angles)
    out = {"edges": n,
           "mean_deg": round(sum(angles) / n, 2),
           "median_deg": round(sorted(angles)[n // 2], 2)}
    for t in THRESH:
        out["frac_above_%d" % t] = round(sum(1 for x in angles if x > t) / n, 4)
    return out


res = {}
for T in (10000, 5000, 2000, 1000, 500):
    path = os.path.join(ROOT, "out", "t72b", "lod_vox_%d" % T, "lod_%d.glb" % T)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    before = dihedral_stats(bm)
    bm.free()
    # weld the same way the variants do, then re-measure on the shared-vertex mesh
    dlod.deselect_all()
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.0001)
    bpy.ops.object.mode_set(mode="OBJECT")
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    after = dihedral_stats(bm)
    bm.free()
    res[str(T)] = {"as_shipped": before, "after_weld": after}
    print(T, json.dumps(res[str(T)]), flush=True)

with open(OUT, "w", encoding="utf-8") as f:
    json.dump(res, f, indent=1)
print("wrote", OUT)
print("DIHEDRAL_OK", flush=True)
