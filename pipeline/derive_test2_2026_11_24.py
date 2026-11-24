"""Second derivation test: are tank_only's world-space vertices located on
destroyed's surface, within a stated tolerance?

Uses scipy.spatial.cKDTree. Reports the fraction of tank_only vertices within
1e-4 / 1e-3 / 1e-2 units of some destroyed vertex, plus the distance percentiles.
Read-only. Output: logs/t72b_derivation2_2026_11_24.json
"""
import importlib.util
import json
import os

import numpy as np
from scipy.spatial import cKDTree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location(
    "cmp", os.path.join(ROOT, "pipeline", "compare_t72b_glbs_2026_11_24.py"))
cmp_mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cmp_mod)

A = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")
B = os.path.join(ROOT, "assets", "sketchfab", "t72b_destroyed.glb")


def raw_positions(path):
    gltf, blob = cmp_mod.load_glb(path)
    pos, tris, per_mesh = cmp_mod.world_positions(gltf, blob)
    return np.unique(pos, axis=0), tris, per_mesh


def main():
    a, a_tris, _ = raw_positions(A)
    b, b_tris, b_per = raw_positions(B)
    tree = cKDTree(b)
    dist, idx = tree.query(a, k=1, workers=-1)
    res = {
        "tank_only_world_verts": int(len(a)),
        "destroyed_world_verts": int(len(b)),
        "tank_only_tris": a_tris,
        "destroyed_tris": b_tris,
        "fraction_tank_only_within": {
            "1e-4": round(float((dist <= 1e-4).mean()), 6),
            "1e-3": round(float((dist <= 1e-3).mean()), 6),
            "1e-2": round(float((dist <= 1e-2).mean()), 6),
            "5e-2": round(float((dist <= 5e-2).mean()), 6),
        },
        "distance_percentiles": {
            "p50": round(float(np.percentile(dist, 50)), 8),
            "p90": round(float(np.percentile(dist, 90)), 8),
            "p99": round(float(np.percentile(dist, 99)), 8),
            "max": round(float(dist.max()), 6),
        },
        "destroyed_tris_surviving_as_matches": int(len(np.unique(idx))),
    }
    # which destroyed objects are the unmatched tank_only verts nearest to?
    far = a[dist > 1e-3]
    if len(far):
        res["unmatched_tank_only_verts"] = int(len(far))
        res["unmatched_bbox_min"] = far.min(axis=0).round(3).tolist()
        res["unmatched_bbox_max"] = far.max(axis=0).round(3).tolist()
    with open(os.path.join(ROOT, "logs", "t72b_derivation2_2026_11_24.json"), "w",
              encoding="utf-8") as fh:
        json.dump(res, fh, indent=1)
    print(json.dumps(res, indent=1))


if __name__ == "__main__":
    main()
