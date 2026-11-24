"""verify_baseline_2026_11_24.py -- check the before-fix archive is complete
and byte-identical to what it copied from."""
import hashlib
import json
import os

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
PAIRS = []


def add(src, dst):
    PAIRS.append((os.path.join(ROOT, src), os.path.join(ROOT, dst)))


for name in os.listdir(os.path.join(ROOT, "out", "t72b", "renders")):
    if name.endswith(".png"):
        add(os.path.join("out", "t72b", "renders", name),
            os.path.join("out", "t72b", "baseline_2026_11_24_before_fix", "renders", name))
for d, f in (("lod_vox_500", "lod_500.glb"), ("lod_vox_1000", "lod_1000.glb"),
             ("lod_vox_2000", "lod_2000.glb"), ("lod_vox_5000", "lod_5000.glb"),
             ("lod_vox_10000", "lod_10000.glb")):
    add(os.path.join("out", "t72b", d, f),
        os.path.join("out", "t72b", "baseline_2026_11_24_before_fix", d, f))
add(os.path.join("out", "t72b", "gltfpack", "t72b_10k.glb"),
    os.path.join("out", "t72b", "baseline_2026_11_24_before_fix", "t72b_10k.glb"))
add("metrics.json", os.path.join("out", "t72b", "baseline_2026_11_24_before_fix",
                                 "metrics_before_fix.json"))


def sha(p):
    h = hashlib.sha256()
    with open(p, "rb") as fh:
        for b in iter(lambda: fh.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


ok = missing = mismatch = 0
total = 0
for s, d in PAIRS:
    if not os.path.exists(s):
        missing += 1
        print("MISSING SOURCE", s)
        continue
    if not os.path.exists(d):
        missing += 1
        print("MISSING COPY  ", d)
        continue
    total += os.path.getsize(s)
    if sha(s) == sha(d) and os.path.getsize(s) == os.path.getsize(d):
        ok += 1
    else:
        mismatch += 1
        print("MISMATCH", d)
print(json.dumps({"pairs": len(PAIRS), "sha256_equal": ok, "missing": missing,
                  "mismatch": mismatch, "total_mb": round(total / 1e6, 1)}, indent=1))
