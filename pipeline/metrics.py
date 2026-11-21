"""
metrics.py -- image-space fidelity metrics + contact sheet for the dlod pipeline.

Runs OUTSIDE Blender (pipeline/venv python).  Reads <outdir>/dlod_stage.json and
the renders it names, then writes <outdir>/metrics.json and contact_sheet.png.

All images are RGBA PNGs from Cycles with film_transparent=True, so:
  * RGB is composited over a neutral grey for PSNR/SSIM against HIGH
  * alpha > 127 is the silhouette used for IoU
Nothing is reported that was not read from a file on disk.
"""

import os
import sys
import json
import argparse
import datetime

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, ".."))
BG = 128  # neutral grey composite background (8-bit)


# ---------------------------------------------------------------- image utils

def load_rgba(path):
    im = Image.open(path).convert("RGBA")
    return np.asarray(im).astype(np.float64) / 255.0


def composite(rgba, bg=BG / 255.0):
    a = rgba[:, :, 3:4]
    return rgba[:, :, :3] * a + bg * (1.0 - a)


def psnr(a, b, peak=1.0):
    mse = float(np.mean((a - b) ** 2))
    if mse <= 0:
        return float("inf")
    return 10.0 * np.log10((peak ** 2) / mse)


def _gauss_kernel(sigma, radius):
    x = np.arange(-radius, radius + 1, dtype=np.float64)
    k = np.exp(-(x ** 2) / (2.0 * sigma ** 2))
    return k / k.sum()


def gauss_blur(img, sigma=1.5, radius=5):
    k = _gauss_kernel(sigma, radius)
    pad = radius
    a = np.pad(img, pad, mode="reflect")
    h, w = img.shape
    tmp = np.zeros((h, w + 2 * pad), dtype=np.float64)
    for i, kv in enumerate(k):
        tmp += kv * a[:, i:i + w + 2 * pad]
    out = np.zeros((h, w), dtype=np.float64)
    for i, kv in enumerate(k):
        out += kv * tmp[i:i + h, pad:pad + w]
    return out


def ssim(gray_a, gray_b, sigma=1.5, radius=5, L=1.0):
    c1 = (0.01 * L) ** 2
    c2 = (0.03 * L) ** 2
    mu_a = gauss_blur(gray_a, sigma, radius)
    mu_b = gauss_blur(gray_b, sigma, radius)
    saa = gauss_blur(gray_a * gray_a, sigma, radius) - mu_a * mu_a
    sbb = gauss_blur(gray_b * gray_b, sigma, radius) - mu_b * mu_b
    sab = gauss_blur(gray_a * gray_b, sigma, radius) - mu_a * mu_b
    num = (2 * mu_a * mu_b + c1) * (2 * sab + c2)
    den = (mu_a ** 2 + mu_b ** 2 + c1) * (saa + sbb + c2)
    return float(np.mean(num / np.maximum(den, 1e-12)))


def luma(rgb):
    return 0.2126 * rgb[:, :, 0] + 0.7152 * rgb[:, :, 1] + 0.0722 * rgb[:, :, 2]


def silhouette_iou(a_alpha, b_alpha, thr=0.5):
    a = a_alpha > thr
    b = b_alpha > thr
    inter = np.logical_and(a, b).sum()
    union = np.logical_or(a, b).sum()
    if union == 0:
        return 0.0, 0.0, 0.0
    return float(inter) / float(union), float(a.sum()) / float(a.size), \
        float(b.sum()) / float(b.size)


# ---------------------------------------------------------------- contact sheet

def font(size):
    for p in (r"C:\Windows\Fonts\arialbd.ttf", r"C:\Windows\Fonts\arial.ttf",
              r"C:\Windows\Fonts\segoeui.ttf"):
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


