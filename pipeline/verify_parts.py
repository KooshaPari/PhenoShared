"""Import every STL in a directory into Blender, join, and report verified counts."""
import glob
import json
import os
import sys

import bpy
import mathutils

root = sys.argv[sys.argv.index("--") + 1]
files = sorted(glob.glob(os.path.join(root, "**", "*.[sS][tT][lL]"), recursive=True))
bpy.ops.wm.read_factory_settings(use_empty=True)

imported = 0
failed = []
for p in files:
    try:
        bpy.ops.wm.stl_import(filepath=p)
        imported += 1
    except Exception as e:  # noqa: BLE001
        failed.append(f"{os.path.basename(p)}: {type(e).__name__}: {e}")

meshes = [o for o in bpy.data.objects if o.type == "MESH"]
faces = sum(len(o.data.polygons) for o in meshes)
verts = sum(len(o.data.vertices) for o in meshes)
tris = 0
for o in meshes:
    for poly in o.data.polygons:
        tris += max(1, len(poly.vertices) - 2)
mn = mathutils.Vector((1e18, 1e18, 1e18))
mx = mathutils.Vector((-1e18, -1e18, -1e18))
for o in meshes:
    for v in o.data.vertices:
        w = o.matrix_world @ v.co
        mn = mathutils.Vector((min(mn.x, w.x), min(mn.y, w.y), min(mn.z, w.z)))
        mx = mathutils.Vector((max(mx.x, w.x), max(mx.y, w.y), max(mx.z, w.z)))
res = {"root": root, "files": len(files), "imported": imported, "objects": len(meshes),
       "faces": faces, "tris": tris, "verts": verts,
       "bbox_min": [round(v, 3) for v in mn], "bbox_max": [round(v, 3) for v in mx],
       "dims": [round(mx.x - mn.x, 3), round(mx.y - mn.y, 3), round(mx.z - mn.z, 3)],
       "failed": failed[:5], "failed_count": len(failed),
       "blender": bpy.app.version_string}
print("PARTS_VERIFY:" + json.dumps(res))
