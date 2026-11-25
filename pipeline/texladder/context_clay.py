"""Context for the ladder deltas: how much does the normal map contribute at all?

The ladder's cost (2048 map vs smaller map) only means something next to the size of the
thing being reduced. This compares the archived clay render of each level
(`out/t72b/renders/T72B_<level>_34front.png`, no normal map) with the 2048 normal-mapped
render of the same level made in this session.

Caveat stated up front: the clay render comes from the session that built the mesh, the
normal-mapped render from re-imported shipped GLB bytes. If the silhouettes agree exactly
(`iou_hard` == 1.0), the geometry is the same and the difference is shading; if they do
not, the number is contaminated by geometry and is reported as such.

    python pipeline/texladder/context_clay.py
"""
import json
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path[:0] = [os.path.join(ROOT, "pipeline", "texladder"), os.path.join(ROOT, "pipeline")]
import pair_metrics as pm  # noqa: E402

REND = os.path.join(ROOT, "out", "t72b", "texladder", "renders")
CLAY = os.path.join(ROOT, "out", "t72b", "renders")
LEVELS = {"COL_10000": "T72B_10000", "COL_5000": "T72B_COL_5000", "VOX_10000": "T72B_VOX_10000",
          "VOX_5000": "T72B_VOX_5000", "VOX_2000": "T72B_VOX_2000", "VOX_1000": "T72B_VOX_1000",
          "VOX_500": "T72B_VOX_500"}


def main():
    out = {}
    print("%-12s %-10s %9s %9s %9s" % ("level", "vs", "IoU", "PSNR", "SSIM"))
    for lv, prefix in LEVELS.items():
        a = os.path.join(CLAY, "%s_34front.png" % prefix)
        b = os.path.join(REND, "%s_tex2048_34front.png" % lv)
        if not (os.path.exists(a) and os.path.exists(b)):
            print("%-12s missing input" % lv)
            continue
        r = pm.compare(a, b)
        out[lv] = r
        print("%-12s %-10s %9.6f %8.2f dB %9.5f" % (
            lv, "clay", r["iou_hard"], r["psnr_union_db"], r["ssim_crop"]))
    p = os.path.join(ROOT, "out", "t72b", "texladder", "context_clay.json")
    open(p, "w").write(json.dumps({"note": "archived clay 34front vs 2048 normal-mapped 34front",
                                  "levels": out}, indent=1))
    print("wrote", os.path.relpath(p, ROOT))


if __name__ == "__main__":
    main()
