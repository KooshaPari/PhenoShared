"""Report per-part bounding boxes and centres so part layout (assembled vs print plate) is provable."""
import glob
import json
import os
import sys

import bpy
import mathutils

root = sys.argv[sys.argv.index("--") + 1]
files = sorted(glob.glob(os.path.join(root, "**", "*.[sS][tT][lL]"), recursive=True))
bpy.ops.wm.read_factory_settings(use_empty=True)
rows = []
for p in files:
    before = set(bpy.data.objects.keys())
    try:
        bpy.ops.wm.stl_import(filepath=p)
    except Exception as e:  # noqa: BLE001
        rows.append({"file": os.path.relpath(p, root), "error": f"{type(e).__name__}: {e}"})
        continue
    new = [bpy.data.objects[k] for k in bpy.data.objects.keys() if k not in before]
    for o in new:
        if o.type != "MESH":
            continue
        mn = mathutils.Vector((1e18, 1e18, 1e18))
        mx = mathutils.Vector((-1e18, -1e18, -1e18))
        n = 0
        for v in o.data.vertices:
            w = o.matrix_world @ v.co
            mn = mathutils.Vector((min(mn.x, w.x), min(mn.y, w.y), min(mn.z, w.z)))
            mx = mathutils.Vector((max(mx.x, w.x), max(mx.y, w.y), max(mx.z, w.z)))
            n += 1
        rows.append({"file": os.path.relpath(p, root).encode("ascii", "replace").decode(),
                     "tris": len(o.data.polygons), "verts": n,
                     "min": [round(v, 1) for v in mn], "max": [round(v, 1) for v in mx],
                     "ctr": [round((mn[i] + mx[i]) / 2, 1) for i in range(3)]})
out = "pipeline/part_layout.json"
open(out, "w").write(json.dumps(rows, indent=1))
tot_t = sum(r.get("tris", 0) for r in rows)
print(f"PARTS={len(rows)} TRIS={tot_t}")
for r in sorted(rows, key=lambda r: -r.get("tris", 0))[:15]:
    print(f"  {r['tris']:>7} ctr={r['ctr']} min={r['min']} file={r['file'][:44]}")
