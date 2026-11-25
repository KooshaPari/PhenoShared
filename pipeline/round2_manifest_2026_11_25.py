"""round2_manifest_2026_11_25.py -- build the metric manifests for ROUND 2.

Experiment 1: one manifest row per measured meshoptimizer level, with the assembled
triangle count and the exported GLB path, read from exp1_meshopt.json.
Experiment 2: one manifest row per (voxel rung, normal variant) that was rendered,
with the shipped triangle count and the render prefix.

Writes out/t72b/round2/exp1_manifest.json and out/t72b/round2/exp2_manifest.json.
"""
import json
import os

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
EXP = os.path.join(ROOT, "out", "t72b", "round2")


def exp1():
    with open(os.path.join(EXP, "meshopt", "exp1_meshopt.json"), encoding="utf-8") as f:
        r = json.load(f)
    man = []
    for key, v in r["levels"].items():
        if "export" in v and v.get("tris"):
            man.append({"key": key, "prefix": "T72B_" + key, "tris": v["tris"],
                        "path": v["export"]["glb"],
                        "note": "gltfpack -si mode %s, barrel budget %d"
                                % (v["mode"], v["barrel"]["budget"])})
    man.sort(key=lambda m: (m["key"].split("_")[1], -int(m["key"].split("_")[2])))
    with open(os.path.join(EXP, "exp1_manifest.json"), "w", encoding="utf-8") as f:
        json.dump(man, f, indent=1)
    for m in man:
        print(m["key"], m["tris"], m["path"])
    return man


def exp2():
    with open(os.path.join(EXP, "normals", "exp2_normals.json"), encoding="utf-8") as f:
        r = json.load(f)
    man = []
    for T, rec in r["levels"].items():
        for variant, info in rec.get("variants", {}).items():
            if "renders" not in info:
                continue
            man.append({"key": "VOX_%s_%s" % (T, variant),
                        "prefix": "T72B_VOX_%s_%s" % (T, variant),
                        "tris": info.get("tris_after", info.get("tris_before")),
                        "path": info.get("export", "shipped: " + rec["shipped_glb"])})
    man.sort(key=lambda m: (-int(m["key"].split("_")[1]), m["key"]))
    with open(os.path.join(EXP, "exp2_manifest.json"), "w", encoding="utf-8") as f:
        json.dump(man, f, indent=1)
    for m in man:
        print(m["key"], m["tris"])
    return man


if __name__ == "__main__":
    exp1()
    if os.path.exists(os.path.join(EXP, "normals", "exp2_normals.json")):
        exp2()
