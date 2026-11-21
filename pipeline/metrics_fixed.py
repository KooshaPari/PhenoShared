import bpy, os, sys, json
import numpy as np

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
argv = sys.argv
rest = argv[argv.index("--") + 1:] if "--" in argv else []
tag = rest[0] if rest else "epic_body"
dname = rest[1] if len(rest) > 1 else "renders_fixed"

rd = os.path.join(ROOT, "out", tag, dname)
views = ["34front", "side", "rear"]
names = ["HIGH", "LOD_10000", "LOD_5000", "LOD_2000", "LOD_1000", "LOD_500"]


def load(path):
    img = bpy.data.images.load(path, check_existing=False)
    try:
        img.colorspace_settings.name = "Non-Color"
    except Exception:
        pass
    w, h = img.size
    buf = np.empty((w * h * 4,), dtype=np.float32)
    img.pixels.foreach_get(buf)
    arr = buf.reshape(h, w, 4)
    bpy.data.images.remove(img)
    return arr


def windowed_ssim(x, y, win=8):
    C1, C2 = 0.01 ** 2, 0.03 ** 2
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
    s = ((2 * mx * my + C1) * (2 * cxy + C2)) / ((mx ** 2 + my ** 2 + C1) * (vx + vy + C2))
    return float(s.mean())


def gray(a):
    return 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]


high = {v: load(os.path.join(rd, "HIGH_%s.png" % v)) for v in views}
results = {"tag": tag, "reference": "HIGH", "views": {}, "mean": {}}

for n in names[1:]:
    per_view = {}
    ious, psnrs, ssims = [], [], []
    for v in views:
        p = os.path.join(rd, "%s_%s.png" % (n, v))
        if not os.path.exists(p):
            continue
        low = load(p)
        ref = high[v]
        ha = ref[..., 3] > 0.02
        la = low[..., 3] > 0.02
        union = ha | la
        inter = ha & la
        iou = float(inter.sum()) / float(max(union.sum(), 1))
        gh, gl = gray(ref), gray(low)
        # compare only where either silhouette exists; transparent areas are equal background
        m = union
        if m.sum() == 0:
            continue
        mse = float(((gh[m] - gl[m]) ** 2).mean())
        psnr = 99.0 if mse <= 1e-12 else float(10.0 * np.log10(1.0 / mse))
        # SSIM on the cropped silhouette box so background does not dominate
        ys, xs = np.where(union)
        y0, y1 = max(ys.min() - 8, 0), min(ys.max() + 9, gh.shape[0])
        x0, x1 = max(xs.min() - 8, 0), min(xs.max() + 9, gh.shape[1])
        ssim = windowed_ssim(gh[y0:y1, x0:x1], gl[y0:y1, x0:x1])
        per_view[v] = {"alpha_iou": round(iou, 4), "psnr_db": round(psnr, 2), "ssim": round(ssim, 4)}
        ious.append(iou)
        psnrs.append(psnr)
        ssims.append(ssim)
    results["views"][n] = per_view
    if ious:
        results["mean"][n] = {
            "alpha_iou": round(float(np.mean(ious)), 4),
            "psnr_db": round(float(np.mean(psnrs)), 2),
            "ssim": round(float(np.mean(ssims)), 4),
        }

stage_path = os.path.join(ROOT, "out", tag, "dlod_stage.json")
if os.path.exists(stage_path):
    with open(stage_path) as f:
        stage = json.load(f)
    results["high_tris"] = stage.get("high", {}).get("tris")
    results["lod_tris"] = {k: v.get("tris") for k, v in stage.get("lod", {}).items()}
    results["lod_files"] = {
        k: {"glb_bytes": v.get("export", {}).get("glb_bytes"),
            "texture_bytes": v.get("export", {}).get("texture_bytes")}
        for k, v in stage.get("lod", {}).items()
    }

outp = os.path.join(ROOT, "out", tag, "metrics_%s.json" % dname)
with open(outp, "w") as f:
    json.dump(results, f, indent=1)
print(json.dumps(results, indent=1))
print("METRICS_OK", outp)
