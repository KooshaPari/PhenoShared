"""round2_recount_2026_11_25.py -- recount every ROUND 2 GLB with the calibrated counter.

The calibrated counter is blender_count_all.py: it imports each GLB into a fresh
Blender scene, evaluates the depsgraph (modifiers applied, instances realised),
and reports the triangle count Blender would actually draw, split into
tris_drawn (instanced) and unique_tris (de-duplicated). That is the number every
T72B table uses, so it is the number this recount must reproduce.

This driver exists because the previous count log was produced from an earlier
manifest and has no line for the four AUTO180 variants. It enumerates the GLBs
from the files on disk, not from a hand-written list, so nothing can be missed,
and writes a separate log that the report cites.

Usage:
  python pipeline\\round2_recount_2026_11_25.py
"""
import glob
import json
import os
import subprocess
import sys

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
EXP = os.path.join(ROOT, "out", "t72b", "round2")
BLENDER = r"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"
COUNTER = os.path.join(ROOT, "blender_count_all.py")
LOG = os.path.join(ROOT, "logs", "round2_counts_verify.txt")


def targets():
    out = []
    out += sorted(glob.glob(os.path.join(EXP, "meshopt", "lod_*", "*.glb")))
    out += sorted(glob.glob(os.path.join(EXP, "normals", "glb", "*.glb")))
    return out


def main():
    files = targets()
    if not files:
        print("no GLBs found", file=sys.stderr)
        return 2
    rel = [os.path.relpath(p, ROOT) for p in files]
    print("recounting %d GLBs" % len(rel))
    cmd = [BLENDER, "-b", "--factory-startup", "-P", COUNTER, "--"] + files
    with open(LOG, "w", encoding="utf-8", errors="replace") as fh:
        rc = subprocess.call(cmd, stdout=fh, stderr=subprocess.STDOUT)
    print("blender rc=%d, log=%s" % (rc, os.path.relpath(LOG, ROOT)))

    counts = {}
    with open(LOG, encoding="utf-8", errors="replace") as fh:
        for line in fh:
            if not line.startswith("RESULT\t"):
                continue
            parts = line.rstrip("\n").split("\t")
            rec = {}
            for kv in parts[2:]:
                if "=" in kv:
                    k, v = kv.split("=", 1)
                    rec[k] = int(v) if v.isdigit() else v
            # the counter echoes the path it was given; normalise to the repo-relative
            # form the manifests use
            counts[os.path.relpath(os.path.abspath(parts[1]), ROOT)] = rec

    # cross-check against what each experiment recorded for the same file
    problems = []
    for man in ("exp1_manifest.json", "exp2_manifest.json"):
        p = os.path.join(EXP, man)
        if not os.path.exists(p):
            continue
        with open(p, encoding="utf-8") as fh:
            for m in json.load(fh):
                if m["path"].startswith("shipped: "):
                    continue
                c = counts.get(m["path"])
                if c is None:
                    problems.append("%s: no recount line for %s"
                                    % (m["key"], m["path"]))
                elif c["unique_tris"] != m["tris"]:
                    problems.append("%s: manifest %d != recount %d (%s)"
                                    % (m["key"], m["tris"], c["unique_tris"],
                                       m["path"]))

    print("recounted %d files" % len(counts))
    for k in sorted(counts):
        c = counts[k]
        print("%6d drawn %6d unique  %s" % (c["tris_drawn"], c["unique_tris"], k))
    if problems:
        print("MISMATCHES:")
        for p in problems:
            print("  " + p)
        return 1
    print("all manifest counts agree with the recount")
    return 0


if __name__ == "__main__":
    sys.exit(main())
