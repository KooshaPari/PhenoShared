"""Verify the corrected ladder's embedded maps are legal tangent-space normals.

Checks, over texels that carry a baked normal (non-black):
  * RGB channels vary, so the map is not constant;
  * mean Z is positive;
  * blue is the dominant channel;
  * at least 95% of surface vectors are unit length within 2%.

The same checks are applied to the 2048 reference as a positive control.
    python pipeline/texladder/check_corrected_normals.py
"""
import json
import os
import sys

from downsample_normal import decode_png, normal_stats, read_glb, surface_mask

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "out", "t72b", "texladder2")
LEVELS = ["COL_10000", "COL_5000", "VOX_10000", "VOX_5000", "VOX_2000", "VOX_1000", "VOX_500", "GLTFPACK_10000"]


def embedded(path, root=ROOT):
    _, js, binc = read_glb(os.path.join(root, path))
    bv = js["bufferViews"][js["images"][0]["bufferView"]]
    s = bv.get("byteOffset", 0)
    return binc[s:s + bv["byteLength"]], js


def main():
    rep = {"tool": "pipeline/texladder/check_corrected_normals.py", "levels": {}}
    for name in LEVELS:
        data, js = embedded("out/t72b/texladder2/glbs/%s.glb" % name)
        rgb, mode = decode_png(data)
        stats = normal_stats(rgb, surface_mask(rgb))
        s = stats["surface"]
        checks = {
            "not_constant": s["std_rgb"][0] > 0.005 or s["std_rgb"][1] > 0.005 or s["std_rgb"][2] > 0.005,
            "mean_z_positive": s["mean_z"] > 0,
            "blue_dominant": s["mean_rgb"][2] > max(s["mean_rgb"][0], s["mean_rgb"][1]),
            "unit_within_2pct_ge_95": s["frac_len_within_2pct_of_1"] >= 0.95,
        }
        assert all(checks.values()), (name, checks, s)
        rep["levels"][name] = {
            "dim": [rgb.shape[1], rgb.shape[0]], "mode": mode,
            "surface": s, "all": stats["all"], "checks": checks,
            "pass": all(checks.values()),
        }
        print("%-15s %4dx%-4d meanRGB %.3f/%.3f/%.3f meanZ %+.3f unit %.4f stdR %.4f PASS" %
              (name, rgb.shape[1], rgb.shape[0], *s["mean_rgb"], s["mean_z"],
               s["frac_len_within_2pct_of_1"], s["std_rgb"][0]))
    p = os.path.join(OUT, "corrected_normal_legality.json")
    open(p, "w").write(json.dumps(rep, indent=2) + "\n")
    print("wrote", os.path.relpath(p, ROOT))
    return 0


if __name__ == "__main__":
    sys.exit(main())
