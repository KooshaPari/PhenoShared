"""Find the gun-barrel connected components in the raw source mesh, 2026-11-24.

The source is a photogrammetry-style scan: 35,307 connected components, largest
only 6,641 tris. The barrel is therefore very likely its own component(s).
This probe lists every component that reaches forward (x > 3.0) and sits above
the base plate, with its bbox, principal axis and length/diameter ratio, so the
barrel can be selected by rule rather than by hand.
"""
import bpy, bmesh, sys, os
import numpy as np

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
SRC = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
o = objs[0]
bm = bmesh.new()
bm.from_mesh(o.data)
bmesh.ops.triangulate(bm, faces=bm.faces[:])
bm.verts.ensure_lookup_table()
print("FACES", len(bm.faces), flush=True)

seen = set()
rows = []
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
    ctr = co.mean(0)
    d = co - ctr
    cov = d.T @ d / max(len(co) - 1, 1)
    evals, evecs = np.linalg.eigh(cov)
    order = np.argsort(evals)[::-1]
    evals = evals[order]
    evecs = evecs[:, order]
    length = 4.0 * np.sqrt(max(evals[0], 1e-12))
    width = 4.0 * np.sqrt(max(evals[1], 1e-12))
    rows.append((len(comp), mn, mx, ctr, evecs[:, 0], length,
                 length / max(width, 1e-9)))

bm.free()
print("ISLANDS", len(rows), flush=True)

cand = [r for r in rows if r[2][0] > 3.0 and r[2][2] > 0.10]
cand.sort(key=lambda r: -r[2][0])
print("FORWARD_ISLANDS", len(cand), flush=True)
for n, mn, mx, ctr, ax, L, ratio in cand[:60]:
    print("  n=%5d x[%6.3f,%6.3f] y[%6.3f,%6.3f] z[%6.3f,%6.3f] axis=(%6.3f,%6.3f,%6.3f) len=%5.2f L/W=%6.1f"
          % (n, mn[0], mx[0], mn[1], mx[1], mn[2], mx[2], ax[0], ax[1], ax[2], L, ratio),
          flush=True)

# longest thin components anywhere
rows.sort(key=lambda r: -(r[5] if r[6] > 6 else 0))
print("LONG_THIN_TOP20", flush=True)
for n, mn, mx, ctr, ax, L, ratio in rows[:20]:
    print("  n=%5d x[%6.3f,%6.3f] y[%6.3f,%6.3f] z[%6.3f,%6.3f] axis=(%6.3f,%6.3f,%6.3f) len=%5.2f L/W=%6.1f"
          % (n, mn[0], mx[0], mn[1], mx[1], mn[2], mx[2], ax[0], ax[1], ax[2], L, ratio),
          flush=True)

print("DONE_COMPONENTS", flush=True)
