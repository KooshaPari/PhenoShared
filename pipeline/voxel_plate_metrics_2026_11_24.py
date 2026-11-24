"""voxel_plate_metrics_2026_11_24.py -- measure the voxel x QEM matrix renders.

Reuses the repo's existing metric definitions verbatim (imported from
pipeline/metrics_lod_2026_11_24.py, the script that produced metrics.json):

  hole_fraction(mask)  = area enclosed by the silhouette but not filled by it,
                         as a fraction of the filled silhouette
  iou_hard(a, b)       = IoU of alpha >= 128 masks
  psnr(ref, tst, mask) = RGB 8-bit over the union of the two hard silhouettes
  ssim(ref_g, tst_g)   = 11x11 Gaussian, sigma 1.5, K1=0.01, K2=0.03, L=255

Additions in this script, each stated:
  hole_decile_profile  = hole area per horizontal decile of the silhouette
                         bbox, as a fraction of that decile's filled area, plus
                         each decile's share of all hole area. This attributes
                         the holes spatially without an arbitrary cut.
  plate_band_hole_fraction
                       = 1 - covered/filled inside the bottom 25% of the
                         silhouette bbox, computed on the *filled* full
                         silhouette so the band does not need its own closed
                         outline. The base plate is the only structure that
                         spans the footprints down there.
  two-way ANOVA        = unreplicated voxel x QEM decomposition with the
                         interaction used as the residual (standard for a grid
                         with one observation per cell).

Read-only over the renders. Writes out/t72b/matrix/matrix_metrics.json.
"""
import importlib.util
import json
import os
import sys

import numpy as np
from scipy.ndimage import binary_fill_holes

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
_spec = importlib.util.spec_from_file_location(
    "mlod", os.path.join(ROOT, "pipeline", "metrics_lod_2026_11_24.py"))
mlod = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(mlod)

MATRIX = os.path.join(ROOT, "out", "t72b", "matrix")
VIEWS = ["34front", "side", "rear", "barrel"]


def plate_band_hole_fraction(mask, band_frac=0.25):
    filled = binary_fill_holes(mask)
    ys, xs = np.nonzero(mask)
    if len(ys) == 0:
        return 0.0, 0.0
    y0, y1 = int(ys.min()), int(ys.max())
    h = y1 - y0 + 1
    cut = y1 - int(round(band_frac * h)) + 1
    zone_m = mask[cut:y1 + 1]
    zone_f = filled[cut:y1 + 1]
    f = int(zone_f.sum())
    if f == 0:
        return 0.0, 0.0
    # share of all holes that live in this band, and that band's own fill ratio
    all_holes = int(filled.sum()) - int(mask.sum())
    band_holes = f - int(zone_m.sum())
    share = (band_holes / all_holes) if all_holes else 0.0
    return float(band_holes) / float(f), float(share)


def decile_profile(mask, n=10):
    filled = binary_fill_holes(mask)
    ys, xs = np.nonzero(mask)
    if len(ys) == 0:
        return []
    y0, y1 = int(ys.min()), int(ys.max())
    edges = np.linspace(y0, y1 + 1, n + 1).astype(int)
    out = []
    for i in range(n):
        a, b = edges[i], edges[i + 1]
        f = int(filled[a:b].sum())
        m = int(mask[a:b].sum())
        out.append({"band": i,
                    "row_frac_from_top": round(i / n, 2),
                    "hole_fraction": round(float(f - m) / f, 4) if f else 0.0,
                    "filled_px": f})
    return out


def metrics_for_pair(high_img, lod_img):
    h_hard = mlod.hard_mask(high_img)
    t_hard = mlod.hard_mask(lod_img)
    union = np.logical_or(h_hard, t_hard)
    # NOTE: mlod.luma() returns 0..255 and mlod.psnr/ssim are written for that
    # range (L = 255), so the raw luma arrays are passed through unchanged.
    hg = mlod.luma(high_img)
    tg = mlod.luma(lod_img)
    hb, tb = mlod.bbox(h_hard), mlod.bbox(t_hard)
    x0 = min(hb[0], tb[0]); y0 = min(hb[1], tb[1])
    x1 = max(hb[2], tb[2]); y1 = max(hb[3], tb[3])
    crop = (slice(y0, y1 + 1), slice(x0, x1 + 1))
    plate_hf, plate_share = plate_band_hole_fraction(t_hard)
    return {
        "iou_hard": round(mlod.iou_hard(h_hard, t_hard), 6),
        "iou_soft": round(mlod.iou_soft(high_img[:, :, 3], lod_img[:, :, 3]), 6),
        "iou_holes_filled": round(
            mlod.iou_hard(binary_fill_holes(h_hard), binary_fill_holes(t_hard)), 6),
        "hole_fraction_high": round(mlod.hole_fraction(h_hard), 6),
        "hole_fraction_lod": round(mlod.hole_fraction(t_hard), 6),
        "plate_band_hole_fraction": round(plate_hf, 6),
        "plate_band_share_of_all_holes": round(plate_share, 6),
        "psnr_union_db": round(float(mlod.psnr(high_img, lod_img, union)), 4),
        "ssim_crop": round(float(mlod.ssim(hg[crop], tg[crop])), 6),
        "mean_luma_high": round(mlod.mean_luma(high_img), 4),
        "mean_luma_lod": round(mlod.mean_luma(lod_img), 4),
        "hole_deciles": decile_profile(t_hard),
    }


