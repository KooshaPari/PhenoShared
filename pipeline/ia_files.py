"""List model files (stl/obj/glb/ply) for archive.org items."""
import json, sys, urllib.request, urllib.parse

MODEL_EXT = (".stl", ".obj", ".glb", ".gltf", ".ply", ".fbx", ".blend", ".zip", ".3mf")


def meta(ident):
    url = f"https://archive.org/metadata/{ident}"
    for _ in range(3):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "asset-scout/1.0"}), timeout=60))
        except Exception as e:
            print("  retry meta", ident, e)
    return {}


ids = sys.argv[1:]
for ident in ids:
    d = meta(ident)
    md = d.get("metadata", {})
    print(f"== {ident} | {md.get('title')} | {md.get('licenseurl')}")
    files = [f for f in d.get("files", []) if f.get("name", "").lower().endswith(MODEL_EXT)]
    files.sort(key=lambda f: -int(f.get("size") or 0))
    tot = 0
    for f in files[:12]:
        sz = int(f.get("size") or 0)
        tot += sz
        print(f"   {sz/1e6:8.2f} MB  {f['name']}")
    print(f"   -> {len(files)} model files, top12 sum {tot/1e6:.1f} MB")