def make_contact_sheet(rows, cols, cell, out_path, title):
    pad = 8
    label_h = 26
    head_h = 34
    W = pad + len(cols) * (cell[0] + pad)
    H = head_h + pad + len(rows) * (cell[1] + label_h + pad)
    sheet = Image.new("RGB", (W, H), (24, 26, 30))
    d = ImageDraw.Draw(sheet)
    f_head = font(20)
    f_lab = font(15)
    d.text((pad, 8), title, fill=(235, 238, 242), font=f_head)
    for r, (row_label, paths) in enumerate(rows):
        y = head_h + pad + r * (cell[1] + label_h + pad)
        d.text((pad, y + 4), row_label, fill=(255, 214, 120), font=f_lab)
        for c, p in enumerate(paths):
            if p is None or not os.path.exists(p):
                continue
            x = pad + c * (cell[0] + pad)
            im = Image.open(p).convert("RGBA")
            bgim = Image.new("RGBA", im.size, (BG, BG, BG, 255))
            bgim.alpha_composite(im)
            im = bgim.convert("RGB").resize(cell, Image.LANCZOS)
            sheet.paste(im, (x, y + label_h))
            d.text((x + 4, y + label_h + cell[1] - 18), cols[c],
                   fill=(200, 205, 212), font=f_lab)
    sheet.save(out_path)
    return out_path


