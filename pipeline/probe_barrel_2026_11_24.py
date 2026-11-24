"""Barrel localisation probe, 2026-11-24.

Answers where the gun barrel is, numerically, so the repair can exempt it from
decimation with a stated geometric rule instead of a hand-picked bounding box.

Outputs:
  plate  : bbox of vertices with z < 0.0 (the ground plate)
  slices : for x bands, count / y range / z range / centroid of the vertices
           that are NOT plate, so the barrel shows up as a narrow cluster
  line   : least-squares fit of the narrow cluster's centroids per y band
"""
import bpy, sys, os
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
print("VERTS", len(co), flush=True)

plate = co[co[:, 2] < 0.0]
print("PLATE count=%d bbox_min=%s bbox_max=%s"
      % (len(plate),
         ["%.3f" % v for v in plate.min(0)],
         ["%.3f" % v for v in plate.max(0)]), flush=True)

up = co[co[:, 2] >= 0.0]
print("ABOVE_PLATE count=%d bbox_min=%s bbox_max=%s"
      % (len(up), ["%.3f" % v for v in up.min(0)],
         ["%.3f" % v for v in up.max(0)]), flush=True)

for x0 in np.arange(2.0, 6.0, 0.25):
    band = up[(up[:, 0] >= x0) & (up[:, 0] < x0 + 0.25)]
    if len(band) == 0:
        print("SLICE x=%5.2f..%5.2f  count=0" % (x0, x0 + 0.25), flush=True)
        continue
    print("SLICE x=%5.2f..%5.2f count=%6d  y[%6.3f,%6.3f] z[%6.3f,%6.3f]  ymed=%6.3f zmed=%6.3f"
          % (x0, x0 + 0.25, len(band), band[:, 1].min(), band[:, 1].max(),
             band[:, 2].min(), band[:, 2].max(),
             np.median(band[:, 1]), np.median(band[:, 2])), flush=True)

# Narrow-cluster extraction: for each x band, take vertices within +-0.35 of the
# band's lower-y cluster (barrel points sit at negative y side at large x).
pts = []
for x0 in np.arange(1.5, 5.9, 0.1):
    band = up[(up[:, 0] >= x0) & (up[:, 0] < x0 + 0.1)]
    if len(band) < 5:
        continue
    # cluster by y with 1D k-means-ish: take the 40% of points with smallest |y - median of lowest decile|
    lo = band[band[:, 1] <= np.percentile(band[:, 1], 15)]
    pts.append((x0, np.median(lo[:, 1]), np.median(lo[:, 2]), len(lo)))
print("LOWCLUSTER", ["x=%.2f y=%.3f z=%.3f n=%d" % p for p in pts], flush=True)

if len(pts) > 4:
    xs = np.array([p[0] for p in pts])
    ys = np.array([p[1] for p in pts])
    zs = np.array([p[2] for p in pts])
    Ay = np.polyfit(xs, ys, 1)
    Az = np.polyfit(xs, zs, 1)
    print("LINE y = %.4f*x + %.4f ; z = %.4f*x + %.4f" % (Ay[0], Ay[1], Az[0], Az[1]), flush=True)

print("DONE_BARREL", flush=True)
