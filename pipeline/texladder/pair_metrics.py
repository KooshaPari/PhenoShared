"""Measure what the smaller normal maps cost, using the project's own metric definitions.

Paired comparison: for each level the two render sets differ only in the normal map
(2048 vs ladder). Reference is always the 2048 render.

Metrics are imported from pipeline/metrics_lod_2026_11_24.py rather than re-implemented,
so the numbers mean exactly what they mean in T72B_REPORT.md and metrics.json:
  * iou_hard          silhouette IoU at alpha >= 128 (unchanged by a texture swap, so this
                      is the control: any deviation would mean the render was not paired),
  * psnr_union_db     RGB PSNR over the union of the two hard silhouettes, range 255,
  * ssim_crop         SSIM on Rec.709 luma, 11x11 Gaussian sigma 1.5, over the union bbox.

Also measured: the HIGH render of this session against the archived HIGH, which is the
frozen-rig gate.

    python pipeline/texladder/pair_metrics.py
"""
import json
import os
import sys

import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import metrics_lod_2026_11_24 as M  # noqa: E402

OUT = os.path.join(ROOT, "out", "t72b", "texladder")
REND = os.path.join(OUT, "renders")
VIEWS = ["34front", "side", "rear", "barrel"]
LEVELS = ["COL_10000", "COL_5000", "VOX_10000", "VOX_5000", "VOX_2000", "VOX_1000", "VOX_500"]
DIM = {"COL_10000": 1024, "COL_5000": 1024, "VOX_10000": 1024, "VOX_5000": 1024,
       "VOX_2000": 512, "VOX_1000": 512, "VOX_500": 256}


def compare(ref_path, tst_path):
    H = M.load(ref_path)
    T = M.load(tst_path)
    h_hard, t_hard = M.hard_mask(H), M.hard_mask(T)
    union = h_hard | t_hard
    hg, tg = M.luma(H), M.luma(T)
    b = M.bbox(union)
    crop = (slice(b[1], b[3] + 1), slice(b[0], b[2] + 1)) if b else (slice(None), slice(None))
    diff = np.abs(H[:, :, :3].astype(np.float64) - T[:, :, :3])[union]
    per_px = diff.max(axis=1)
    return {
        "iou_hard": round(M.iou_hard(h_hard, t_hard), 6),
        "iou_soft": round(M.iou_soft(H[:, :, 3], T[:, :, 3]), 6),
        "psnr_union_db": round(M.psnr(H, T, union), 4),
        "ssim_crop": round(M.ssim(hg[crop], tg[crop]), 6),
        "mean_luma_ref": round(M.mean_luma(H), 4),
        "mean_luma_tst": round(M.mean_luma(T), 4),
        "luma_delta": round(M.mean_luma(T) - M.mean_luma(H), 4),
        "rgb_mad_on_union": round(float(diff.mean()), 3),
        "px_diff_p50": round(float(np.percentile(per_px, 50)), 2),
        "px_diff_p99": round(float(np.percentile(per_px, 99)), 2),
        "px_diff_gt8_frac": round(float((per_px > 8).mean()), 4),
        "px_identical_frac": round(float((per_px == 0).mean()), 4),
    }


def main():
    rep = {"tool": "pipeline/texladder/pair_metrics.py",
           "definitions": "imported from pipeline/metrics_lod_2026_11_24.py",
           "reference": "2048 normal map", "levels": {}}

    # frozen-rig gate: this session's HIGH against the archived HIGH
    hp = os.path.join(REND, "HIGH_34front.png")
    ap = os.path.join(ROOT, "out", "t72b", "renders", "HIGH_34front.png")
    rep["high_gate"] = compare(ap, hp)
    rep["high_gate"]["archived"] = os.path.relpath(ap, ROOT)
    rep["high_gate"]["new"] = os.path.relpath(hp, ROOT)
    print("HIGH vs archived HIGH: IoU=%.6f PSNR=%.2f dB SSIM=%.6f dLuma=%+.4f" % (
        rep["high_gate"]["iou_hard"], rep["high_gate"]["psnr_union_db"],
        rep["high_gate"]["ssim_crop"], rep["high_gate"]["luma_delta"]))

    for lv in LEVELS:
        dim = DIM[lv]
        rec = {"target_dim": dim, "views": {}}
        for v in VIEWS:
            ref = os.path.join(REND, "%s_tex2048_%s.png" % (lv, v))
            tst = os.path.join(REND, "%s_tex%d_%s.png" % (lv, dim, v))
            rec["views"][v] = compare(ref, tst)
        vals = list(rec["views"].values())
        rec["mean"] = {
            "iou_hard": round(float(np.mean([x["iou_hard"] for x in vals])), 6),
            "psnr_union_db": round(float(np.mean([x["psnr_union_db"] for x in vals])), 4),
            "ssim_crop": round(float(np.mean([x["ssim_crop"] for x in vals])), 6),
            "ssim_delta": round(float(np.mean([x["ssim_crop"] for x in vals])) - 1.0, 6),
            "psnr_delta": round(float(np.mean([x["psnr_union_db"] for x in vals])), 4),
            "luma_delta": round(float(np.mean([x["luma_delta"] for x in vals])), 4),
            "rgb_mad_on_union": round(float(np.mean([x["rgb_mad_on_union"] for x in vals])), 3),
            "px_diff_p50": round(float(np.mean([x["px_diff_p50"] for x in vals])), 2),
            "px_diff_p99": round(float(np.mean([x["px_diff_p99"] for x in vals])), 2),
            "px_diff_gt8_frac": round(float(np.mean([x["px_diff_gt8_frac"] for x in vals])), 4),
            "px_identical_frac": round(float(np.mean([x["px_identical_frac"] for x in vals])), 4),
            "n_views": len(vals),
        }
        rep["levels"][lv] = rec
        m = rec["mean"]
        print("%-12s %4d  IoU=%.6f  PSNR=%.2f dB  SSIM=%.5f (d %.5f)  dLuma=%+.4f  "
              "MAD=%.2f/255  p99=%5.1f  >8/255 on %.2f%% of lit pixels" % (
                  lv, dim, m["iou_hard"], m["psnr_union_db"], m["ssim_crop"],
                  m["ssim_delta"], m["luma_delta"], m["rgb_mad_on_union"],
                  m["px_diff_p99"], 100.0 * m["px_diff_gt8_frac"]))

    p = os.path.join(OUT, "pair_metrics.json")
    open(p, "w").write(json.dumps(rep, indent=1))
    print("\nwrote", os.path.relpath(p, ROOT))
    return 0


if __name__ == "__main__":
    sys.exit(main())