# ---------------------------------------------------------------- main

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tag", default="synthetic")
    ap.add_argument("--outdir", default=None)
    ap.add_argument("--cell", default="480x270")
    args = ap.parse_args()

    outdir = os.path.abspath(args.outdir or os.path.join(ROOT, "out", args.tag))
    stage_path = os.path.join(outdir, "dlod_stage.json")
    if not os.path.exists(stage_path):
        raise SystemExit("missing %s -- run dlod.py first" % stage_path)
    with open(stage_path) as f:
        stage = json.load(f)

    stage["tag"] = stage.get("tag", args.tag)
    if stage["tag"] != args.tag:
        stage["tag"] = args.tag
    cx, cy = [int(v) for v in args.cell.lower().split("x")]
    ch = int(cy * 0.5)

    # normalise the render index: {"HIGH": [...], "LOD_10000": [...], ...}
    renders = stage.get("renders", {})
    view_names = None
    high_paths = renders.get("HIGH")
    if not high_paths:
        raise SystemExit("no HIGH renders referenced in dlod_stage.json")
    view_names = [os.path.splitext(os.path.basename(p))[0].split("_", 1)[1]
                  for p in high_paths]

    def absp(p):
        return p if os.path.isabs(p) else os.path.join(ROOT, p)

    high_imgs = [load_rgba(absp(p)) for p in high_paths]
    high_comp = [composite(x) for x in high_imgs]

    lod_keys = sorted([k for k in renders if k.startswith("LOD_")],
                      key=lambda k: -int(k.split("_")[1]))
    lods = {}
    for k in lod_keys:
        paths = renders[k]
        if not paths or len(paths) != len(high_paths):
            continue
        T = int(k.split("_")[1])
        entry = stage.get("lod", {}).get(str(T), {})
        row = {
            "target_tris": T,
            "tris": entry.get("tris"),
            "verts": entry.get("verts"),
            "reduction_ratio": entry.get("reduction_ratio"),
            "reduction_pct": entry.get("reduction_pct"),
            "tex_size": entry.get("tex_size"),
            "uv_source": entry.get("uv", {}).get("uv_source"),
            "bakes": entry.get("bakes", {}),
            "views": {},
        }
        ps, ss, ious = [], [], []
        for vn, hp, hi, hc in zip(view_names, paths, high_imgs, high_comp):
            im = load_rgba(absp(hp))
            comp = composite(im)
            p = psnr(hc, comp)
            s = ssim(luma(hc), luma(comp))
            iou, ha, la = silhouette_iou(hi[:, :, 3], im[:, :, 3])
            row["views"][vn] = {"psnr_db": round(p, 3), "ssim": round(s, 5),
                                "silhouette_iou": round(iou, 5),
                                "high_pixels": round(ha, 4),
                                "lod_pixels": round(la, 4)}
            ps.append(p)
            ss.append(s)
            ious.append(iou)
        row["avg"] = {
            "psnr_db": round(float(np.mean(ps)), 3),
            "ssim": round(float(np.mean(ss)), 5),
            "silhouette_iou": round(float(np.mean(ious)), 5),
            "psnr_db_min": round(float(np.min(ps)), 3),
            "ssim_min": round(float(np.min(ss)), 5),
        }
        exp = entry.get("export", {})
        row["export"] = {k: exp.get(k) for k in
                         ("glb", "glb_bytes", "fbx", "fbx_bytes", "texture_bytes")}
        row["bytes_total"] = (exp.get("glb_bytes") or 0) + \
                             (exp.get("texture_bytes") or 0)
        lods[str(T)] = row

    # ---- contact sheet: HIGH + every LOD, one row each, one column per view
    rows = [("HIGH (source, %s tris)" % stage.get("high", {}).get("tris"), high_paths)]
    for k in lod_keys:
        T = int(k.split("_")[1])
        e = stage.get("lod", {}).get(str(T), {})
        rows.append(("LOD %d tris (%s verts)" % (T, e.get("verts")), renders[k]))
    sheet = make_contact_sheet(rows, view_names, (cx, cy),
                               os.path.join(outdir, "contact_sheet.png"),
                               "%s - HIGH vs LODs, matched camera/lights" % stage["tag"])

    # ---- per-map contact sheet of baked textures for the 2k LOD
    tex_sheet = None
    t2k = stage.get("lod", {}).get("2000", {}).get("export", {}).get("textures")
    if t2k:
        paths = [absp(t["path"]) for t in t2k]
        labels = [os.path.splitext(os.path.basename(p))[0] for p in paths]
        rows_t = [("baked maps @ %s" % stage["lod"]["2000"].get("tex_size"), paths)]
        tex_sheet = make_contact_sheet(rows_t, labels, (512, 512),
                                       os.path.join(outdir, "texture_sheet_2k.png"),
                                       "%s - baked high->low maps (LOD 2000)"
                                       % stage["tag"])

    out = {
        "tool": "metrics.py",
        "generated_utc": datetime.datetime.now(datetime.timezone.utc)
                         .strftime("%Y-%m-%dT%H:%M:%SZ"),
        "tag": stage["tag"],
        "blender": stage.get("blender"),
        "input": stage.get("input"),
        "source": stage.get("source"),
        "high": stage.get("high"),
        "views": view_names,
        "metric_definitions": {
            "psnr_db": "PSNR of RGBA-over-neutral-grey vs HIGH, max=1.0",
            "ssim": "SSIM on luma, gaussian sigma=1.5 win=11, standard constants",
            "silhouette_iou": "IoU of alpha>0.5 masks vs HIGH",
            "bytes_total": "glb bytes + sum of baked texture PNG bytes",
        },
        "lods": lods,
        "render_files": {k: v for k, v in renders.items() if k != "high_material"},
        "contact_sheet": os.path.relpath(sheet, ROOT),
        "texture_sheet": os.path.relpath(tex_sheet, ROOT) if tex_sheet else None,
        "stage_errors": stage.get("errors", []),
        "stage_total_seconds": stage.get("total_seconds"),
        "stage_timings": stage.get("stage_timings", []),
        "artifacts_missing": [],
    }

    # never report a file that is not on disk
    for k, paths in out["render_files"].items():
        for p in paths:
            if not os.path.exists(absp(p)):
                out["artifacts_missing"].append(p)
    for T, row in out["lods"].items():
        g = row.get("export", {}).get("glb")
        if g and not os.path.exists(absp(g)):
            out["artifacts_missing"].append(g)

    mp = os.path.join(outdir, "metrics.json")
    with open(mp, "w") as f:
        json.dump(out, f, indent=1)

    print("== %s ==" % stage["tag"])
    print("HIGH %s tris" % stage.get("high", {}).get("tris"))
    print("%-8s %-8s %-8s %-9s %-7s %-7s %s" %
          ("LOD", "tris", "verts", "reduce%", "PSNR", "SSIM", "IoU"))
    for T in sorted(lods, key=lambda x: -int(x)):
        r = lods[T]
        a = r["avg"]
        print("%-8s %-8s %-8s %-9s %-7.2f %-7.4f %.4f" %
              (T, r["tris"], r["verts"], r["reduction_pct"],
               a["psnr_db"], a["ssim"], a["silhouette_iou"]))
    print("wrote", mp)
    print("wrote", sheet)
    if tex_sheet:
        print("wrote", tex_sheet)
    if out["artifacts_missing"]:
        print("MISSING:", out["artifacts_missing"])
    print("METRICS_OK", mp)


if __name__ == "__main__":
    main()
