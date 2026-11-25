"""round2_hash_2026_11_25.py -- SHA-256 manifest for ROUND 2.

Records, in one file:
  * the SHIPPED levels and metric record, so it is provable that this round did not
    modify them (they are the "before" side of the comparison);
  * every artifact this round produced (GLBs, renders, JSON, scripts).

Writes QUALITY_ROUND2_HASHES.txt (human) and out/t72b/round2/hashes.json (machine).
"""
import hashlib
import json
import os

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
EXP = os.path.join(ROOT, "out", "t72b", "round2")

SHIPPED = [
    r"out\t72b\lod_10000\lod_10000.glb",
    r"out\t72b\lod_col_5000\lod_5000.glb",
    r"out\t72b\lod_vox_10000\lod_10000.glb",
    r"out\t72b\lod_vox_5000\lod_5000.glb",
    r"out\t72b\lod_vox_2000\lod_2000.glb",
    r"out\t72b\lod_vox_1000\lod_1000.glb",
    r"out\t72b\lod_vox_500\lod_500.glb",
    r"metrics_after_fix_2026_11_24.json",
    r"out\t72b\renders\HIGH_34front.png",
    r"out\t72b\renders\T72B_VOX_10000_34front.png",
]
NEW_DIRS = [
    r"out\t72b\round2\meshopt",
    r"out\t72b\round2\normals\glb",
    r"out\t72b\round2\normals\renders",
    r"out\t72b\round2\renders",
]
NEW_FILES = [
    r"out\t72b\round2\exp1_manifest.json",
    r"out\t72b\round2\exp2_manifest.json",
    r"out\t72b\round2\metrics_round2_exp1.json",
    r"out\t72b\round2\metrics_round2_exp2.json",
    r"out\t72b\round2\probe_dihedral.json",
    r"out\t72b\round2\probe_normal_delta.json",
    r"pipeline\round2_exp1_meshopt_2026_11_25.py",
    r"pipeline\round2_exp2_normals_2026_11_25.py",
    r"pipeline\metrics_round2_2026_11_25.py",
    r"pipeline\round2_manifest_2026_11_25.py",
    r"pipeline\round2_tables_2026_11_25.py",
    r"pipeline\round2_probe_2026_11_25.py",
    r"pipeline\round2_probe_dihedral_2026_11_25.py",
    r"logs\round2_exp1.txt",
    r"logs\round2_exp2.txt",
    r"logs\round2_counts_exp1.txt",
    r"logs\round2_counts_exp2.txt",
    r"logs\round2_probe_dihedral.txt",
]
SKIP_EXT = {".fbx"}
SKIP_NAME_SUFFIX = ("_normal.png",)   # byte-identical to the GLB-embedded image
SKIP_DIRS = ("src",)                  # regenerable simplifier inputs (23 MB)


def sha(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def collect(rel):
    p = os.path.join(ROOT, rel)
    if os.path.isfile(p):
        return [rel]
    out = []
    for dirpath, dirnames, filenames in os.walk(p):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for f in sorted(filenames):
            if os.path.splitext(f)[1].lower() in SKIP_EXT:
                continue
            if f.endswith(SKIP_NAME_SUFFIX):
                continue
            out.append(os.path.relpath(os.path.join(dirpath, f), ROOT))
    return sorted(out)


rows = []
for rel in SHIPPED:
    p = os.path.join(ROOT, rel)
    if os.path.exists(p):
        rows.append(("shipped", rel, os.path.getsize(p), sha(p)))
for rel in NEW_DIRS:
    for f in collect(rel):
        p = os.path.join(ROOT, f)
        rows.append(("new", f, os.path.getsize(p), sha(p)))
for rel in NEW_FILES:
    p = os.path.join(ROOT, rel)
    if os.path.exists(p):
        rows.append(("new", rel, os.path.getsize(p), sha(p)))

lines = ["# ROUND 2 SHA-256 manifest -- %d files" % len(rows),
         "# 'shipped' rows are the 2026-11-24 artifacts this round compared against and",
         "# did not modify; 'new' rows are everything ROUND 2 produced.",
         "# skipped by design: *.fbx (Blender duplicate of the GLB), tex/*_normal.png",
         "# (byte-identical to the GLB-embedded image), meshopt/src/ (regenerable).", ""]
for kind, rel, size, h in rows:
    lines.append("%s  %10d  %s  %s" % (h, size, kind, rel))
txt = "\n".join(lines) + "\n"
with open(os.path.join(ROOT, "QUALITY_ROUND2_HASHES.txt"), "w", encoding="utf-8") as f:
    f.write(txt)
with open(os.path.join(EXP, "hashes.json"), "w", encoding="utf-8") as f:
    json.dump([{"kind": k, "path": r, "bytes": s, "sha256": h}
               for k, r, s, h in rows], f, indent=1)
print(txt)
print("hashed %d files" % len(rows))
