"""diff_before_after_2026_11_24.py -- before/after table for the plate fix.

Reads the archived before-fix metrics (metrics_before_fix.json) and the
after-fix metrics (metrics_after_fix_2026_11_24.json), both produced by
pipeline/metrics_lod_2026_11_24.py, and prints/records per-level means.

Hole fraction is a per-view value in both files, so the mean is taken here over
the same four views (34front, side, rear, barrel) and the mean is not a value
either source file already stored.
"""
import json
import os

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
BEFORE = os.path.join(ROOT, "out", "t72b", "baseline_2026_11_24_before_fix",
                      "metrics_before_fix.json")
AFTER = os.path.join(ROOT, "metrics_after_fix_2026_11_24.json")
OUT = os.path.join(ROOT, "out", "t72b", "before_after_2026_11_24.json")
VIEWS = ["34front", "side", "rear", "barrel"]


def load(p):
    with open(p, encoding="utf-8") as fh:
        return json.load(fh)


def means(rec):
    v = rec["views"]
    hole = sum(v[k]["hole_fraction_lod"] for k in VIEWS) / len(VIEWS)
    hole_h = sum(v[k]["hole_fraction_high"] for k in VIEWS) / len(VIEWS)
    return {"hole_lod": round(hole, 6), "hole_high": round(hole_h, 6),
            "iou": rec["mean"]["iou_hard"], "iou_filled": rec["mean"]["iou_hard_holes_filled"],
            "psnr": rec["mean"]["psnr_union_db"], "ssim": rec["mean"]["ssim_crop"],
            "psnr_project": rec["mean"]["project_psnr_db"],
            "tris": rec["tris_shipped"]}


b, a = load(BEFORE), load(AFTER)
rows = []
print("%-10s %6s %6s %9s %9s %8s %8s %7s %7s %9s %9s" % (
    "level", "tris_b", "tris_a", "hole_b", "hole_a", "iou_b", "iou_a",
    "psnr_b", "psnr_a", "ssim_b", "ssim_a"))
print("-" * 100)
for lvl in ("VOX_10000", "VOX_5000", "VOX_2000", "VOX_1000", "VOX_500",
            "COL_10000", "COL_5000"):
    mb, ma = means(b["levels"][lvl]), means(a["levels"][lvl])
    rows.append({"level": lvl, "before": mb, "after": ma})
    print("%-10s %6d %6d %9.4f %9.4f %8.4f %8.4f %7.2f %7.2f %9.4f %9.4f" % (
        lvl, mb["tris"], ma["tris"], mb["hole_lod"], ma["hole_lod"],
        mb["iou"], ma["iou"], mb["psnr"], ma["psnr"], mb["ssim"], ma["ssim"]))
print()
print("HIGH-own hole fraction (same definition): before %.4f  after %.4f" % (
    means(b["levels"]["VOX_10000"])["hole_high"],
    means(a["levels"]["VOX_10000"])["hole_high"]))
with open(OUT, "w", encoding="utf-8") as fh:
    json.dump({"views": VIEWS, "rows": rows}, fh, indent=1)
print("wrote", OUT)
