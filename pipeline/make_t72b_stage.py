import json, os

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
OUT = os.path.join(ROOT, "out", "t72b")


def load(p):
    with open(p) as f:
        return json.load(f)


p10 = load(os.path.join(OUT, "pipeline.json"))
pv = load(os.path.join(OUT, "pipeline_voxel.json"))
high_tris = pv["high_tris"]
renders = {
    "HIGH": [os.path.join(OUT, "renders", "HIGH_34front.png"),
             os.path.join(OUT, "renders", "HIGH_side.png"),
             os.path.join(OUT, "renders", "HIGH_rear.png")],
}
for T in [10000, 5000, 2000, 1000, 500]:
    renders["LOD_%d" % T] = [
        os.path.join(OUT, "renders", "T72B_%d_34front.png" % T) if T == 10000 else
        os.path.join(OUT, "renders", "T72B_VOX_%d_34front.png" % T),
        os.path.join(OUT, "renders", "T72B_%d_side.png" % T) if T == 10000 else
        os.path.join(OUT, "renders", "T72B_VOX_%d_side.png" % T),
        os.path.join(OUT, "renders", "T72B_%d_rear.png" % T) if T == 10000 else
        os.path.join(OUT, "renders", "T72B_VOX_%d_rear.png" % T),
    ]

lod = {}
e = p10["lod"]["10000"]
lod["10000"] = {
    "tris": e["tris"], "verts": e["verts"], "tex_size": 2048,
    "reduction_ratio": e["tris"] / high_tris,
    "reduction_pct": round(100.0 * (1 - e["tris"] / high_tris), 4),
    "uv": e["uv"], "bakes": [e["bake"]], "export": e["export"],
}
for T, e in pv["lod"].items():
    lod[T] = {
        "tris": e["tris"], "verts": e["verts"], "tex_size": 2048,
        "reduction_ratio": e["tris"] / high_tris,
        "reduction_pct": round(100.0 * (1 - e["tris"] / high_tris), 4),
        "uv": e["uv"], "bakes": [e["bake"]], "export": e["export"],
    }

stage = {
    "tag": "t72b",
    "blender": "5.3",
    "input": "assets/sketchfab/t72b_tank_only.glb",
    "source": "Sketchfab Destroyed Russian tank T-72b by 3dtomchuk, CC-BY",
    "high": {"tris": high_tris, "verts": 912139},
    "views": ["34front", "side", "rear"],
    "renders": renders,
    "lod": lod,
    "errors": [],
}
with open(os.path.join(OUT, "dlod_stage.json"), "w") as f:
    json.dump(stage, f, indent=1)
print("WROTE", os.path.join(OUT, "dlod_stage.json"))
