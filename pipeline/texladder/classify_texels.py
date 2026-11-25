"""Break the shipped normal maps down by texel class.

The aggregate statistics raise a question that must be answered before any ladder is
published: are the shipped 2048 maps non-unit because they are defective, or because a
large part of every map is bake background (pure black / pure white sentinel) that no
triangle ever samples? This script separates the classes and reports statistics both
over the whole map and over only the texels that look like a surface normal.

    python pipeline/texladder/classify_texels.py
"""
import io
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import downsample_normal as dn  # noqa: E402

EXTRA = [
    ("epic_body_2000_broken", "out/epic_body/lod_2000/tex/LOD_2000_normal.png"),
    ("epic_body_2000_dt_fixed", "out/epic_body/lod_2000/tex/LOD_2000_normal_dt.png"),
    ("t80u_10000_normal", "out/t80u/lod_10000/tex/LOD_10000_normal.png"),
]


def classify(a, label, mask=None):
    v = a.astype(np.float64) / 255.0 * 2.0 - 1.0
    ln = np.linalg.norm(v, axis=2)
    if mask is None:
        mask = ~(a == 0).all(axis=2)
    z = v[..., 2]
    allm = np.ones_like(mask)
    print("%-24s %dx%d  surface texels %d (%.4f of map)" % (
        label, a.shape[1], a.shape[0], int(mask.sum()), mask.mean()))
    for nm, m in (("all", allm), ("surface", mask)):
        if not m.any():
            continue
        print("   %-8s n=%8d meanRGB %.3f/%.3f/%.3f meanZ %+.3f "
              "frac z>0 %.3f mean|v| %.3f frac |v|-1<2%% %.3f stdR %.4f" % (
                  nm, int(m.sum()),
                  (a[..., 0][m].mean() / 255.0), (a[..., 1][m].mean() / 255.0),
                  (a[..., 2][m].mean() / 255.0), z[m].mean(),
                  (z[m] > 0).mean(), ln[m].mean(),
                  (np.abs(ln[m] - 1.0) < 0.02).mean(), v[..., 0][m].std()))


def main():
    for name, rel, size in dn.LADDER:
        _, js, binc = dn.read_glb(os.path.join(dn.ROOT, rel))
        bv = js["bufferViews"][js["images"][0]["bufferView"]]
        start = bv.get("byteOffset", 0)
        a, mode = dn.decode_png(binc[start:start + bv["byteLength"]])
        classify(a, name)
        # the downsampled version, so the comparison is like for like
        b, bmask = dn.downsample_unit_vectors(a, size)
        classify(b, name + " -> %d" % size, bmask)
    for label, rel in EXTRA:
        p = os.path.join(dn.ROOT, rel)
        if not os.path.exists(p):
            print("missing", rel)
            continue
        a = np.asarray(Image.open(p).convert("RGB"), dtype=np.uint8)
        classify(a, label)


if __name__ == "__main__":
    main()
