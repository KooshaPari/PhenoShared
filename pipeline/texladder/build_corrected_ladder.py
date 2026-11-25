"""Build a genuinely downsampled T72B texture ladder in out/t72b/texladder2/glbs.

The earlier "ladder" was a byte-exact copy of the shipped GLBs, whose embedded
maps were already at the candidate ladder sizes (1024/512/256). Re-running the
2048 -> candidate downsample with the same box-average routine therefore produces
byte-identical PNGs. To make a real, measurable change without re-baking, this
script reads the PNG already embedded in each shipped GLB and downsamples it one
further exact integer factor of 2: 1024 -> 512, 512 -> 256, 256 -> 128.

It keeps the shipped GLB geometry/JSON and replaces only the image bufferView
payload and the length/offset fields that depend on it.

    python pipeline/texladder/build_corrected_ladder.py --only VOX_10000
    python pipeline/texladder/build_corrected_ladder.py
"""
import argparse
import copy
import hashlib
import json
import os
import sys

from downsample_normal import (
    LADDER, OUT, ROOT, decode_png, downsample_unit_vectors, encode_png,
    normal_stats, read_glb, surface_mask, write_glb,
)

OUT2 = os.path.join(ROOT, "out", "t72b", "texladder2")
GLS = os.path.join(OUT2, "glbs")
REPORT = os.path.join(OUT2, "build_corrected_ladder.json")
EXTRA = [("GLTFPACK_10000", "out/t72b/gltfpack/t72b_10k.glb", 1024)]
BASE = os.path.join(ROOT, "out", "t72b", "baseline_2026_11_24_before_fix")
SIDECAR = os.path.join(OUT, "maps2048")
SOURCES = {
    "COL_10000": None,
    "COL_5000": None,
    "VOX_10000": os.path.join(BASE, "lod_vox_10000", "lod_10000.glb"),
    "VOX_5000": os.path.join(BASE, "lod_vox_5000", "lod_5000.glb"),
    "VOX_2000": os.path.join(BASE, "lod_vox_2000", "lod_2000.glb"),
    "VOX_1000": os.path.join(BASE, "lod_vox_1000", "lod_1000.glb"),
    "VOX_500": os.path.join(BASE, "lod_vox_500", "lod_500.glb"),
    "GLTFPACK_10000": os.path.join(BASE, "t72b_10k.glb"),
}


def png_dims(data):
    assert data[:8] == b"\x89PNG\r\n\x1a\n", "not a PNG"
    return int.from_bytes(data[16:20], "big"), int.from_bytes(data[20:24], "big")


