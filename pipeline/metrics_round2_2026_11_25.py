"""metrics_round2_2026_11_25.py -- run the frozen metric rig over a ROUND 2 manifest.

pipeline/metrics_lod_2026_11_24.py is imported unchanged and only three module
globals are overridden (REND, LEVELS, OUTJSON), exactly as
metrics_after_fix_2026_11_24.py did, so every number here has the same definition
as the published metrics.json and metrics_after_fix_2026_11_24.json:

  silhouette IoU   alpha >= 128 of 255
  PSNR             RGB 8-bit over the union of the two hard silhouettes
  SSIM             11x11 Gaussian, sigma 1.5, K1=0.01, K2=0.03, L=255, Rec.709 luma,
                   union-silhouette bbox crop

Usage:
  python pipeline\\metrics_round2_2026_11_25.py --renders DIR --manifest FILE \
      --out FILE

The manifest is a JSON list of {"key", "prefix", "tris", "path"}.
"""
import argparse
import importlib.util
import json
import os
import sys

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"


def load_mlod():
    spec = importlib.util.spec_from_file_location(
        "mlod", os.path.join(ROOT, "pipeline", "metrics_lod_2026_11_24.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--renders", required=True)
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()

    with open(a.manifest, encoding="utf-8") as fh:
        man = json.load(fh)

    mlod = load_mlod()
    mlod.REND = os.path.join(ROOT, a.renders) if not os.path.isabs(a.renders) else a.renders
    mlod.LEVELS = [(m["key"], m["prefix"], int(m["tris"]), m.get("path", ""))
                   for m in man]
    mlod.OUTJSON = os.path.join(ROOT, a.out) if not os.path.isabs(a.out) else a.out
    print("renders dir:", mlod.REND)
    print("levels:", [(m["key"], m["prefix"]) for m in man])
    return mlod.main()


if __name__ == "__main__":
    sys.exit(main())
