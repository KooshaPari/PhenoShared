import bpy, os, csv, math
from mathutils import Vector

path = r"E:\koosh\Agents\scratch\cs2-decimation-proof\assets\sketchfab\military_landvehicle_kit.glb"
out = r"E:\koosh\Agents\scratch\cs2-decimation-proof\out\landvehicle_objects.csv"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
rows = []
for o in [x for x in bpy.context.scene.objects if x.type == "MESH"]:
    o.data.calc_loop_triangles()
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
    mn = Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb)))
    mx = Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb)))
    ctr = (mn + mx) * 0.5
    dim = mx - mn
    rows.append({
        "name": o.name,
        "tris": len(o.data.loop_triangles),
        "verts": len(o.data.vertices),
        "cx": round(ctr.x, 3), "cy": round(ctr.y, 3), "cz": round(ctr.z, 3),
        "dx": round(dim.x, 3), "dy": round(dim.y, 3), "dz": round(dim.z, 3),
        "mats": len(o.data.materials),
    })
rows.sort(key=lambda r: -r["tris"])
with open(out, "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
    w.writeheader()
    w.writerows(rows)
print("TOTAL_OBJECTS", len(rows))
print("TOTAL_TRIS", sum(r["tris"] for r in rows))
for r in rows[:40]:
    print("{name:24s} tris={tis:8d} verts={verts:8d} c=({cx:8.2f},{cy:8.2f},{cz:7.2f}) d=({dx:7.2f},{dy:7.2f},{dz:6.2f})".format(
        name=r["name"], tis=r["tris"], verts=r["verts"], cx=r["cx"], cy=r["cy"], cz=r["cz"],
        dx=r["dx"], dy=r["dy"], dz=r["dz"]))
