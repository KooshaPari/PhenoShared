"""Compose the matched blind-vs-normal-mapped 2k comparison.

Same mesh, same camera, same lights, same clay base color. The only difference is
whether the repaired tangent-space normal map is applied.

  pipeline/venv/Scripts/python.exe pipeline/make_compare.py --tag epic_body
"""

import os
import argparse
from PIL import Image, ImageDraw

VIEWS = ["34front", "side", "rear"]


def load(path):
    im = Image.open(path).convert("RGBA")
    bg = Image.new("RGBA", im.size, (38, 38, 38, 255))
    return Image.alpha_composite(bg, im).convert("RGB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tag", default="epic_body")
    args = ap.parse_args()
    root = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    base = os.path.join(root, "out", args.tag)

    clay = os.path.join(base, "renders_clay")
    fix = os.path.join(base, "renders_fixed_matched")
    tw, th = 620, 349
    pad, bar = 8, 34
    canvas = Image.new("RGB", (tw * 2 + pad * 3, th + bar + pad * 2), (22, 22, 22))
    d = ImageDraw.Draw(canvas)
    d.text((pad, 8), "1,999 tris | geometry only (blind decimation)", fill=(240, 240, 240))
    d.text((pad * 2 + tw, 8), "1,999 tris | same geometry + baked normal map", fill=(240, 240, 240))
    for i, (src, x) in enumerate(((clay, pad), (fix, pad * 2 + tw))):
        im = load(os.path.join(src, "LOD_2000_34front.png"))
        im.thumbnail((tw, th))
        canvas.paste(im, (x, bar))
    out = os.path.join(base, "blind_vs_normalmap_2k.png")
    canvas.save(out)
    print("WROTE", out)


if __name__ == "__main__":
    main()
