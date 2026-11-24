"""metrics_lod_2026_11_24.py -- quantitative LOD similarity metrics for the T72B ladder.

Compares every LOD clay render against the HIGH clay render of the SAME view,
produced by the same frozen rig (camera derived from the HIGH bbox, lights frozen
after calibration; HIGH mean luma 0.2407).

Metrics per (level, view):
  * silhouette IoU    -- hard mask alpha >= 128 (of 255); also soft alpha IoU
  * PSNR              -- RGB, computed over the union of the two silhouettes
                         (transparent pixels carry no colour, so including them
                         would reward agreement on empty space), plus a
                         full-frame value for reference
  * SSIM              -- implemented here (scikit-image is not installed):
                         standard 11x11 Gaussian window, sigma 1.5,
                         K1=0.01, K2=0.03, L=255, on Rec.709 luma.
                         Primary value is computed over the union-silhouette
                         bounding-box crop; a full-frame value is also recorded.

Also records framing/lighting sanity checks so "matched camera" is measured, not
assumed:
  * silhouette bbox of each render in pixels
  * centroid of the hard silhouette
  * mean RGB over the intersection of the two hard silhouettes (a lighting check:
    identical clay shader + identical lights should give near-identical means)

No third-party ML/metric packages are installed; numpy (2.4.6), scipy (1.16.2 for
the Gaussian filter) and PIL (12.0.0) were already present in
C:\\Users\\koosh\\AppData\\Local\\Programs\\Python\\Python311.

Run:
  C:\\Users\\koosh\\AppData\\Local\\Programs\\Python\\Python311\\python.exe \
      pipeline\\metrics_lod_2026_11_24.py
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import binary_fill_holes, gaussian_filter

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
REND = os.path.join(ROOT, "out", "t72b", "renders")
OUTJSON = os.path.join(ROOT, "metrics.json")

VIEWS = ["34front", "side", "rear", "barrel"]

# level key -> (render prefix, shipped triangle count from blender_count_all.py,
#               building path)
LEVELS = [
    ("VOX_10000", "T72B_VOX_10000", 9997, "voxel remesh 0.12 + QEM"),
    ("VOX_5000", "T72B_VOX_5000", 4999, "voxel remesh 0.14 + QEM"),
    ("VOX_2000", "T72B_VOX_2000", 1998, "voxel remesh 0.16 + QEM"),
    ("VOX_1000", "T72B_VOX_1000", 998, "voxel remesh 0.16 + QEM"),
    ("VOX_500", "T72B_VOX_500", 498, "voxel remesh 0.16 + QEM"),
    ("COL_10000", "T72B_10000", 9935, "plain QEM collapse"),
    ("COL_5000", "T72B_COL_5000", 4937, "plain QEM collapse"),
]
HIGH_TRIS = 1300098
ALPHA_HARD = 128          # of 255 -- the stated silhouette threshold
GAUSS_WIN = 11
GAUSS_SIGMA = 1.5
K1, K2 = 0.01, 0.03
L = 255.0


def load(path):
    im = Image.open(path).convert("RGBA")
    return np.asarray(im, dtype=np.uint8)


def luma(img):
    # Rec.709 weights on sRGB-encoded bytes; standard practice for SSIM on PNG.
    r = img[:, :, 0].astype(np.float64)
    g = img[:, :, 1].astype(np.float64)
    b = img[:, :, 2].astype(np.float64)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def hard_mask(img):
    return img[:, :, 3] >= ALPHA_HARD


def bbox(mask):
    ys, xs = np.nonzero(mask)
    if len(xs) == 0:
        return None
    return [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]


def iou_hard(a, b):
    inter = np.logical_and(a, b).sum()
    union = np.logical_or(a, b).sum()
    return float(inter) / float(union) if union else 0.0


def iou_soft(a_alpha, b_alpha):
    a = a_alpha.astype(np.float64) / 255.0
    b = b_alpha.astype(np.float64) / 255.0
    num = np.minimum(a, b).sum()
    den = np.maximum(a, b).sum()
    return float(num) / float(den) if den else 0.0


def hole_fraction(mask):
    """Area enclosed by the silhouette but not filled by it, as a fraction of the
    filled silhouette. Separates 'holes in a surface that should be solid' from
    'outline moved'."""
    filled = binary_fill_holes(mask)
    f = int(filled.sum())
    if f == 0:
        return 0.0
    return float(f - int(mask.sum())) / float(f)


def mean_luma(img):
    """Same definition dlod.mean_luma uses: mean of the sRGB RGB channels over
    pixels with alpha > 0.5. Recorded so the lighting/exposure match between the
    two sessions can be checked numerically."""
    a = img[:, :, 3] > 127
    if not a.any():
        return 0.0
    return float(img[:, :, :3][a].mean() / 255.0)


# ---------------------------------------------------------------------------
# Project-definition metrics: a faithful re-implementation of
# pipeline/metrics_fixed.py (the script that produced
# out/epic_body/metrics_renders_clay.json), so T72B numbers can be compared
# with the numbers this project already published for epic_body.
#   alpha_iou : alpha > 0.02 masks
#   psnr_db   : grayscale, over the union mask, peak 1.0
#   ssim      : 8x8 block windows, C1=1e-4, C2=9e-4, on the union bbox crop
# ---------------------------------------------------------------------------
def project_iou(a_alpha, b_alpha):
    a = a_alpha > 0.02 * 255.0
    b = b_alpha > 0.02 * 255.0
    u = np.logical_or(a, b).sum()
    i = np.logical_and(a, b).sum()
    return float(i) / float(max(u, 1))


def project_psnr(h_gray, t_gray, mask):
    if not mask.any():
        return None
    d = h_gray[mask] / 255.0 - t_gray[mask] / 255.0
    mse = float((d ** 2).mean())
    if mse <= 1e-12:
        return 99.0
    return float(10.0 * np.log10(1.0 / mse))


def windowed_ssim(x, y, win=8):
    """x, y must be grayscale in 0..1 (metrics_fixed.py works on Blender's
    0..1 float pixels, and its C1/C2 constants assume that range)."""
    c1, c2 = 0.01 ** 2, 0.03 ** 2
    H, W = x.shape
    H2, W2 = (H // win) * win, (W // win) * win
    if H2 == 0 or W2 == 0:
        return 0.0
    xb = x[:H2, :W2].reshape(H2 // win, win, W2 // win, win).transpose(0, 2, 1, 3).reshape(-1, win, win)
    yb = y[:H2, :W2].reshape(H2 // win, win, W2 // win, win).transpose(0, 2, 1, 3).reshape(-1, win, win)
    mx = xb.mean(axis=(1, 2))
    my = yb.mean(axis=(1, 2))
    vx = xb.var(axis=(1, 2))
    vy = yb.var(axis=(1, 2))
    cxy = ((xb - mx[:, None, None]) * (yb - my[:, None, None])).mean(axis=(1, 2))
    s = ((2 * mx * my + c1) * (2 * cxy + c2)) / ((mx ** 2 + my ** 2 + c1) * (vx + vy + c2))
    return float(s.mean())


def psnr(ref, tst, mask):
    """PSNR over RGB, restricted to `mask` (bool). Data range 255."""
    if not mask.any():
        return None
    d = (ref[:, :, :3].astype(np.float64) - tst[:, :, :3].astype(np.float64))
    mse = float((d[mask] ** 2).mean())
    if mse <= 0.0:
        return float("inf")
    return float(10.0 * np.log10((L * L) / mse))


def ssim(ref_g, tst_g):
    """Standard SSIM: 11x11 Gaussian window, sigma 1.5, K1/K2, L=255."""
    c1 = (K1 * L) ** 2
    c2 = (K2 * L) ** 2

    def f(x):
        return gaussian_filter(x, sigma=GAUSS_SIGMA, truncate=(GAUSS_WIN / 2.0) / GAUSS_SIGMA)

    mu_r, mu_t = f(ref_g), f(tst_g)
    sr = f(ref_g * ref_g) - mu_r * mu_r
    st = f(tst_g * tst_g) - mu_t * mu_t
    srt = f(ref_g * tst_g) - mu_r * mu_t
    num = (2 * mu_r * mu_t + c1) * (2 * srt + c2)
    den = (mu_r ** 2 + mu_t ** 2 + c1) * (sr + st + c2)
    smap = num / den
    return float(smap.mean())


def main():
    high = {v: load(os.path.join(REND, "HIGH_%s.png" % v)) for v in VIEWS}

    result = {
        "generated": "2026-11-24",
        "tool": "pipeline/metrics_lod_2026_11_24.py",
        "work_root": ROOT,
        "method": {
            "silhouette_threshold": "alpha >= %d of 255 (PNG RGBA from Cycles film_transparent=True)" % ALPHA_HARD,
            "silhouette_soft": "fractional alpha IoU: sum(min(a,b))/sum(max(a,b))",
            "psnr": "RGB, 8-bit, computed on the union of the two hard silhouettes; "
                    "data range 255; full-frame value also recorded",
            "psnr_full": "RGB over all 1280x720 pixels (transparent pixels count as their stored RGB, usually 0)",
            "ssim": "implemented in this script (scikit-image absent): 11x11 Gaussian, "
                    "sigma=1.5, K1=0.01, K2=0.03, L=255, on Rec.709 luma; "
                    "primary value on the union-silhouette bbox crop, full-frame value also recorded",
            "shading": "all compared renders are clay (untextured) from the same rig; "
                       "this measures geometry only, not baked normal-map appearance",
        },
        "high": {
            "tris": HIGH_TRIS,
            "source": "assets/sketchfab/t72b_tank_only.glb",
            "render_prefix": "HIGH",
        },
        "views": VIEWS,
        "levels": {},
    }

    for key, prefix, tris, path in LEVELS:
        rec = {"tris_shipped": tris, "path": path, "views": {}}
        for v in VIEWS:
            hp = os.path.join(REND, "HIGH_%s.png" % v)
            lp = os.path.join(REND, "%s_%s.png" % (prefix, v))
            if not os.path.exists(lp):
                rec["views"][v] = {"error": "missing render: %s" % lp}
                continue
            H = high[v]
            T = load(lp)
            h_hard, t_hard = hard_mask(H), hard_mask(T)
            union = np.logical_or(h_hard, t_hard)
            inter = np.logical_and(h_hard, t_hard)

            hb, tb = bbox(h_hard), bbox(t_hard)
            hc = (float(np.nonzero(h_hard)[1].mean()), float(np.nonzero(h_hard)[0].mean()))
            tc = (float(np.nonzero(t_hard)[1].mean()), float(np.nonzero(t_hard)[0].mean()))

            x0 = min(hb[0], tb[0]); y0 = min(hb[1], tb[1])
            x1 = max(hb[2], tb[2]); y1 = max(hb[3], tb[3])
            crop = (slice(y0, y1 + 1), slice(x0, x1 + 1))

            hg, tg = luma(H), luma(T)

            # project-definition variants
            p_union = np.logical_or(H[:, :, 3] > 5, T[:, :, 3] > 5)
            ys, xs = np.nonzero(p_union)
            py0, py1 = max(int(ys.min()) - 8, 0), min(int(ys.max()) + 9, hg.shape[0])
            px0, px1 = max(int(xs.min()) - 8, 0), min(int(xs.max()) + 9, hg.shape[1])

            mean_rgb_h = H[:, :, :3][inter].mean(axis=0).tolist() if inter.any() else None
            mean_rgb_t = T[:, :, :3][inter].mean(axis=0).tolist() if inter.any() else None

            rec["views"][v] = {
                "render": os.path.relpath(lp, ROOT),
                "iou_hard": round(iou_hard(h_hard, t_hard), 6),
                "iou_soft": round(iou_soft(H[:, :, 3], T[:, :, 3]), 6),
                "iou_hard_holes_filled": round(
                    iou_hard(binary_fill_holes(h_hard), binary_fill_holes(t_hard)), 6),
                "hole_fraction_high": round(hole_fraction(h_hard), 6),
                "hole_fraction_lod": round(hole_fraction(t_hard), 6),
                "psnr_union_db": (round(psnr(H, T, union), 4)
                                  if psnr(H, T, union) is not None else None),
                "psnr_full_db": round(psnr(H, T, np.ones(union.shape, dtype=bool)), 4),
                "ssim_crop": round(ssim(hg[crop], tg[crop]), 6),
                "ssim_full": round(ssim(hg, tg), 6),
                "pixels": {
                    "high_sil": int(h_hard.sum()),
                    "lod_sil": int(t_hard.sum()),
                    "intersection": int(inter.sum()),
                    "union": int(union.sum()),
                },
                "framing": {
                    "high_bbox_xyxy": hb,
                    "lod_bbox_xyxy": tb,
                    "bbox_max_abs_delta_px": max(abs(a - b) for a, b in zip(hb, tb)),
                    "high_centroid": [round(hc[0], 2), round(hc[1], 2)],
                    "lod_centroid": [round(tc[0], 2), round(tc[1], 2)],
                    "centroid_delta_px": round(float(np.hypot(hc[0] - tc[0], hc[1] - tc[1])), 3),
                },
                "lighting_check": {
                    "mean_luma_high": round(mean_luma(H), 4),
                    "mean_luma_lod": round(mean_luma(T), 4),
                    "mean_luma_delta": round(mean_luma(T) - mean_luma(H), 4),
                    "mean_rgb_high_on_intersection": [round(x, 2) for x in mean_rgb_h] if mean_rgb_h else None,
                    "mean_rgb_lod_on_intersection": [round(x, 2) for x in mean_rgb_t] if mean_rgb_t else None,
                    "mean_rgb_delta": ([round(a - b, 2) for a, b in zip(mean_rgb_h, mean_rgb_t)]
                                       if mean_rgb_h else None),
                },
                "project_definition": {
                    "alpha_iou": round(project_iou(H[:, :, 3], T[:, :, 3]), 4),
                    "psnr_db": round(project_psnr(hg, tg, p_union), 2),
                    "ssim": round(windowed_ssim(hg[py0:py1, px0:px1] / 255.0,
                                                tg[py0:py1, px0:px1] / 255.0), 4),
                },
            }
        # per-level summary over the four views
        vals = [w for w in rec["views"].values() if "iou_hard" in w]
        if vals:
            rec["mean"] = {
                "iou_hard": round(float(np.mean([w["iou_hard"] for w in vals])), 6),
                "iou_soft": round(float(np.mean([w["iou_soft"] for w in vals])), 6),
                "iou_hard_holes_filled": round(
                    float(np.mean([w["iou_hard_holes_filled"] for w in vals])), 6),
                "psnr_union_db": round(float(np.mean([w["psnr_union_db"] for w in vals])), 4),
                "ssim_crop": round(float(np.mean([w["ssim_crop"] for w in vals])), 6),
                "ssim_full": round(float(np.mean([w["ssim_full"] for w in vals])), 6),
                "worst_view_iou": min(vals, key=lambda w: w["iou_hard"])["iou_hard"],
                "worst_view_ssim": min(vals, key=lambda w: w["ssim_crop"])["ssim_crop"],
                "project_alpha_iou": round(float(np.mean(
                    [w["project_definition"]["alpha_iou"] for w in vals])), 4),
                "project_psnr_db": round(float(np.mean(
                    [w["project_definition"]["psnr_db"] for w in vals])), 2),
                "project_ssim": round(float(np.mean(
                    [w["project_definition"]["ssim"] for w in vals])), 4),
                "n_views": len(vals),
            }
        result["levels"][key] = rec

    # HIGH self-check: each render against itself must be perfect.
    result["self_check_high"] = {}
    for v in VIEWS:
        m = hard_mask(high[v])
        result["self_check_high"][v] = {
            "iou_hard": iou_hard(m, m),
            "iou_hard_holes_filled": iou_hard(binary_fill_holes(m), binary_fill_holes(m)),
            "psnr_union_db": psnr(high[v], high[v], m),
            "ssim_crop": round(ssim(luma(high[v]), luma(high[v])), 6),
            "project_definition_self": {
                "alpha_iou": round(project_iou(high[v][:, :, 3], high[v][:, :, 3]), 4),
                "ssim": round(windowed_ssim(luma(high[v]) / 255.0, luma(high[v]) / 255.0), 4),
            },
        }

    with open(OUTJSON, "w") as f:
        json.dump(result, f, indent=1)
    print("wrote", OUTJSON)
    for key in result["levels"]:
        r = result["levels"][key]
        if "mean" not in r:
            continue
        print("%-10s tris=%5d IoU=%.4f soft=%.4f filled=%.4f PSNR=%.2f dB SSIM=%.4f "
              "(full %.4f) worstIoU=%.4f"
              % (key, r["tris_shipped"], r["mean"]["iou_hard"], r["mean"]["iou_soft"],
                 r["mean"]["iou_hard_holes_filled"], r["mean"]["psnr_union_db"],
                 r["mean"]["ssim_crop"], r["mean"]["ssim_full"],
                 r["mean"]["worst_view_iou"]))
        print("%-10s project-definition: alpha_iou=%.4f psnr=%.2f dB ssim=%.4f"
              % ("", r["mean"]["project_alpha_iou"], r["mean"]["project_psnr_db"],
                 r["mean"]["project_ssim"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
