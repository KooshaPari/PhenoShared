"""compare_level_2026_11_24.py -- ad-hoc metric readout for one LOD prefix.

Usage:
  python pipeline/compare_level_2026_11_24.py T72B_VOX_1000

Prints the same numbers pipeline/metrics_lod_2026_11_24.py records, for the
four matched views, against out/t72b/renders/HIGH_<view>.png. Read-only.
"""
import importlib.util
import os
import sys

import numpy as np
from scipy.ndimage import binary_fill_holes

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
_spec = importlib.util.spec_from_file_location(
    "mlod", os.path.join(ROOT, "pipeline", "metrics_lod_2026_11_24.py"))
mlod = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(mlod)

REND = os.path.join(ROOT, "out", "t72b", "renders")
VIEWS = ["34front", "side", "rear", "barrel"]

prefix = sys.argv[1]
rows = []
for v in VIEWS:
    hp = os.path.join(REND, "HIGH_%s.png" % v)
    lp = os.path.join(REND, "%s_%s.png" % (prefix, v))
    if not os.path.exists(lp):
        print("missing", lp)
        continue
    H, T = mlod.load(hp), mlod.load(lp)
    hh, th = mlod.hard_mask(H), mlod.hard_mask(T)
    union = np.logical_or(hh, th)
    hb, tb = mlod.bbox(hh), mlod.bbox(th)
    x0, y0 = min(hb[0], tb[0]), min(hb[1], tb[1])
    x1, y1 = max(hb[2], tb[2]), max(hb[3], tb[3])
    crop = (slice(y0, y1 + 1), slice(x0, x1 + 1))
    hg, tg = mlod.luma(H), mlod.luma(T)
    r = {
        "view": v,
        "iou": round(mlod.iou_hard(hh, th), 4),
        "iou_filled": round(mlod.iou_hard(binary_fill_holes(hh),
                                          binary_fill_holes(th)), 4),
        "hole": round(mlod.hole_fraction(th), 4),
        "psnr": round(mlod.psnr(H, T, union), 2),
        "ssim": round(mlod.ssim(hg[crop], tg[crop]), 4),
    }
    rows.append(r)
    print("%-8s iou=%.4f filled=%.4f hole=%.4f psnr=%.2f ssim=%.4f" % (
        r["view"], r["iou"], r["iou_filled"], r["hole"], r["psnr"], r["ssim"]))
print("MEAN     iou=%.4f filled=%.4f hole=%.4f psnr=%.2f ssim=%.4f" % (
    np.mean([x["iou"] for x in rows]), np.mean([x["iou_filled"] for x in rows]),
    np.mean([x["hole"] for x in rows]), np.mean([x["psnr"] for x in rows]),
    np.mean([x["ssim"] for x in rows])))
