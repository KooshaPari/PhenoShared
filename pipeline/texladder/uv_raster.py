"""Rasterise the UV layout of a LOD at a given size and compare it with the map's content.

The question this answers: how much of the normal map can the mesh actually sample? Two
answers disagree, so one of them is wrong and has to be tested rather than assumed:

  * the summed UV triangle area says ~0.6% of the map at 2048,
  * the map itself is 43% exactly-black and 57% mid-grey/blue, which looks like a mostly
    covered map.

Method: rasterise every UV triangle (material binds the map to TEXCOORD_1) with a
barycentric test over each triangle's texel bounding box, then report the coverage and the
content statistics inside and outside the rasterised mask.

    python pipeline/texladder/uv_raster.py [level]
"""
import json
import os
import struct
import sys

import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "pipeline", "texladder"))
import uv_density as uv  # noqa: E402
import downsample_normal as dn  # noqa: E402


def rasterise(tri, size):
    mask = np.zeros((size, size), dtype=bool)
    t = tri * size
    lo = np.floor(t.min(axis=1)).astype(int)
    hi = np.ceil(t.max(axis=1)).astype(int)
    lo = np.clip(lo, 0, size - 1)
    hi = np.clip(hi, 0, size - 1)
    for k in range(len(t)):
        x0, y0 = lo[k]
        x1, y1 = hi[k]
        if x1 < x0 or y1 < y0:
            continue
        xs = np.arange(x0, x1 + 1) + 0.5
        ys = np.arange(y0, y1 + 1) + 0.5
        X, Y = np.meshgrid(xs, ys)
        a, b, c = t[k]
        d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-12:
            continue
        w0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / d
        w1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / d
        w2 = 1.0 - w0 - w1
        inside = (w0 >= -1e-9) & (w1 >= -1e-9) & (w2 >= -1e-9)
        if inside.any():
            mask[y0:y1 + 1, x0:x1 + 1] |= inside
    return mask


def uv_area(tri):
    e1 = tri[:, 1] - tri[:, 0]
    e2 = tri[:, 2] - tri[:, 0]
    return 0.5 * np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum()


def main():
    want = sys.argv[1] if len(sys.argv) > 1 else None
    report = {"levels": {}}
    for name, rel, dim in dn.LADDER:
        if want and name != want:
            continue
        js, binc = uv.read_glb(os.path.join(ROOT, rel))
        prim = js["meshes"][0]["primitives"][0]
        uvs = uv.accessor(js, binc, prim["attributes"]["TEXCOORD_1"])
        idx = uv.accessor(js, binc, prim["indices"]).astype(int).reshape(-1, 3)
        tri = uvs[idx]
        size = 2048
        m = rasterise(tri, size)
        bv = js["bufferViews"][js["images"][0]["bufferView"]]
        start = bv.get("byteOffset", 0)
        a, _ = dn.decode_png(binc[start:start + bv["byteLength"]])
        # the source PNG may be smaller than 2048; resample the mask by nearest
        img = np.asarray(Image.fromarray(a).resize((size, size), Image.NEAREST), dtype=np.uint8)
        black = (img == 0).all(axis=2)
        v = img.astype(np.float64) / 255.0 * 2.0 - 1.0
        z = v[..., 2]
        inside = m
        outside = ~m
        print("%-12s uv sum area %.4f  raster coverage %.4f" % (
            name, float(uv_area(tri)), m.mean()))
        print("   inside  n=%7d black %.4f meanZ %+.3f" % (
            int(inside.sum()), black[inside].mean() if inside.any() else -1,
            z[inside].mean() if inside.any() else 0))
        print("   outside n=%7d black %.4f meanZ %+.3f" % (
            int(outside.sum()), black[outside].mean() if outside.any() else -1,
            z[outside].mean() if outside.any() else 0))
        report["levels"][name] = {
            "uv_sum_area": round(float(uv_area(tri)), 6),
            "raster_coverage": round(float(m.mean()), 6),
            "inside_black": round(float(black[inside].mean()), 4) if inside.any() else None,
            "outside_black": round(float(black[outside].mean()), 4) if outside.any() else None,
            "inside_mean_z": round(float(z[inside].mean()), 4) if inside.any() else None,
        }
    dest = os.path.join(ROOT, "out", "t72b", "texladder", "uv_raster.json")
    if not want:
        open(dest, "w").write(json.dumps(report, indent=1))
        print("wrote", os.path.relpath(dest, ROOT))


if __name__ == "__main__":
    main()