def main():
    with open(os.path.join(MATRIX, "matrix.json"), encoding="utf-8") as fh:
        mx = json.load(fh)
    out = {"source": "out/t72b/matrix/matrix.json",
           "metric_module": "pipeline/metrics_lod_2026_11_24.py",
           "views": VIEWS,
           "high_renders": mx["high_renders"],
           "cells": {}}

    high = {v: mlod.load(os.path.join(ROOT, mx["high_renders"][i]))
            for i, v in enumerate(VIEWS)}

    # positive control: HIGH against itself
    self_check = metrics_for_pair(high["34front"], high["34front"])
    out["high_self_check"] = {k: self_check[k] for k in
                              ("iou_hard", "psnr_union_db", "ssim_crop",
                               "hole_fraction_lod")}

    for name, cell in sorted(mx["cells"].items()):
        per_view = {}
        for v in VIEWS:
            p = os.path.join(ROOT, cell["renders"][VIEWS.index(v)])
            if not os.path.exists(p):
                per_view[v] = {"error": "missing render %s" % p}
                continue
            per_view[v] = metrics_for_pair(high[v], mlod.load(p))
        ok = [x for x in per_view.values() if "error" not in x]
        mean = {}
        for key in ("iou_hard", "iou_soft", "iou_holes_filled",
                    "hole_fraction_lod", "plate_band_hole_fraction",
                    "plate_band_share_of_all_holes", "psnr_union_db", "ssim_crop",
                    "mean_luma_lod"):
            vals = [x[key] for x in ok]
            mean[key] = round(float(np.mean(vals)), 6) if vals else None
        out["cells"][name] = {
            "voxel": cell["voxel"], "qem_ratio": cell["ratio"],
            "solidify": cell["solidify"], "tris": cell["tris"],
            "remesh_tris": cell["remesh_tris"], "body_tris": cell["body_tris"],
            "plate_zone_tris": cell["plate_zone_tris"],
            "barrel_tris_final": cell["barrel_tris_final"],
            "views": per_view, "mean": mean,
        }

    # ---- two-way ANOVA on hole fraction, 4 voxels x 3 ratios ---------------
    grid = {}
    for name, rec in out["cells"].items():
        if not name.startswith("V"):
            continue
        grid[(rec["voxel"], rec["qem_ratio"])] = rec["mean"]["hole_fraction_lod"]
    vox = sorted({k[0] for k in grid})
    rat = sorted({k[1] for k in grid})
    a, b = len(vox), len(rat)
    Y = np.array([[grid[(v, r)] for r in rat] for v in vox], dtype=np.float64)
    gm = Y.mean()
    ss_v = b * float(((Y.mean(axis=1) - gm) ** 2).sum())
    ss_r = a * float(((Y.mean(axis=0) - gm) ** 2).sum())
    ss_t = float(((Y - gm) ** 2).sum())
    ss_i = max(0.0, ss_t - ss_v - ss_r)
    out["anova"] = {
        "metric": "mean hole_fraction_lod over 4 views",
        "design": "%d voxel sizes x %d QEM ratios, one cell each" % (a, b),
        "voxel_levels": vox, "ratio_levels": rat,
        "grid": {"%.2f|%.2f" % k: round(v, 6) for k, v in sorted(grid.items())},
        "ss_voxel": round(ss_v, 8), "ss_qem": round(ss_r, 8),
        "ss_interaction_residual": round(ss_i, 8), "ss_total": round(ss_t, 8),
        "eta2_voxel": round(ss_v / ss_t, 4) if ss_t else None,
        "eta2_qem": round(ss_r / ss_t, 4) if ss_t else None,
        "eta2_interaction": round(ss_i / ss_t, 4) if ss_t else None,
        "marginal_voxel": {("%.2f" % v): round(float(Y[i].mean()), 6)
                           for i, v in enumerate(vox)},
        "marginal_qem": {("%.2f" % r): round(float(Y[:, j].mean()), 6)
                         for j, r in enumerate(rat)},
        "note": "unreplicated two-way ANOVA; the interaction term is the residual, "
                "so no F-test is claimed, only variance shares.",
    }

    with open(os.path.join(MATRIX, "matrix_metrics.json"), "w",
              encoding="utf-8") as fh:
        json.dump(out, fh, indent=1)

    # ---- console table -----------------------------------------------------
    print("HIGH self-check: iou=%s psnr=%s ssim=%s hole=%s" % (
        out["high_self_check"]["iou_hard"], out["high_self_check"]["psnr_union_db"],
        out["high_self_check"]["ssim_crop"], out["high_self_check"]["hole_fraction_lod"]))
    hdr = ("%-16s %6s %6s %7s %7s %7s %7s %7s %7s" %
           ("cell", "tris", "plateZ", "hole", "plateHF", "iouHF", "iou", "psnr", "ssim"))
    print(hdr)
    print("-" * len(hdr))
    for name in sorted(out["cells"], key=lambda n: (
            out["cells"][n]["voxel"], out["cells"][n]["qem_ratio"])):
        m = out["cells"][name]["mean"]
        print("%-16s %6d %6d %7.4f %7.4f %7.4f %7.4f %7.2f %7.4f" % (
            name, out["cells"][name]["tris"], out["cells"][name]["plate_zone_tris"],
            m["hole_fraction_lod"], m["plate_band_hole_fraction"],
            m["iou_holes_filled"], m["iou_hard"], m["psnr_union_db"], m["ssim_crop"]))
    print()
    an = out["anova"]
    print("ANOVA over %s: eta2 voxel=%.4f qem=%.4f interaction=%.4f"
          % (an["design"], an["eta2_voxel"], an["eta2_qem"], an["eta2_interaction"]))
    print("marginal voxel:", an["marginal_voxel"])
    print("marginal qem  :", an["marginal_qem"])
    print("wrote", os.path.join(MATRIX, "matrix_metrics.json"))


if __name__ == "__main__":
    main()
