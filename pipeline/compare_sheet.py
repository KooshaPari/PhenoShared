"""Build a labelled contact sheet and fidelity metrics from clay renders.

  pipeline/venv/Scripts/python.exe pipeline/compare_sheet.py --tag epic_body

Reads out/<tag>/renders_clay/{HIGH,LOD_*}_{34front,side,rear}.png and writes
out/<tag>/contact_sheet.png and out/<tag>/metrics.json.

PSNR is computed on RGB composited over 18% grey. IoU is computed on alpha>127.
SSIM is a global luminance-covariance approximation; it is a summary, not a
replacement for looking at the images.
"""

import os
import sys
import json
import argparse
import numpy as np
from PIL import Image, ImageDraw

VIEWS = ["34front", "side", "rear"]
ROWS = [("HIGH", "981,077"), ("LOD_10000", "9,999"), ("LOD_5000", "4,999"),
        ("LOD_2000", "1,999"), ("LOD_1000", "999"), ("LOD_500", "499")]
BG = 0.18


def load(path):
    a = np.asarray(Image.open(path).convert("RGBA")).astype(np.float64) / 255.0
    rgb = a[:, :, :3] * a[:, :, 3:4] + BG * (1.0 - a[:, :, 3:4])
    return rgb, a[:, :, 3] > 0.5


def psnr(a, b):
    mse = float(np.mean((a - b) ** 2))
    return 99.0 if mse == 0 else 10.0 * np.log10(1.0 / mse)


def ssim(a, b):
    a = a.mean(2)
    b = b.mean(2)
    mu_a, mu_b = a.mean(), b.mean()
    va, vb = a.var(), b.var()
    cov = ((a - mu_a) * (b - mu_b)).mean()
    c1, c2 = 0.01 ** 2, 0.03 ** 2
    return float(((2 * mu_a * mu_b + c1) * (2 * cov + c2)) /
                 ((mu_a ** 2 + mu_b ** 2 + c1) * (va + vb + c2)))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tag", default="epic_body")
    ap.add_argument("--root", default=None)
    args = ap.parse_args()
    root = args.root or os.path.abspath(
        os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    rdir = os.path.join(root, "out", args.tag, "renders_clay")
    out_png = os.path.join(root, "out", args.tag, "contact_sheet.png")
    out_json = os.path.join(root, "out", args.tag, "metrics.json")

    high = {v: load(os.path.join(rdir, "HIGH_%s.png" % v)) for v in VIEWS}

    metrics = {}
    for name, label in ROWS:
        if name == "HIGH":
            continue
        per = {}
        for v in VIEWS:
            p = os.path.join(rdir, "%s_%s.png" % (name, v))
            if not os.path.exists(p):
                continue
            rgb, mask = load(p)
            h_rgb, h_mask = high[v]
            inter = np.logical_and(mask, h_mask).sum()
            union = np.logical_or(mask, h_mask).sum()
            per[v] = {"psnr_db": round(psnr(h_rgb, rgb), 2),
                      "ssim": round(ssim(h_rgb, rgb), 4),
                      "silhouette_iou": round(float(inter) / float(max(union, 1)), 4)}
        metrics[name] = {"tris": label, "views": per}

    with open(out_json, "w") as f:
        json.dump(metrics, f, indent=1)

    tw, th, bar = 420, 236, 26
    sheet = Image.new("RGB", (tw * len(VIEWS), (th + bar) * len(ROWS) + 34),
                      (24, 24, 24))
    d = ImageDraw.Draw(sheet)
    d.text((8, 8), "981k -> game LODs | clay shading | identical camera/lights",
           fill=(235, 235, 235))
    for r, (name, label) in enumerate(ROWS):
        y = 34 + r * (th + bar)
        d.text((8, y + 5), "%s  (%s tris)" % (name.replace("LOD_", "LOD "), label),
               fill=(255, 255, 255))
        for c, v in enumerate(VIEWS):
            p = os.path.join(rdir, "%s_%s.png" % (name, v))
            if not os.path.exists(p):
                continue
            im = Image.open(p).convert("RGBA")
            bg = Image.new("RGBA", im.size, (46, 46, 46, 255))
            im = Image.alpha_composite(bg, im).convert("RGB")
            im.thumbnail((tw - 8, th - 8))
            sheet.paste(im, (c * tw + 4, y + bar))
    sheet.save(out_png)
    print("SHEET", out_png)
    print("METRICS", out_json)
    for k, v in metrics.items():
        avg = [x["psnr_db"] for x in v["views"].values()]
        iou = [x["silhouette_iou"] for x in v["views"].values()]
        print("%-10s PSNR %.2f dB  IoU %.3f" % (k, np.mean(avg), np.mean(iou)))


if __name__ == "__main__":
    main()
