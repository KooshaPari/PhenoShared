"""round2_sheets_2026_11_25.py -- contact sheets for the ROUND 2 renders.

The report must be backed by images that were actually looked at, and 120 renders
cannot be inspected one at a time. This builds four sheets:

  exp1_34front / exp1_barrel     meshoptimizer sa, meshoptimizer se, the shipped
                                 collapse rung and the shipped voxel rung at the
                                 same triangle target, plus HIGH
  exp2_34front / exp2_barrel     the four voxel shading variants per rung
  exp2_diff_34front              amplified |variant - HIGH| for the same grid, so
                                 the shading change is visible as a measurement
                                 rather than a claim

Every tile is the same frozen-rig render, composited on the same grey; nothing is
re-rendered or re-exposed here.
"""
import os

import numpy as np
from PIL import Image, ImageDraw

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
OUT = os.path.join(ROOT, "out", "t72b")
EXP = os.path.join(OUT, "round2")
SHIPPED_REND = os.path.join(OUT, "renders")
SHEETS = os.path.join(EXP, "sheets")

TARGETS = [10000, 5000, 2000, 1000, 500]
VIEWS = ["34front", "barrel"]
TILE_W, TILE_H, BAR = 400, 225, 22
BG = (46, 46, 46)

# measured counts, for the tile labels (recounted in logs/round2_counts_verify.txt)
MO_TRIS = {
    ("sa", 10000): 9775, ("sa", 5000): 4934, ("sa", 2000): 1910,
    ("sa", 1000): 889, ("sa", 500): 455,
    ("se", 10000): 9775, ("se", 5000): 4941, ("se", 2000): 1958,
    ("se", 1000): 967, ("se", 500): 483,
}
COL_TRIS = {10000: 9935, 5000: 4937}
VOX_TRIS = {10000: 9999, 5000: 4998, 2000: 1998, 1000: 998, 500: 498}


def tile(path, label, w=TILE_W, h=TILE_H):
    im = Image.open(path).convert("RGBA")
    bg = Image.new("RGBA", im.size, BG + (255,))
    im = Image.alpha_composite(bg, im).convert("RGB")
    im = im.resize((w, h), Image.LANCZOS)
    out = Image.new("RGB", (w, h + BAR), (24, 24, 24))
    out.paste(im, (0, BAR))
    ImageDraw.Draw(out).text((6, 5), label, fill=(235, 235, 235))
    return out


def grid(rows, cols, out_path, title):
    w = TILE_W * (len(cols) + 1)
    h = 30 + (TILE_H + BAR) * len(rows)
    sheet = Image.new("RGB", (w, h), (18, 18, 18))
    d = ImageDraw.Draw(sheet)
    d.text((8, 8), title, fill=(255, 255, 255))
    for r, (row_label, make_tile) in enumerate(rows):
        y = 30 + r * (TILE_H + BAR)
        d.text((6, y + 5), row_label, fill=(200, 200, 200))
        for c, col_label in enumerate(cols):
            t = make_tile(col_label)
            if t is not None:
                sheet.paste(t, ((c + 1) * TILE_W, y))
    sheet.save(out_path)
    print("SHEET", os.path.relpath(out_path, ROOT), sheet.size)


def exp1_sheet(view):
    ref_cols = ["meshopt -sa", "meshopt -se", "shipped collapse", "shipped voxel"]
    rows = []
    hi = os.path.join(EXP, "renders", "HIGH_%s.png" % view)
    rows.append(("HIGH 1300098", lambda c: tile(hi, "HIGH")
                 if c == ref_cols[0] else None))
    for T in TARGETS:
        def mk(col, T=T):
            if col == ref_cols[0]:
                p = os.path.join(EXP, "meshopt", "lod_sa_%d" % T, "lod_%d.glb" % T)
                png = os.path.join(EXP, "renders", "T72B_MO_SA_%d_%s.png" % (T, view))
                return tile(png, "MO_SA_%d  %d tris" % (T, MO_TRIS[("sa", T)]))
            if col == ref_cols[1]:
                png = os.path.join(EXP, "renders", "T72B_MO_SE_%d_%s.png" % (T, view))
                return tile(png, "MO_SE_%d  %d tris" % (T, MO_TRIS[("se", T)]))
            if col == ref_cols[2] and T in COL_TRIS:
                if T == 10000:
                    png = os.path.join(SHIPPED_REND, "HIGH_%s.png" % view)
                    return tile(png, "COL_10000 = same mesh  %d" % COL_TRIS[T])
                png = os.path.join(SHIPPED_REND, "T72B_COL_5000_%s.png" % view)
                if not os.path.exists(png):
                    png = os.path.join(SHIPPED_REND, "T72B_COL_%d_%s.png" % (T, view))
                if os.path.exists(png):
                    return tile(png, "COL_%d  %d tris" % (T, COL_TRIS[T]))
                return None
            if col == ref_cols[3]:
                png = os.path.join(SHIPPED_REND, "T72B_VOX_%d_%s.png" % (T, view))
                if os.path.exists(png):
                    return tile(png, "VOX_%d  %d tris" % (T, VOX_TRIS[T]))
                return None
            return None
        rows.append(("target %d" % T, mk))
    grid(rows, ref_cols, os.path.join(SHEETS, "exp1_%s.png" % view),
         "EXP 1  meshoptimizer vs Blender collapse vs voxel, same rig, view=%s" % view)


