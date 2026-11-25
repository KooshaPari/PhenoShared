import json
import os

root = os.getcwd()
build = json.load(open(os.path.join(root, "out", "t72b", "texladder", "build_separate_ladder.json"), encoding="utf8"))
down = json.load(open(os.path.join(root, "out", "t72b", "texladder", "downsample_normal.json"), encoding="utf8"))
levels = down["levels"]
print("level dims img_bytes saved_pct unit_frac mean_z std_r refs dangling")
for name, rec in build["levels"].items():
    src = levels.get(name, levels["VOX_10000"])
    surface = src["dst"]["surface"]
    print(
        "%-15s %sx%s %8d %7.1f%% %5.1f%% %+0.3f %0.4f %s %s"
        % (
            name,
            rec["image_dim_after"][0], rec["image_dim_after"][1],
            rec["image_bytes_after"], rec["saved_pct_from_pre_ladder"],
            100.0 * surface["frac_len_within_2pct_of_1"],
            surface["mean_z"], surface["std_rgb"][0],
            rec["texture_refs"], rec["dangling_texture_refs"],
        )
    )
