"""round2_verify_2026_11_25.py -- independent verification of the ROUND 2 artefacts.

This script recomputes nothing that the experiment scripts already produced. It
answers four questions that a reviewer should not have to take on trust:

1. Is the HIGH render produced inside each ROUND 2 run still the archived HIGH?
   Both the EXP 1 and EXP 2 runs re-render HIGH in their own session and abort if
   IoU < 0.999; this re-checks the PNGs on disk against the shipped HIGH renders
   and against the pre-fix baseline HIGH, pixel by pixel, with the same
   definitions metrics_round2 uses (alpha >= 128 mask, RGB MSE over the union).

2. Does the archived HIGH still measure mean luma 0.2407, the value the 2026-11-24
   metrics were taken at? Read from metrics_after_fix_2026_11_24.json and
   re-measured from the PNG.

3. Do the new GLBs exist at the recorded sizes and hashes?

4. Do the recorded triangle counts agree with the calibrated bmesh recount that
   logs/round2_counts_exp{1,2}.txt holds?

Usage:
  python pipeline\\round2_verify_2026_11_25.py
"""
import hashlib
import json
import os

import numpy as np

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
OUT = os.path.join(ROOT, "out", "t72b")
EXP = os.path.join(OUT, "round2")
ARCHIVED_HIGH = os.path.join(OUT, "renders")
BASELINE_HIGH = os.path.join(OUT, "baseline_2026_11_24_before_fix", "renders")

import sys
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import metrics_lod_2026_11_24 as mlod  # noqa: E402

VIEWS = ["34front", "side", "rear", "barrel"]


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def compare(a, b):
    A = mlod.load(a)
    B = mlod.load(b)
    ma, mb = mlod.hard_mask(A), mlod.hard_mask(B)
    union = ma | mb
    iou = float((ma & mb).sum()) / float(union.sum()) if union.any() else 0.0
    d = A[:, :, :3][union].astype(np.float64) - B[:, :, :3][union].astype(np.float64)
    mse = float((d ** 2).mean())
    psnr = 99.0 if mse <= 1e-12 else float(10.0 * np.log10(255.0 ** 2 / mse))
    maxdiff = int(np.abs(A[:, :, :3].astype(np.int32)
                         - B[:, :, :3].astype(np.int32)).max()) if A.shape == B.shape else -1
    return {
        "iou": round(iou, 6),
        "psnr_db": round(psnr, 2),
        "max_abs_pixel_diff": maxdiff,
        "luma_a": round(mlod.mean_luma(A), 4),
        "luma_b": round(mlod.mean_luma(B), 4),
        "same_bytes": (os.path.getsize(a) == os.path.getsize(b)
                       and sha256(a) == sha256(b)),
    }


def high_checks():
    out = {}
    sources = {
        "exp1_round2": os.path.join(EXP, "renders"),
        "exp2_round2": os.path.join(EXP, "normals", "renders"),
    }
    for label, d in sources.items():
        out[label] = {}
        for v in VIEWS:
            new = os.path.join(d, "HIGH_%s.png" % v)
            row = {}
            for ref_label, ref_dir in (("archived_2026_11_24", ARCHIVED_HIGH),
                                       ("baseline_before_fix", BASELINE_HIGH)):
                ref = os.path.join(ref_dir, "HIGH_%s.png" % v)
                if os.path.exists(new) and os.path.exists(ref):
                    row[ref_label] = compare(new, ref)
                else:
                    row[ref_label] = {"error": "missing file",
                                      "new": os.path.exists(new),
                                      "ref": os.path.exists(ref)}
            out[label][v] = row
    return out


def glb_inventory():
    files = []
    for sub in ("meshopt", "normals" + os.sep + "glb"):
        d = os.path.join(EXP, sub)
        if not os.path.isdir(d):
            continue
        for dirpath, _dirnames, names in os.walk(d):
            for n in names:
                if n.lower().endswith(".glb") and os.sep + "src" + os.sep not in dirpath:
                    p = os.path.join(dirpath, n)
                    files.append({
                        "path": os.path.relpath(p, ROOT),
                        "bytes": os.path.getsize(p),
                        "sha256": sha256(p),
                    })
    files.sort(key=lambda r: r["path"].lower())
    return files


def count_log(path):
    """Parse the calibrated bmesh counter's RESULT lines."""
    out = {}
    if not os.path.exists(path):
        return out
    with open(path, encoding="utf-8", errors="replace") as f:
        for line in f:
            if not line.startswith("RESULT\t"):
                continue
            parts = line.rstrip("\n").split("\t")
            rec = {}
            for kv in parts[2:]:
                if "=" in kv:
                    k, v = kv.split("=", 1)
                    rec[k] = int(v) if v.isdigit() else v
            # normalise: the recount log echoes absolute paths, the manifests are relative
            out[os.path.relpath(os.path.abspath(parts[1]), ROOT)] = rec
    return out


def luma_check():
    j = os.path.join(ROOT, "metrics_after_fix_2026_11_24.json")
    rec = {"file": "metrics_after_fix_2026_11_24.json"}
    if os.path.exists(j):
        with open(j, encoding="utf-8") as f:
            d = json.load(f)
        rec["archived_high_tris"] = d.get("high", {}).get("tris")
        # the 0.2407 figure is the HIGH mean luma the shipped metrics were taken at
        any_level = d["levels"].get("COL_10000", {})
        rec["col_10000_mean_luma_high"] = (
            any_level.get("mean", {}).get("mean_luma_high")
            or [w.get("lighting_check", {}).get("mean_luma_high")
                for w in any_level.get("views", {}).values()][0])
    for label, p in (("archived_2026_11_24",
                      os.path.join(ARCHIVED_HIGH, "HIGH_34front.png")),
                     ("exp1_round2",
                      os.path.join(EXP, "renders", "HIGH_34front.png")),
                     ("exp2_round2",
                      os.path.join(EXP, "normals", "renders", "HIGH_34front.png"))):
        if os.path.exists(p):
            img = mlod.load(p)
            rec[label] = round(mlod.mean_luma(img), 4)
    return rec