def exp2_sheet(view):
    cols = ["CTL (shipped)", "AUTO30", "AUTO180", "XFER"]
    variants = ["CTL", "AUTO30", "AUTO180", "XFER"]
    rows = []
    hi = os.path.join(EXP, "normals", "renders", "HIGH_%s.png" % view)
    rows.append(("HIGH 1300098", lambda c: tile(hi, "HIGH") if c == cols[0] else None))
    for T in TARGETS:
        def mk(col, T=T):
            i = cols.index(col)
            png = os.path.join(EXP, "normals", "renders",
                              "T72B_VOX_%d_%s_%s.png" % (T, variants[i], view))
            if not os.path.exists(png):
                return None
            return tile(png, "VOX_%d %s  %d tris" % (T, variants[i], VOX_TRIS[T]))
        rows.append(("target %d" % T, mk))
    grid(rows, cols, os.path.join(SHEETS, "exp2_%s.png" % view),
         "EXP 2  voxel shading variants, geometry and counts unchanged, view=%s" % view)


def diff_sheet(view, gain=4.0):
    cols = ["CTL (shipped)", "AUTO30", "AUTO180", "XFER"]
    variants = ["CTL", "AUTO30", "AUTO180", "XFER"]
    rows = []
    for T in TARGETS:
        def mk(col, T=T):
            i = cols.index(col)
            lod_p = os.path.join(EXP, "normals", "renders",
                                 "T72B_VOX_%d_%s_%s.png" % (T, variants[i], view))
            hi_p = os.path.join(EXP, "normals", "renders", "HIGH_%s.png" % view)
            if not os.path.exists(lod_p):
                return None
            A = np.asarray(Image.open(lod_p).convert("RGBA"), dtype=np.float32)
            B = np.asarray(Image.open(hi_p).convert("RGBA"), dtype=np.float32)
            mask = (A[:, :, 3] > 127) | (B[:, :, 3] > 127)
            diff = np.abs(A[:, :, :3] - B[:, :, :3]).max(axis=2)
            img = np.zeros((A.shape[0], A.shape[1], 3), dtype=np.float32)
            img[:, :, 0] = np.clip(diff * gain, 0, 255)
            img[:, :, 1] = np.clip(diff * gain * 0.45, 0, 255)
            img[~mask] = 24
            im = Image.fromarray(img.astype(np.uint8)).resize(
                (TILE_W, TILE_H), Image.LANCZOS)
            out = Image.new("RGB", (TILE_W, TILE_H + BAR), (24, 24, 24))
            out.paste(im, (0, BAR))
            mean = float(diff[mask].mean())
            ImageDraw.Draw(out).text(
                (6, 5), "VOX_%d %s  mean|d| %.1f/255" % (T, variants[i], mean),
                fill=(235, 235, 235))
            return out
        rows.append(("target %d" % T, mk))
    grid(rows, cols, os.path.join(SHEETS, "exp2_diff_%s.png" % view),
         "EXP 2  |variant - HIGH|, max channel, gain x%.0f, grey outside the union "
         "silhouette, view=%s" % (gain, view))


def main():
    os.makedirs(SHEETS, exist_ok=True)
    for v in VIEWS:
        exp1_sheet(v)
        exp2_sheet(v)
    diff_sheet("34front")
    diff_sheet("barrel")


if __name__ == "__main__":
    main()
