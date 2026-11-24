import json, os
ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
d = json.load(open(os.path.join(ROOT, "metrics.json")))
lines = []
for k, v in d["levels"].items():
    lines.append("== %s tris=%d" % (k, v["tris_shipped"]))
    for view, w in v["views"].items():
        lines.append(
            "  %-8s IoU=%.4f soft=%.4f filled=%.4f holeH=%.4f holeL=%.4f "
            "PSNR=%6.2f full=%6.2f SSIM=%.4f full=%.4f "
            "bboxD=%d centD=%.2f silH=%d silL=%d inter=%d rgbD=%s"
            % (view, w["iou_hard"], w["iou_soft"], w["iou_hard_holes_filled"],
               w["hole_fraction_high"], w["hole_fraction_lod"],
               w["psnr_union_db"], w["psnr_full_db"],
               w["ssim_crop"], w["ssim_full"],
               w["framing"]["bbox_max_abs_delta_px"], w["framing"]["centroid_delta_px"],
               w["pixels"]["high_sil"], w["pixels"]["lod_sil"], w["pixels"]["intersection"],
               w["lighting_check"]["mean_rgb_delta"]))
lines.append("")
lines.append("self_check_high: " + json.dumps(d["self_check_high"]))
open(os.path.join(ROOT, "logs", "metrics_dump.txt"), "w").write("\n".join(lines) + "\n")
print("\n".join(lines))
