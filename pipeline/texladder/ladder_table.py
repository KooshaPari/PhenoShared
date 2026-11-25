"""Assemble the ladder table from the measured JSON, so the document quotes files.

Inputs (all written by the other texladder scripts):
  out/t72b/texladder/downsample_normal.json   map sizes, GLB sizes, normal-map statistics
  out/t72b/texladder/validator_summary.json   Khronos result per file
  out/t72b/texladder/check_ladder.json        loader + texture-set assertions
  out/t72b/texladder/pair_metrics.json        paired render deltas
  out/t72b/texladder/uv_density.json          texels per triangle at 2048 and at the ladder
  out/t72b/texladder/uv_raster.json           UV coverage measured by rasterising triangles

    python pipeline/texladder/ladder_table.py
"""
import json
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "out", "t72b", "texladder")

ORDER = ["COL_10000", "COL_5000", "VOX_10000", "VOX_5000", "VOX_2000", "VOX_1000", "VOX_500",
         "GLTFPACK_10000"]


def load(name):
    p = os.path.join(OUT, name)
    if not os.path.exists(p):
        return None
    return json.loads(open(p).read())


def main():
    dn = load("downsample_normal.json")["levels"]
    vs = {x["label"]: x for x in load("validator_summary.json")["files"]}
    ck = {x["label"]: x for x in load("check_ladder.json")["files"]}
    pm = load("pair_metrics.json")
    uv = {x["level"]: x for x in load("uv_density.json")["levels"]}
    ur = load("uv_raster.json")["levels"]

    lines = []
    hdr = ("| Level | Tris | Map | Map bytes | GLB before | GLB after | Saved | "
           "Validator | IoU vs 2048 | PSNR vs 2048 | SSIM vs 2048 |")
    sep = ("|---|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|")
    lines += [hdr, sep]
    tot_b = tot_a = 0
    for lv in ORDER:
        v = vs[lv]
        if lv in dn:
            d = dn[lv]
            before, after = d["glb_bytes_before"], d["glb_bytes_after"]
            mapb = d["dst_png_bytes"]
            dim = "%dx%d" % (d["dst_size"][0], d["dst_size"][1])
        else:  # gltfpack: regenerated, so its sizes come from the validator + check
            before = 3800924
            after = v["bytes"]
            t0 = ck[lv]["checks"]["textures"][0]
            mapb = t0["bytes"]
            dim = "%dx%d" % (t0["dims"]["width"], t0["dims"]["height"])
        tot_b += before
        tot_a += after
        m = pm["levels"].get(lv)
        metrics = ("| %.6f | %.2f dB | %.5f |" % (
            m["mean"]["iou_hard"], m["mean"]["psnr_union_db"], m["mean"]["ssim_crop"])
            if m else "| n/a | n/a | n/a |")
        lines.append("| %s | %d | %s | %s | %s | %s | %.1f%% | %d E / %d W |%s" % (
            lv, ck[lv]["checks"]["three_tris"], dim, "{:,}".format(mapb),
            "{:,}".format(before), "{:,}".format(after),
            100.0 * (1 - after / float(before)),
            v["numErrors"], v["numWarnings"], metrics))
    lines.append("| **total** | | | | **%s** | **%s** | **%.1f%%** | | | | |" % (
        "{:,}".format(tot_b), "{:,}".format(tot_a), 100.0 * (1 - tot_a / float(tot_b))))

    print("\n".join(lines))

    print("\n\nTexel budget per triangle and UV coverage (measured on the shipped bytes):")
    print("\n| Level | UV coverage | Texels/tri @2048 | Texels/tri @ladder | Map texels inside UV |")
    print("|---|---:|---:|---:|---:|")
    dims = {"COL_10000": 1024, "COL_5000": 1024, "VOX_10000": 1024, "VOX_5000": 1024,
            "VOX_2000": 512, "VOX_1000": 512, "VOX_500": 256}
    for lv in ORDER:
        if lv not in uv:
            continue
        u = uv[lv]
        cov = ur[lv]["raster_coverage"]
        d = dims[lv]
        inside = cov * 2048 * 2048
        print("| %s | %.2f%% | %.1f | %.1f | %s -> %s |" % (
            lv, 100.0 * cov, u["texel_per_tri_2048"], inside / float(u["tris"]) * (d / 2048.0) ** 2,
            "{:,}".format(int(round(inside))), "{:,}".format(int(round(inside * (d / 2048.0) ** 2)))))

    print("\n\nNormal-map validity, surface texels only (from downsample_normal.json):")
    print("\n| Level | Source mean Z | Ladder mean Z | Source blue | Ladder blue | "
          "Ladder unit-length texels | Ladder std(R) |")
    print("|---|---:|---:|---:|---:|---:|---:|")
    for lv in ORDER:
        if lv not in dn:
            continue
        s, d = dn[lv]["src"]["surface"], dn[lv]["dst"]["surface"]
        print("| %s | %+.3f | %+.3f | %.3f | %.3f | %.1f%% | %.4f |" % (
            lv, s["mean_z"], d["mean_z"], s["mean_rgb"][2], d["mean_rgb"][2],
            100.0 * d["frac_len_within_2pct_of_1"], d["std_rgb"][0]))

    print("\n\nPaired render cost (2048 map vs ladder map, same geometry/rig/samples):")
    print("\n| Level | IoU | PSNR | SSIM | SSIM delta | Mean |diff| | p99 |diff| | "
          "Pixels >8/255 |")
    print("|---|---:|---:|---:|---:|---:|---:|---:|")
    for lv in ORDER:
        m = pm["levels"].get(lv)
        if not m:
            continue
        x = m["mean"]
        print("| %s | %.6f | %.2f dB | %.5f | %+.5f | %.2f/255 | %.1f | %.1f%% |" % (
            lv, x["iou_hard"], x["psnr_union_db"], x["ssim_crop"], x["ssim_delta"],
            x["rgb_mad_on_union"], x["px_diff_p99"], 100.0 * x["px_diff_gt8_frac"]))

    print("\nHIGH gate: %s" % json.dumps(pm["high_gate"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
