"""Island inventory for the shipped LODs, 2026-11-24.

For every mesh in the given .glb: report per connected component
  tris, bbox dims, bbox diagonal as % of model diagonal, enclosed volume,
  and distance from the model centre.
Then print a histogram so a deletion threshold can be chosen from data.

Usage: blender -b -P island_probe.py -- <glb> [<glb> ...]
"""
import bpy, bmesh, sys, os
import numpy as np

paths = sys.argv[sys.argv.index("--") + 1:]


def analyse(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    total_min = np.array([1e30] * 3)
    total_max = np.array([-1e30] * 3)
    for o in objs:
        for v in o.data.vertices:
            w = o.matrix_world @ v.co
            total_min = np.minimum(total_min, np.array(w))
            total_max = np.maximum(total_max, np.array(w))
    model_diag = float(np.linalg.norm(total_max - total_min))
    print("\n=== %s  objects=%d model_diag=%.4f" % (os.path.basename(path), len(objs), model_diag), flush=True)
    rows = []
    for o in objs:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        bm.verts.ensure_lookup_table()
        seen = set()
        for f0 in bm.faces:
            if f0.index in seen:
                continue
            stack, comp = [f0], []
            seen.add(f0.index)
            while stack:
                f = stack.pop()
                comp.append(f)
                for e in f.edges:
                    for g in e.link_faces:
                        if g.index not in seen:
                            seen.add(g.index)
                            stack.append(g)
            vs = sorted({v.index for f in comp for v in f.verts})
            co = np.array([bm.verts[i].co[:] for i in vs])
            mn, mx = co.min(0), co.max(0)
            dim = mx - mn
            diag = float(np.linalg.norm(dim))
            # signed volume of the component
            vol = 0.0
            for f in comp:
                p = [np.array(v.co[:]) for v in f.verts]
                for k in range(1, len(p) - 1):
                    vol += float(np.dot(p[0], np.cross(p[k], p[k + 1]))) / 6.0
            ctr = (mn + mx) * 0.5
            dist = float(np.linalg.norm(ctr - (total_min + total_max) * 0.5))
            rows.append((len(comp), float(diag / model_diag), abs(vol), vol, dim, ctr, dist))
        bm.free()
    rows.sort(key=lambda r: -r[0])
    for r in rows:
        print("  island tris=%5d diag_pct=%6.2f%% |vol|=%9.5f signed=%9.5f dim=(%6.3f,%6.3f,%6.3f) ctr=(%7.3f,%7.3f,%7.3f) dist=%.3f"
              % (r[0], r[1] * 100, r[2], r[3], r[4][0], r[4][1], r[4][2],
                 r[5][0], r[5][1], r[5][2], r[6]), flush=True)
    print("  TOTAL_ISLANDS=%d tris=%d" % (len(rows), sum(r[0] for r in rows)), flush=True)


for p in paths:
    analyse(p)
print("DONE_ISLANDS", flush=True)