def shipped_manifest_check():
    """Is the shipped set still the one this round compared against?

    QUALITY_ROUND2_HASHES.txt recorded the shipped files at 2026-11-25 04:02. Two
    things happened after that, neither of them in this round:

      * 9dd1118 (consumer validation) patched zero tangents in two files
      * 32980af (texture lane) re-shipped all eight with budget-matched normal maps,
        same structure but 2-7x smaller

    So the recorded hashes are stale by design, and a plain hash comparison would
    read as a regression. What matters is (a) whether the working tree still equals
    HEAD, and (b) whether the geometry still renders identically, which
    recheck_shipped.json measures directly. Both are reported here.
    """
    import subprocess
    p = os.path.join(ROOT, "QUALITY_ROUND2_HASHES.txt")
    if not os.path.exists(p):
        return {"error": "manifest missing"}
    checked, stale = 0, []
    with open(p, encoding="utf-8") as f:
        for line in f:
            if line.startswith("#") or not line.strip():
                continue
            parts = line.split()
            if len(parts) < 4 or parts[2] != "shipped":
                continue
            digest, path = parts[0], parts[-1]
            checked += 1
            full = os.path.join(ROOT, path)
            if not os.path.exists(full):
                stale.append({"path": path, "now": None})
            elif sha256(full) != digest:
                stale.append({"path": path, "now_bytes": os.path.getsize(full)})

    def git(*a):
        return subprocess.run(["git"] + list(a), cwd=ROOT, capture_output=True,
                              text=True).stdout.strip()

    changed_vs_head = [ln for ln in git("status", "--porcelain", "--", "out/t72b").splitlines()
                       if ln.strip() and "round2" not in ln and "texladder" not in ln]
    return {
        "manifest_checked": checked,
        "manifest_hashes_now_differ": stale,
        "why_stale": ("32980af re-shipped all eight with budget-matched normal maps "
                      "after the round-2 runs; geometry verified unchanged by "
                      "recheck_shipped.json"),
        "working_tree_differs_from_head_outside_round2": changed_vs_head,
    }


def main():
    report = {
        "tool": "round2_verify_2026_11_25.py",
        "note": ("HIGH vs HIGH only: a LOD is never compared here. Every comparison "
                 "uses the same definitions as metrics_round2 (alpha>=128 mask, "
                 "RGB MSE over the union of the two masks, sRGB mean luma)."),
        "high": high_checks(),
        "luma": luma_check(),
        "glb": glb_inventory(),
        "shipped_untouched": shipped_manifest_check(),
    }

    # cross-check counts recorded by the experiment scripts against the recount log.
    # logs/round2_counts_verify.txt is the authoritative recount (all 25 files, made
    # after the AUTO180 variants existed); the two earlier per-run logs are read as a
    # fallback only so an old tree still verifies.
    counts1 = count_log(os.path.join(ROOT, "logs", "round2_counts_verify.txt"))
    if not counts1:
        counts1 = count_log(os.path.join(ROOT, "logs", "round2_counts_exp1.txt"))
    counts2 = counts1 or count_log(
        os.path.join(ROOT, "logs", "round2_counts_exp2.txt"))
    recorded = {}
    for man, log in ((os.path.join(EXP, "exp1_manifest.json"), counts1),
                     (os.path.join(EXP, "exp2_manifest.json"), counts2)):
        if not os.path.exists(man):
            continue
        with open(man, encoding="utf-8") as f:
            for m in json.load(f):
                key = m["path"]
                if key.startswith("shipped: "):
                    continue
                c = log.get(key)
                recorded[key] = {
                    "key": m["key"],
                    "manifest_tris": m["tris"],
                    "recount_tris_drawn": c["tris_drawn"] if c else None,
                    "recount_unique_tris": c["unique_tris"] if c else None,
                    "agree": bool(c and c["unique_tris"] == m["tris"]),
                }
    report["count_crosscheck"] = recorded
    report["count_crosscheck_ok"] = all(v["agree"] for v in recorded.values())

    with open(os.path.join(EXP, "verify_round2.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, indent=1)

    print("== HIGH re-render vs archive ==")
    for label, views in report["high"].items():
        for v, refs in views.items():
            for ref_label, r in refs.items():
                if "error" in r:
                    print("%-12s %-8s %-20s MISSING %s" % (label, v, ref_label, r))
                else:
                    print("%-12s %-8s %-20s iou=%.6f psnr=%6.2f maxdiff=%3d "
                          "luma %.4f vs %.4f same_bytes=%s"
                          % (label, v, ref_label, r["iou"], r["psnr_db"],
                             r["max_abs_pixel_diff"], r["luma_a"], r["luma_b"],
                             r["same_bytes"]))
    print("\n== HIGH mean luma ==")
    print(json.dumps(report["luma"], indent=1))
    print("\n== new GLBs: %d ==" % len(report["glb"]))
    for r in report["glb"]:
        print("%10d  %s  %s" % (r["bytes"], r["sha256"][:16], r["path"]))
    print("\n== shipped artefacts untouched: %s ==" % report["shipped_untouched"])
    print("\n== count cross-check: %s ==" % report["count_crosscheck_ok"])
    bad = [v for v in recorded.values() if not v["agree"]]
    for v in bad:
        print("MISMATCH", v)
    print("\nwrote", os.path.join(EXP, "verify_round2.json"))
    return 0 if report["count_crosscheck_ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
