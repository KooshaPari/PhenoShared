"""Correct the provenance labels in the legacy T72B pipeline reports, 2026-11-24.

Two defects are fixed here, without touching any mesh:
  1. out/t72b/pipeline.json said its source was t72b_destroyed.glb and gave
     1,300,021 as that file's count. In reality that run imported
     t72b_tank_only.glb (1,300,098 tris; 1,300,021 after weld). The destroyed
     asset is 1,479,562 tris and was never used for this ladder.
  2. both legacy JSONs are marked as superseded by the repair report, so nobody
     re-quotes their internal counts as current.

Run: python pipeline/fix_provenance_2026_11_24.py
"""
import json
import os

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
OUT = os.path.join(ROOT, "out", "t72b")

CORRECTION = {
    "corrected_on": "2026-11-24",
    "defect": "source file label and welded-triangle count were attributed to the wrong asset",
    "was": {"source": "assets/sketchfab/t72b_destroyed.glb", "high_tris": 1300021},
    "is": {
        "source": "assets/sketchfab/t72b_tank_only.glb",
        "imported_tris": 1300098,
        "welded_tris": 1300021,
        "weld_threshold": 0.0001,
        "note": "1,300,021 is tank_only AFTER merge-by-distance 0.0001, not destroyed",
        "t72b_destroyed_tris": 1479562,
    },
    "evidence": "out/t72b_10k_tankonly.log: 'IMPORTED tris=1300098' then "
                "'WELDED tris=1300021'; blender_count_all.py reads 1,479,562 for "
                "t72b_destroyed.glb and 1,300,098 for t72b_tank_only.glb",
}

p = os.path.join(OUT, "pipeline.json")
with open(p) as f:
    d = json.load(f)
d["source"] = "assets/sketchfab/t72b_tank_only.glb"
d["high_tris"] = 1300098
d["welded_tris"] = 1300021
d["high_verts"] = 912139
d["welded_verts"] = 652789
d["provenance_correction"] = CORRECTION
d["superseded_by"] = "out/t72b/pipeline_repair2_2026_11_24.json"
d["superseded_reason"] = "collapse 10k only, pre-repair pipeline; see REPAIR_2026-11-24.md"
with open(p, "w") as f:
    json.dump(d, f, indent=1)
print("rewrote", p)

p2 = os.path.join(OUT, "pipeline_voxel.json")
with open(p2) as f:
    d2 = json.load(f)
d2["source"] = "assets/sketchfab/t72b_tank_only.glb"
d2["high_tris"] = 1300098
d2["welded_tris"] = 1300021
d2["provenance_correction"] = {
    "corrected_on": "2026-11-24",
    "note": "high_tris 1,300,098 was already correct for tank_only; the same number "
            "was mislabelled as t72b_destroyed in pipeline.json",
}
d2["superseded_by"] = "out/t72b/pipeline_repair2_2026_11_24.json"
d2["superseded_reason"] = ("coarse-voxel (0.2-0.5) LODs with eroded barrel and "
                           "detached plate slivers; see REPAIR_2026-11-24.md")
with open(p2, "w") as f:
    json.dump(d2, f, indent=1)
print("rewrote", p2)
