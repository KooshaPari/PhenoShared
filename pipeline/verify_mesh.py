"""Blender headless mesh verification: import each path, report faces/verts/dims.

Usage: blender -b --python verify_mesh.py -- file1 [file2 ...]
Writes JSON to stdout prefixed with VERIFY_JSON:
"""
import json
import os
import sys

import bpy

paths = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
results = []
for p in paths:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ext = os.path.splitext(p)[1].lower()
    err = None
    try:
        if ext in (".glb", ".gltf"):
            bpy.ops.import_scene.gltf(filepath=p)
        elif ext == ".stl":
            try:
                bpy.ops.wm.stl_import(filepath=p)
            except AttributeError:
                bpy.ops.import_mesh.stl(filepath=p)
        elif ext == ".obj":
            try:
                bpy.ops.wm.obj_import(filepath=p)
            except AttributeError:
                bpy.ops.import_scene.obj(filepath=p)
        elif ext == ".ply":
            bpy.ops.wm.ply_import(filepath=p)
        elif ext == ".fbx":
            bpy.ops.import_scene.fbx(filepath=p)
        else:
            err = f"unsupported {ext}"
    except Exception as e:  # noqa: BLE001
        err = f"{type(e).__name__}: {e}"

    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    faces = sum(len(o.data.polygons) for o in meshes)
    # triangles after triangulation count
    tris = 0
    verts = 0
    mats = set()
    for o in meshes:
        me = o.data
        verts += len(me.vertices)
        for poly in me.polygons:
            tris += max(1, len(poly.vertices) - 2)
        for m in me.materials:
            if m:
                mats.add(m.name)
    dims = None
    if meshes:
        import mathutils
        mn = mathutils.Vector((1e18, 1e18, 1e18))
        mx = mathutils.Vector((-1e18, -1e18, -1e18))
        for o in meshes:
            for v in o.data.vertices:
                w = o.matrix_world @ v.co
                mn = mathutils.Vector((min(mn.x, w.x), min(mn.y, w.y), min(mn.z, w.z)))
                mx = mathutils.Vector((max(mx.x, w.x), max(mx.y, w.y), max(mx.z, w.z)))
        dims = [round(mx.x - mn.x, 4), round(mx.y - mn.y, 4), round(mx.z - mn.z, 4)]
    results.append({"path": p, "size_bytes": os.path.getsize(p) if os.path.exists(p) else None,
                    "objects": len(meshes), "faces": faces, "tris": tris, "verts": verts,
                    "dims": dims, "materials": sorted(mats)[:10], "error": err})
    print(f"VERIFY {os.path.basename(p)}: faces={faces} tris={tris} verts={verts} dims={dims} err={err}")

print("VERIFY_JSON:" + json.dumps(results))
