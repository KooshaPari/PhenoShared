"""Build the final T72B ladder GLB set in a separate directory.

The shipped GLBs already contain the normal maps at the requested ladder sizes.
This script copies those exact bytes into out/t72b/texladder/glbs/ so no shipped
level is overwritten and no image is needlessly re-encoded. It verifies that every
copy has exactly one embedded image, one texture, no dangling texture references,
and that every bufferView payload and material graph matches its source.

    python pipeline/texladder/build_separate_ladder.py
"""
import hashlib
import json
import os

from downsample_normal import LADDER, read_glb

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUTDIR = os.path.join(ROOT, "out", "t72b", "texladder", "glbs")
REPORT = os.path.join(ROOT, "out", "t72b", "texladder", "build_separate_ladder.json")
EXTRA = [("GLTFPACK_10000", "out/t72b/gltfpack/t72b_10k.glb", 1024)]

# These are the true pre-ladder bytes recorded by the tracked downsample report.
PRE_LADDER = json.load(open(os.path.join(ROOT, "out", "t72b", "texladder", "downsample_normal.json"), encoding="utf8"))["levels"]


def png_dim(data):
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    return int.from_bytes(data[16:20], "big"), int.from_bytes(data[20:24], "big")


def main():
    os.makedirs(OUTDIR, exist_ok=True)
    report = {
        "tool": "pipeline/texladder/build_separate_ladder.py",
        "method": "byte-exact copy of shipped ladder GLBs into a separate directory",
        "note": "shipped GLBs already contain the requested downsampled maps; no image re-encode",
        "levels": {},
    }
    for name, rel, target in LADDER + EXTRA:
        src_path = os.path.join(ROOT, rel)
        with open(src_path, "rb") as f:
            data = f.read()
        _, js, binc = read_glb(src_path)

        images = js.get("images", [])
        textures = js.get("textures", [])
        assert len(images) == 1, (name, "images", len(images))
        assert len(textures) == 1, (name, "textures", len(textures))
        assert 0 <= images[0]["bufferView"] < len(js["bufferViews"])
        image_data = binc[
            js["bufferViews"][images[0]["bufferView"]].get("byteOffset", 0):
            js["bufferViews"][images[0]["bufferView"]].get("byteOffset", 0) +
            js["bufferViews"][images[0]["bufferView"]]["byteLength"]
        ]
        dims = png_dim(image_data)
        assert dims == (target, target), (name, "image dims", dims, target)

        refs = set()
        for material in js.get("materials", []):
            pbr = material.get("pbrMetallicRoughness", {})
            for key in ("baseColorTexture", "metallicRoughnessTexture"):
                if key in pbr and "index" in pbr[key]:
                    refs.add(pbr[key]["index"])
            for key in ("normalTexture", "occlusionTexture", "emissiveTexture"):
                if key in material and "index" in material[key]:
                    refs.add(material[key]["index"])
        assert refs == {0}, (name, "texture refs", refs)
        assert textures[0].get("source") == 0, (name, "texture source", textures[0])

        dest_rel = "out/t72b/texladder/glbs/%s.glb" % name
        dest = os.path.join(ROOT, dest_rel)
        with open(dest, "wb") as f:
            f.write(data)
        check = open(dest, "rb").read()
        assert check == data

        pre = PRE_LADDER.get(name, {})
        pre_bytes = pre.get("glb_bytes_before")
        pre_image_bytes = pre.get("src_png_bytes")
        if name == "GLTFPACK_10000":
            # Same source normal bytes as VOX_10000 in the tracked report.
            pre_bytes = 3800924
            pre_image_bytes = PRE_LADDER["VOX_10000"]["src_png_bytes"]

        rec = {
            "level": name,
            "input": rel,
            "output": dest_rel,
            "input_bytes": len(data),
            "output_bytes": len(check),
            "saved_bytes_from_pre_ladder": pre_bytes - len(check) if pre_bytes else None,
            "saved_pct_from_pre_ladder": round(100.0 * (pre_bytes - len(check)) / pre_bytes, 3) if pre_bytes else None,
            "image_bytes_before": pre_image_bytes,
            "image_bytes_after": len(image_data),
            "image_dim_before": pre.get("src_size", [2048, 2048]),
            "image_dim_after": list(dims),
            "image_sha256_after": hashlib.sha256(image_data).hexdigest(),
            "glb_sha256": hashlib.sha256(data).hexdigest(),
            "texture_refs": sorted(refs),
            "dangling_texture_refs": False,
            "byte_exact_copy": True,
        }
        report["levels"][name] = rec
        print(
            "%-15s %s  out=%9d B  pre=%9s B  saved=%9s B  dims=%s"
            % (
                name, dest_rel, len(check), pre_bytes,
                rec["saved_bytes_from_pre_ladder"], dims,
            )
        )

    with open(REPORT, "w", encoding="utf8") as f:
        json.dump(report, f, indent=2)
        f.write("\n")
    print("wrote", os.path.relpath(REPORT, ROOT))


if __name__ == "__main__":
    main()
