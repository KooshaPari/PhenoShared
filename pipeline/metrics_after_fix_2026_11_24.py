"""metrics_after_fix_2026_11_24.py -- re-run the LOD metrics after the plate fix.

Reuses pipeline/metrics_lod_2026_11_24.py unchanged (imported, then LEVELS and
the output path are overridden) so the definition of every metric is identical
to the published metrics.json. Inputs:

  logs/blender_counts_after_fix.txt   calibrated bmesh recount of the new GLBs
  out/t72b/pipeline_repair3_2026_11_24.json   what was built and with which
                                              per-rung solidify thickness

Writes metrics_after_fix_2026_11_24.json (metrics.json itself is preserved as
the before-fix record).
"""
import importlib.util
import json
import os
import re
import sys

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
_spec = importlib.util.spec_from_file_location(
    "mlod", os.path.join(ROOT, "pipeline", "metrics_lod_2026_11_24.py"))
mlod = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(mlod)

COUNTS = os.path.join(ROOT, "logs", "blender_counts_after_fix.txt")
PIPE = os.path.join(ROOT, "out", "t72b", "pipeline_repair3_final_2026_11_24.json")


def parse_counts(path):
    out = {}
    if not os.path.exists(path):
        raise SystemExit("missing %s; run blender_count_all.py first" % path)
    for line in open(path, encoding="utf-8", errors="replace"):
        if not line.startswith("RESULT\t"):
            continue
        parts = line.rstrip("\n").split("\t")
        f = parts[1]
        kv = dict(p.split("=", 1) for p in parts[2:] if "=" in p)
        out[os.path.normcase(os.path.abspath(f))] = int(kv["tris_drawn"])
    return out


def tris_of(counts, rel):
    key = os.path.normcase(os.path.abspath(os.path.join(ROOT, rel)))
    if key not in counts:
        raise SystemExit("no count for %s in %s" % (rel, COUNTS))
    return counts[key]


def main():
    counts = parse_counts(COUNTS)
    with open(PIPE, encoding="utf-8") as fh:
        pipe = json.load(fh)

    levels = []
    for T in (10000, 5000, 2000, 1000, 500):
        rec = pipe["lod"]["vox_%d" % T]
        rel = rec["export"]["glb"]
        levels.append(("VOX_%d" % T, "T72B_VOX_%d" % T, tris_of(counts, rel),
                       "voxel %.2f + QEM, solidify %.2f" % (rec["voxel"],
                                                            rec["solidify_thickness"])))
    levels.append(("COL_10000", "T72B_10000",
                   tris_of(counts, r"out\t72b\lod_10000\lod_10000.glb"),
                   "plain QEM collapse (unchanged)"))
    levels.append(("COL_5000", "T72B_COL_5000",
                   tris_of(counts, r"out\t72b\lod_col_5000\lod_5000.glb"),
                   "plain QEM collapse (unchanged)"))

    mlod.LEVELS = levels
    mlod.OUTJSON = os.path.join(ROOT, "metrics_after_fix_2026_11_24.json")
    print("levels:", [(a, b, c) for a, b, c, _ in levels])
    return mlod.main()


if __name__ == "__main__":
    sys.exit(main())
