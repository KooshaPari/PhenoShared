"""round2_probe_2026_11_25.py -- two supporting measurements for ROUND 2.

A) pairwise image deltas between the CTL render and each normal variant, using the
   same PSNR/SSIM definitions as metrics_lod_2026_11_24.py (imported, not reimplemented).
   Answers: how much did each variant actually change the image?
B) the dihedral-angle distribution of the shipped voxel LODs, measured in Blender by
   round2_probe_dihedral_2026_11_25.py -> out/t72b/round2/probe_dihedral.json.
   Answers: why AUTO30 behaves like the control (fraction of edges above 30 deg).
"""
import importlib.util
import json
import os

import numpy as np
from PIL import Image

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
REND = os.path.join(ROOT, "out", "t72b", "round2", "normals", "renders")
OUT = os.path.join(ROOT, "out", "t72b", "round2", "probe_normal_delta.json")

spec = importlib.util.spec_from_file_location(
    "mlod", os.path.join(ROOT, "pipeline", "metrics_lod_2026_11_24.py"))
mlod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mlod)


def load(p):
    return np.asarray(Image.open(p).convert("RGBA"), dtype=np.uint8)


res = {}
for T in (10000, 5000, 2000, 1000, 500):
    res[str(T)] = {}
    ctl = {v: load(os.path.join(REND, "T72B_VOX_%d_CTL_%s.png" % (T, v)))
           for v in ("34front", "side", "rear", "barrel")}
    for variant in ("AUTO30", "AUTO180", "XFER"):
        rows = []
        for v, A in ctl.items():
            B = load(os.path.join(REND, "T72B_VOX_%d_%s_%s.png" % (T, variant, v)))
            union = np.logical_or(mlod.hard_mask(A), mlod.hard_mask(B))
            rows.append({
                "view": v,
                "psnr_db": round(mlod.psnr(A, B, union), 2) if union.any() else None,
                "ssim_full": round(mlod.ssim(mlod.luma(A), mlod.luma(B)), 4),
                "mean_abs_luma_delta": round(float(
                    mlod.luma(B)[mlod.hard_mask(B)].mean()
                    - mlod.luma(A)[mlod.hard_mask(A)].mean()), 2),
            })
        res[str(T)][variant] = {
            "vs_ctl": rows,
            "mean_psnr_vs_ctl": round(float(np.mean([r["psnr_db"] for r in rows
                                                     if r["psnr_db"]])), 2),
        }
        print(T, variant, "PSNR vs CTL mean %.2f dB" % res[str(T)][variant]["mean_psnr_vs_ctl"],
              [r["psnr_db"] for r in rows])

with open(OUT, "w", encoding="utf-8") as f:
    json.dump(res, f, indent=1)
print("wrote", OUT)
