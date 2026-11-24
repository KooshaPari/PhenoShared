"""Independent triangle/vertex counter. Verifier copy, written 2026-11-24.

Counts per glTF file:
  objects        = imported MESH objects in the scene (instances counted separately)
  unique_meshes  = distinct mesh datablocks
  tris_drawn     = sum of triangulated faces over every mesh OBJECT (as drawn, instances xN)
  verts_drawn    = sum of vertices over every mesh OBJECT
  unique_tris / unique_verts = over distinct mesh datablocks only

Triangulation is done explicitly with bmesh so ngons/quads are counted correctly and
nothing depends on glTF accessor honesty or on the version of Mesh.calc_loop_triangles.
"""
import sys
import bmesh
import bpy

paths = sys.argv[sys.argv.index("--") + 1:]


def tri_count(mesh):
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    t = len(bm.faces)
    v = len(bm.verts)
    bm.free()
    return t, v


for path in paths:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    try:
        bpy.ops.import_scene.gltf(filepath=path)
    except Exception as exc:  # noqa: BLE001
        print("IMPORT_FAIL\t%s\t%s" % (path, exc), flush=True)
        continue

    dg = bpy.context.evaluated_depsgraph_get()
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]

    tris_drawn = verts_drawn = 0
    for o in objs:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        if me is None:
            continue
        t, v = tri_count(me)
        tris_drawn += t
        verts_drawn += v
        ev.to_mesh_clear()

    uniq = {o.data.name: o.data for o in objs}
    utris = uverts = 0
    for me in uniq.values():
        t, v = tri_count(me)
        utris += t
        uverts += v

    print(
        "RESULT\t%s\tobjects=%d\tunique_meshes=%d\ttris_drawn=%d\tverts_drawn=%d\tunique_tris=%d\tunique_verts=%d"
        % (path, len(objs), len(uniq), tris_drawn, verts_drawn, utris, uverts),
        flush=True,
    )

print("DONE", flush=True)