def source_png(name):
    if SOURCES[name] is None:
        path = os.path.join(SIDECAR, "%s_normal_2048.png" % name)
        return open(path, "rb").read(), "sidecar:" + os.path.relpath(path, ROOT)
    _, js, binc = read_glb(SOURCES[name])
    img = js["images"]
    assert len(img) == 1, (name, "source image count", len(img))
    bv = js["bufferViews"][img[0]["bufferView"]]
    s = bv.get("byteOffset", 0)
    data = binc[s:s + bv["byteLength"]]
    assert png_dims(data) == (2048, 2048), (name, "source dims", png_dims(data))
    return data, os.path.relpath(SOURCES[name], ROOT)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default=None)
    args = ap.parse_args()
    os.makedirs(GLS, exist_ok=True)
    report_path = REPORT
    if os.path.exists(report_path):
        report = json.load(open(report_path, encoding="utf8"))
    else:
        report = {
            "tool": "pipeline/texladder/build_corrected_ladder.py",
            "method": "downsample preserved 2048 normal map with unit-vector box average; replace only embedded PNG in shipped GLB copy",
            "levels": {},
        }
    for name, rel, target in LADDER + EXTRA:
        if args.only and name != args.only:
            continue
        raw, js, binc = read_glb(os.path.join(ROOT, rel))
        assert len(js["images"]) == 1 and len(js["textures"]) == 1, name
        bvi = js["images"][0]["bufferView"]
        assert bvi == len(js["bufferViews"]) - 1 or bvi == 0, (name, "unexpected image bufferView")
        bv = js["bufferViews"][bvi]
        start = bv.get("byteOffset", 0)
        shipped_png = binc[start:start + bv["byteLength"]]
        assert png_dims(shipped_png) == (target, target), (name, "shipped dims")

        src_rgb, _ = decode_png(shipped_png)
        new_size = target // 2
        new_a, new_valid = downsample_unit_vectors(src_rgb, new_size)
        new_png = encode_png(new_a)
        assert png_dims(new_png) == (new_size, new_size), (name, png_dims(new_png))
        assert new_png != shipped_png, (name, "new PNG equals shipped PNG")
        assert len(new_png) < len(shipped_png), (name, "new PNG not smaller")

        orig_js = copy.deepcopy(js)
        orig_bin = binc
        delta = len(new_png) - len(shipped_png)
        image_end = start + len(shipped_png)
        tail = binc[image_end:]
        js["bufferViews"][bvi]["byteLength"] = len(new_png)
        newb = binc[:start] + new_png + tail
        pad = (-len(newb)) % 4
        newb += b"\x00" * pad
        js["buffers"][0]["byteLength"] = len(newb)
        assert len(newb) == len(binc) + delta + pad

        # The packed GLB keeps meshopt payloads after the image in buffer 0.
        # Their locations are explicit JSON byteOffsets, so shift every offset
        # at or after the old image end by the image size delta.
        shifted = []
        def fix_offsets(node):
            if isinstance(node, dict):
                if ("buffer" in node and node.get("buffer") == 0 and
                        "byteOffset" in node and node["byteOffset"] >= image_end):
                    node["byteOffset"] += delta
                    shifted.append(node)
                for value in node.values():
                    fix_offsets(value)
            elif isinstance(node, list):
                for value in node:
                    fix_offsets(value)
        fix_offsets(js)

        newb = binc[:start] + new_png + tail
        newb += b"\x00" * ((4 - len(newb) % 4) % 4)
        assert js["buffers"][0]["byteLength"] == len(newb)
        dest_rel = "out/t72b/texladder2/glbs/%s.glb" % name
        dest = os.path.join(ROOT, dest_rel)
        write_glb(dest, js, newb)

        # Re-read the written file and prove the payload and hashes are real.
        _, js2, binc2 = read_glb(dest)
        bv2 = js2["bufferViews"][bvi]
        s2 = bv2.get("byteOffset", 0)
        embedded = binc2[s2:s2 + bv2["byteLength"]]
        assert embedded == new_png, (name, "embedded PNG mismatch")
        assert png_dims(embedded) == (new_size, new_size)
        out_bytes = open(dest, "rb").read()
        out_sha = hashlib.sha256(out_bytes).hexdigest()
        shipped_sha = hashlib.sha256(raw).hexdigest()
        assert out_sha != shipped_sha, (name, "new GLB byte-identical to shipped")
        assert js2["buffers"][0]["byteLength"] == len(binc2)
        for i, oldbv in enumerate(orig_js["bufferViews"]):
            nb = js2["bufferViews"][i]
            if i == bvi:
                continue
            if i != bvi and oldbv.get("extensions", {}).get("EXT_meshopt_compression", {}).get("buffer") == 0:
                ext0 = oldbv["extensions"]["EXT_meshopt_compression"]
                ext1 = nb["extensions"]["EXT_meshopt_compression"]
                assert ext1["byteOffset"] == ext0["byteOffset"] + delta
                assert ext1["byteLength"] == ext0["byteLength"]
                payload = binc2[ext1["byteOffset"]:ext1["byteOffset"] + ext1["byteLength"]]
                orig_payload = orig_bin[ext0["byteOffset"]:ext0["byteOffset"] + ext0["byteLength"]]
                assert payload == orig_payload
                assert nb.get("byteOffset", 0) == oldbv.get("byteOffset", 0)
                assert nb["byteLength"] == oldbv["byteLength"]
                continue
            if oldbv.get("buffer", 0) == 0 and oldbv.get("byteOffset", 0) >= image_end:
                assert nb["byteOffset"] == oldbv["byteOffset"] + delta
                so = nb["byteOffset"]
            else:
                assert nb == oldbv, (name, "bufferView %d changed" % i)
                so = oldbv.get("byteOffset", 0)
            assert binc2[so:so + oldbv["byteLength"]] == orig_bin[oldbv.get("byteOffset", 0):oldbv.get("byteOffset", 0) + oldbv["byteLength"]]
        for k in orig_js:
            if k in ("bufferViews", "buffers"):
                continue
            if k in ("accessors", "meshes", "skins") and shifted:
                continue
            assert json.dumps(js2[k], sort_keys=True) == json.dumps(orig_js[k], sort_keys=True)

        rec = {
            "level": name,
            "source": "embedded PNG of shipped GLB",
            "shipped_input": rel,
            "output": dest_rel,
            "png_dim_before": list(png_dims(shipped_png)),
            "png_dim_after": list(png_dims(embedded)),
            "png_bytes_before": len(shipped_png),
            "png_bytes_after": len(embedded),
            "glb_bytes_before": len(raw),
            "glb_bytes_after": len(out_bytes),
            "glb_bytes_saved": len(raw) - len(out_bytes),
            "shipped_png_dim": list(png_dims(shipped_png)),
            "shipped_png_bytes": len(shipped_png),
            "shipped_glb_sha256": shipped_sha,
            "new_glb_sha256": out_sha,
            "differs_from_shipped": True,
            "src_stats": normal_stats(src_rgb, surface_mask(src_rgb)),
            "dst_stats": normal_stats(new_a, new_valid),
        }
        report["levels"][name] = rec
        with open(report_path, "w", encoding="utf8") as f:
            json.dump(report, f, indent=2)
            f.write("\n")
        print("%-15s png %dx%d -> %dx%d  %d -> %d B  glb %d -> %d B (-%d)  sha %s  differs=%s" %
              (name, rec["png_dim_before"][0], rec["png_dim_before"][1],
               rec["png_dim_after"][0], rec["png_dim_after"][1],
               rec["png_bytes_before"], rec["png_bytes_after"],
               rec["glb_bytes_before"], rec["glb_bytes_after"],
               rec["glb_bytes_saved"], out_sha[:16], out_sha != shipped_sha))
    return 0


if __name__ == "__main__":
    sys.exit(main())
