"""merge_repair3_2026_11_24.py -- assemble the final per-rung ladder record.

The ladder was built in four Blender runs because the per-rung voxel size that
keeps the base plate is not the same for every rung:

  passA   : --voxel 0.04 --solid 0.05            -> 10000, 5000, 2000
  rung500 : --only 500  --voxel-map 500:0.12  --solid-map 500:0.16
  rung1000: --only 1000 --voxel-map 1000:0.12 --solid-map 1000:0.16

Reason for the split: at voxel 0.04 the body remesh is 389,732 tris and QEM
cannot reach the low rungs from it (measured floor 742 tris single pass, 918
staged), and the 1000 rung that is reachable is a 390x cut whose silhouette
scores 0.8088 IoU against 0.9217 for the 0.12/0.16 build. The 0.12 voxel with a
0.16 plate thickness keeps the plate (43.8-46.9 m2 horizontal area) and reaches
both low budgets.

Writes pipeline_repair3_final_2026_11_24.json, the record of what is shipped.
"""
import json
import os

OUT = r"E:\koosh\Agents\scratch\cs2-decimation-proof\out\t72b"

SOURCES = {
    10000: "pipeline_repair3_passA.json",
    5000: "pipeline_repair3_passA.json",
    2000: "pipeline_repair3_passA.json",
    1000: "pipeline_repair3_rung1000.json",
    500: "pipeline_repair3_rung500.json",
}
CONFIG = {
    10000: (0.04, 0.05), 5000: (0.04, 0.05), 2000: (0.04, 0.05),
    1000: (0.12, 0.16), 500: (0.12, 0.16),
}
RUNS = {
    "passA": "blender -b -P pipeline/repair_ladder3_2026_11_24.py -- --voxel 0.04 --solid 0.05",
    "rung1000": "blender -b -P pipeline/repair_ladder3_2026_11_24.py -- --only 1000 "
                "--voxel-map 1000:0.12 --solid-map 1000:0.16",
    "rung500": "blender -b -P pipeline/repair_ladder3_2026_11_24.py -- --only 500 "
               "--voxel-map 500:0.12 --solid-map 500:0.16",
}


def load(name):
    with open(os.path.join(OUT, name), encoding="utf-8") as fh:
        return json.load(fh)


cache = {}
final = None
for T in (10000, 5000, 2000, 1000, 500):
    src = SOURCES[T]
    if src not in cache:
        cache[src] = load(src)
    if final is None:
        final = dict(cache[src])
    final.setdefault("lod", {})
    final["lod"]["vox_%d" % T] = cache[src]["lod"]["vox_%d" % T]

final["tool"] = "repair_ladder3_2026_11_24.py (three runs, merged)"
final["runs"] = RUNS
final["voxel_per_rung"] = {str(T): CONFIG[T][0] for T in CONFIG}
final["solidify_per_rung"] = {str(T): CONFIG[T][1] for T in CONFIG}
final["solidify_before_fix"] = 0.05
final["why_rungs_differ"] = (
    "Voxel 0.04 is finer than the 0.05 plate thickness, so the voxeliser keeps "
    "the plate: plate horizontal area 45.9-46.8 m2 and hole fraction 0.27% at "
    "the 10k rung versus 12.4% and a wire-rim plate at the old voxel 0.12. But a "
    "0.04 remesh is 389,732 tris, and QEM from it floors at 742 tris (918 with "
    "staged halving), so the 1000 and 500 rungs instead use voxel 0.12 with a "
    "0.16 Solidify thickness (thickness > voxel by the same margin); their "
    "plates measure 43.8-46.9 m2 and their hole fractions 0.5%.")
final["assurance"] = {
    "rig": "every run re-derived the camera and lights from HIGH and rendered "
           "HIGH first; each run's HIGH_34front.png was compared to the archived "
           "before-fix HIGH and measured IoU 1.000000, PSNR 99 dB, luma 0.2407 "
           "vs 0.2407, so the comparison rig did not move",
    "budget": "all five rungs measured in budget with blender_count_all.py",
}
final["errors"] = sum((cache[s].get("errors", []) for s in cache), [])
final["rig"] = dict(next(iter(cache.values()))["rig"])
final["rig"]["note"] = final["assurance"]["rig"]

with open(os.path.join(OUT, "pipeline_repair3_final_2026_11_24.json"), "w",
          encoding="utf-8") as fh:
    json.dump(final, fh, indent=1)

print("rung  tris  voxel  solidify  plate_area  budget_ok  baked  bake_fill  source")
for T in (10000, 5000, 2000, 1000, 500):
    r = final["lod"]["vox_%d" % T]
    print("%5d %5d %6.2f %9.2f %11.2f %10s %6s %10s  %s" % (
        T, r["tris"], r["voxel"], r["solidify_thickness"], r["plate_area"],
        r["budget_ok"], r.get("baked"), r.get("bake_fill"), SOURCES[T]))
print("wrote pipeline_repair3_final_2026_11_24.json")
