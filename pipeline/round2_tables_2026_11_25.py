"""round2_tables_2026_11_25.py -- render the ROUND 2 measurement tables as markdown.

Reads, without recomputing anything:
  metrics_after_fix_2026_11_24.json   the shipped 2026-11-24 ladder (COL 10k/5k, VOX ladder)
  out/t72b/round2/metrics_round2_exp1.json   the meshoptimizer levels
  out/t72b/round2/metrics_round2_exp2.json   the voxel normal variants
  out/t72b/round2/meshopt/exp1_meshopt.json  the simplifier's own search record
  out/t72b/round2/normals/exp2_normals.json  control checks and geometry records

Prints markdown to stdout; the report quotes these tables verbatim.
"""
import json
import os

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
EXP = os.path.join(ROOT, "out", "t72b", "round2")


def load(*p):
    with open(os.path.join(ROOT, *p), encoding="utf-8") as f:
        return json.load(f)


def luma_delta(rec):
    ds = [w["lighting_check"]["mean_luma_delta"]
          for w in rec["views"].values() if "lighting_check" in w]
    rel = []
    for w in rec["views"].values():
        lc = w.get("lighting_check")
        if lc and lc["mean_luma_high"]:
            rel.append(100.0 * lc["mean_luma_delta"] / lc["mean_luma_high"])
    return (sum(ds) / len(ds), min(rel), max(rel)) if ds else (0.0, 0.0, 0.0)


def row(key, rec):
    m = rec["mean"]
    d, lo, hi = luma_delta(rec)
    return ("| %s | %d | %.4f | %.2f | %.4f | %+.4f | %+.1f%% to %+.1f%% |"
            % (key, rec["tris_shipped"], m["iou_hard"], m["psnr_union_db"],
               m["ssim_crop"], d, lo, hi))


HEAD = ("| Level | tris | IoU (alpha>=128) | PSNR (union) | SSIM (11x11 gauss) "
        "| mean luma delta | luma delta range per view |\n"
        "|---|---:|---:|---:|---:|---:|---|")


def table_shipped():
    print("### shipped 2026-11-24 ladder\n")
    print(HEAD)
    d = load("metrics_after_fix_2026_11_24.json")
    for k in ("COL_10000", "COL_5000", "VOX_10000", "VOX_5000", "VOX_2000",
              "VOX_1000", "VOX_500"):
        print(row(k, d["levels"][k]))


def table_exp1():
    print("\n### meshoptimizer (gltfpack) levels\n")
    print(HEAD)
    d = load("out", "t72b", "round2", "metrics_round2_exp1.json")
    for k in ("MO_SE_10000", "MO_SA_10000", "MO_SE_5000", "MO_SA_5000",
              "MO_SE_2000", "MO_SA_2000", "MO_SE_1000", "MO_SA_1000",
              "MO_SE_500", "MO_SA_500"):
        if k in d["levels"] and "mean" in d["levels"][k]:
            print(row(k, d["levels"][k]))


def table_exp1_search():
    print("\n### simplifier search record\n")
    print("| key | mode | barrel budget | barrel got | body target | body got "
          "| sum | assembled | hit |\n|---|---|---:|---:|---:|---:|---:|---:|---|")
    d = load("out", "t72b", "round2", "meshopt", "exp1_meshopt.json")
    for k, v in d["levels"].items():
        if "barrel" not in v:
            print("| %s | %s | - | - | - | - | - | %s | error |"
                  % (k, v.get("mode"), v.get("error", "")[:60]))
            continue
        print("| %s | %s | %d | %d | %d | %d | %d | %s | %s |"
              % (k, v["mode"], v["barrel"]["budget"],
                 v["barrel"]["result"]["out_tris"], v["body"]["target"],
                 v["body"]["result"]["out_tris"], v["summed_parts"],
                 v.get("tris", "n/a"), v.get("hit_budget")))


def table_exp2():
    print("\n### voxel normal variants\n")
    print("| Level | tris | IoU | PSNR | SSIM | mean luma delta | luma range |")
    print("|---|---:|---:|---:|---:|---:|---|")
    d = load("out", "t72b", "round2", "metrics_round2_exp2.json")
    order = []
    for T in (10000, 5000, 2000, 1000, 500):
        for v in ("CTL", "AUTO30", "AUTO180", "XFER"):
            order.append("VOX_%d_%s" % (T, v))
    for k in order:
        if k in d["levels"] and "mean" in d["levels"][k]:
            print(row(k, d["levels"][k]))


def table_controls():
    print("\n### control and geometry records\n")
    d = load("out", "t72b", "round2", "normals", "exp2_normals.json")
    print("| rung | variant | tris before | tris after | verts before "
          "| verts after | reproduces shipped render (IoU, dB) |")
    print("|---|---|---:|---:|---:|---:|---|")
    for T, rec in d["levels"].items():
        for v, info in rec.get("variants", {}).items():
            rep = info.get("reproduces_shipped_render")
            if rep:
                txt = ", ".join("%s %.6f / %s" % (k, x["iou"], x["psnr_db"])
                                for k, x in rep.items())
            else:
                txt = "-"
            print("| %s | %s | %s | %s | %s | %s | %s |"
                  % (T, v, info.get("tris_before"), info.get("tris_after"),
                     info.get("verts_before"), info.get("verts_after"), txt))


if __name__ == "__main__":
    table_shipped()
    table_exp1()
    table_exp1_search()
    if os.path.exists(os.path.join(EXP, "metrics_round2_exp2.json")):
        table_exp2()
        table_controls()
