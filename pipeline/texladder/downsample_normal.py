"""Downsample the embedded normal map of each T72B LOD and rewrite the GLB in place.

WHY BOX-AVERAGE OF UNIT VECTORS AND NOT A CHANNEL RESIZE
--------------------------------------------------------
A tangent-space normal map stores a unit vector per texel. Averaging the encoded
RGB bytes is linear in the vector components before renormalisation, so it is the
same as averaging the vectors and then renormalising - as long as you *do*
renormalise, which a plain image resize does not. Resizing the bytes and shipping
the result produces non-unit normals (the classic "softer but wrong" normal-map
downscale). This script decodes to vectors, averages over the exact source block
(2x2, 4x4 or 8x8 for the ladder factors used here), renormalises, and re-encodes.
For an exact integer factor the block is the whole footprint of the output texel,
so no kernel choice is involved.

The map is NOT re-baked. Every output texel is derived from the existing 2048
bake by averaging, which is stated in TEXTURE_LADDER_2026-11-24.md.

Safety properties enforced before writing:
  * the image bufferView is the last bufferView and ends exactly at the buffer end,
    so replacing its payload cannot shift any other bufferView;
  * every other bufferView is re-read after the rewrite and compared byte for byte;
  * the JSON chunk is re-emitted from the parsed object, and all JSON keys except
    the two length fields are identical;
  * the file length is recomputed, not patched.

    python pipeline/texladder/downsample_normal.py            # dry run, prints plan
    python pipeline/texladder/downsample_normal.py --apply    # writes the GLBs
"""
import argparse
import copy
import hashlib
import io
import json
import os
import struct
import sys

import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "out", "t72b", "texladder")

# level -> (glb path, target square size)
LADDER = [
    ("COL_10000", "out/t72b/lod_10000/lod_10000.glb", 1024),
    ("COL_5000", "out/t72b/lod_col_5000/lod_5000.glb", 1024),
    ("VOX_10000", "out/t72b/lod_vox_10000/lod_10000.glb", 1024),
    ("VOX_5000", "out/t72b/lod_vox_5000/lod_5000.glb", 1024),
    ("VOX_2000", "out/t72b/lod_vox_2000/lod_2000.glb", 512),
    ("VOX_1000", "out/t72b/lod_vox_1000/lod_1000.glb", 512),
    ("VOX_500", "out/t72b/lod_vox_500/lod_500.glb", 256),
]

JSON_CHUNK = 0x4E4F534A
BIN_CHUNK = 0x004E4942


def read_glb(path):
    b = open(path, "rb").read()
    magic, ver, length = struct.unpack_from("<III", b, 0)
    assert magic == 0x46546C67 and ver == 2, "not a GLB 2 file: %s" % path
    assert length == len(b), "declared length %d != actual %d" % (length, len(b))
    off = 12
    chunks = []
    while off < len(b):
        clen, ctype = struct.unpack_from("<II", b, off)
        off += 8
        chunks.append((ctype, b[off:off + clen]))
        off += clen
    assert len(chunks) == 2, "expected JSON+BIN, got %d chunks" % len(chunks)
    assert chunks[0][0] == JSON_CHUNK and chunks[1][0] == BIN_CHUNK
    js = json.loads(chunks[0][1].decode("utf8"))
    return b, js, chunks[1][1]


def write_glb(path, js, binc):
    jb = json.dumps(js, separators=(",", ":")).encode("utf8")
    jb += b" " * ((4 - len(jb) % 4) % 4)
    bb = binc + b"\x00" * ((4 - len(binc) % 4) % 4)
    total = 12 + 8 + len(jb) + 8 + len(bb)
    out = bytearray()
    out += struct.pack("<III", 0x46546C67, 2, total)
    out += struct.pack("<II", len(jb), JSON_CHUNK) + jb
    out += struct.pack("<II", len(bb), BIN_CHUNK) + bb
    assert len(out) == total
    open(path, "wb").write(bytes(out))


def decode_png(data):
    im = Image.open(io.BytesIO(data))
    mode = im.mode
    im = im.convert("RGB")
    return np.asarray(im, dtype=np.uint8), mode


def encode_png(a):
    buf = io.BytesIO()
    Image.fromarray(a, mode="RGB").save(buf, format="PNG", optimize=True, compress_level=9)
    return buf.getvalue()


def normals_from_rgb(a):
    v = a.astype(np.float64) / 255.0 * 2.0 - 1.0
    return v


def normal_stats(a, valid):
    """Statistics over the texels that carry a baked normal.

    `valid` excludes the pure-black bake background. That distinction is the whole
    point: 43%-68% of each shipped 2048 map is black background that no triangle
    samples, and including it makes every map look broken (mean blue 0.19-0.46,
    mean Z negative). Over the surface only, the same maps read mean blue
    0.58-0.80 and mean Z +0.16..+0.59. Both numbers are recorded, and the validity
    checks use the surface ones.
    """
    v = normals_from_rgb(a)
    ln = np.linalg.norm(v, axis=2)
    z = v[..., 2]
    flat = np.abs(ln - 1.0) < 0.02
    m = valid
    allm = np.ones_like(valid)
    out = {}
    for tag, mask in (("all", allm), ("surface", m)):
        n = int(mask.sum())
        out[tag] = {
            "texels": n,
            "frac_of_map": round(float(n) / float(mask.size), 4),
            "mean_rgb": [round(float(x), 4) for x in a[mask].mean(axis=0) / 255.0] if n else None,
            "std_rgb": [round(float(x), 4) for x in a[mask].std(axis=0) / 255.0] if n else None,
            "mean_len": round(float(ln[mask].mean()), 4) if n else None,
            "min_len": round(float(ln[mask].min()), 4) if n else None,
            "max_len": round(float(ln[mask].max()), 4) if n else None,
            "frac_len_within_2pct_of_1": round(float(flat[mask].mean()), 4) if n else None,
            "mean_z": round(float(z[mask].mean()), 4) if n else None,
            "frac_z_positive": round(float((z[mask] > 0).mean()), 4) if n else None,
        }
    return out


def surface_mask(a):
    """A texel carries a baked normal unless it is exactly black."""
    return ~(a == 0).all(axis=2)


def downsample_unit_vectors(a, size):
    """Average unit vectors over the exact integer source block, then renormalise.

    Background texels (exact black) are excluded from the average rather than
    averaged in, so island edges are not darkened by the unused region, and a block
    that is entirely background stays black like the source.
    Returns (rgb, valid) where `valid` marks output texels that carry a normal.
    """
    h, w = a.shape[:2]
    assert h % size == 0 and w % size == 0, "not an integer factor: %dx%d -> %d" % (w, h, size)
    f = h // size
    valid = surface_mask(a)
    v = normals_from_rgb(a).astype(np.float64)
    ln = np.linalg.norm(v, axis=2, keepdims=True)
    ln[ln == 0] = 1.0
    u = (v / ln) * valid[..., None]
    acc = u.reshape(size, f, size, f, 3).sum(axis=(1, 3))
    cnt = valid.reshape(size, f, size, f).sum(axis=(1, 3))
    out_valid = cnt > 0
    ln2 = np.linalg.norm(acc, axis=2, keepdims=True)
    acc = np.divide(acc, np.maximum(ln2, 1e-12))
    rgb = np.clip(np.rint((acc * 0.5 + 0.5) * 255.0), 0, 255).astype(np.uint8)
    rgb[~out_valid] = 0
    return rgb, out_valid


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--only", default=None)
    args = ap.parse_args()

    os.makedirs(OUT, exist_ok=True)
    report = {"tool": "pipeline/texladder/downsample_normal.py",
              "method": "box average of unit normal vectors over the exact integer block, "
                        "renormalised, no re-bake",
              "levels": {}, "dry_run": not args.apply}
    for name, rel, size in LADDER:
        if args.only and name != args.only:
            continue
        path = os.path.join(ROOT, rel)
        raw, js, binc = read_glb(path)
        imgs = js["images"]
        assert len(imgs) == 1, "%s has %d images, expected 1" % (name, len(imgs))
        bvi = imgs[0]["bufferView"]
        bv = js["bufferViews"][bvi]
        assert bvi == len(js["bufferViews"]) - 1, "%s image is not the last bufferView" % name
        start = bv.get("byteOffset", 0)
        old = binc[start:start + bv["byteLength"]]
        tail = binc[start + bv["byteLength"]:]
        assert start + bv["byteLength"] <= len(binc)
        assert len(tail) < 4 and not any(tail), \
            "%s: %d non-padding bytes follow the image" % (name, len(tail))
        assert bv["byteLength"] == len(binc) - start - len(tail)
        assert js["buffers"][0]["byteLength"] == len(binc)

        src, mode = decode_png(old)
        new_a, new_valid = downsample_unit_vectors(src, size)
        new_png = encode_png(new_a)

        rec = {
            "glb": rel,
            "src": normal_stats(src, surface_mask(src)),
            "dst": normal_stats(new_a, new_valid),
            "src_size": [src.shape[1], src.shape[0]],
            "dst_size": [new_a.shape[1], new_a.shape[0]],
            "src_png_bytes": len(old),
            "dst_png_bytes": len(new_png),
            "src_png_mode": mode,
            "glb_bytes_before": len(raw),
            "glb_bytes_after": len(raw) - len(old) + len(new_png),
            "src_png_sha256": hashlib.sha256(old).hexdigest(),
            "dst_png_sha256": hashlib.sha256(new_png).hexdigest(),
        }

        # Validity of the downsampled map, judged over the texels that carry a normal.
        # "Dominant Z" is a surface property and is inherited from the source bake; the
        # checks below are the ones the source itself passes, so a failure here would be
        # a defect introduced by the downsample.
        d = rec["dst"]["surface"]
        assert d["std_rgb"][0] > 0.005, "%s downsample is flat in R" % name
        assert d["mean_z"] > 0.0, "%s downsample surface Z is not positive" % name
        assert d["mean_rgb"][2] > max(d["mean_rgb"][0], d["mean_rgb"][1]), \
            "%s downsample blue is not the dominant channel" % name
        assert d["frac_len_within_2pct_of_1"] > 0.95, \
            "%s downsample vectors are not unit length" % name

        if args.apply:
            orig_js = copy.deepcopy(js)
            orig_bin = binc
            newb = binc[:start] + new_png + tail
            newb += b"\x00" * ((4 - len(newb) % 4) % 4)
            js["images"][0]["bufferView"] = bvi
            js["bufferViews"][bvi]["byteLength"] = len(new_png)
            js["buffers"][0]["byteLength"] = len(newb)
            write_glb(path, js, newb)

            # re-read and prove nothing but the image moved
            _, js2, binc2 = read_glb(path)
            assert list(js2.keys()) == list(orig_js.keys())
            for k in orig_js:
                if k in ("bufferViews", "buffers", "images"):
                    continue
                assert json.dumps(js2[k], sort_keys=True) == json.dumps(orig_js[k], sort_keys=True), \
                    "%s: JSON key %s changed" % (name, k)
            assert json.dumps(js2["images"], sort_keys=True) == \
                json.dumps(orig_js["images"], sort_keys=True), "%s: images[] changed" % name
            assert js2["buffers"][0]["byteLength"] == len(binc2)
            assert 0 <= len(binc2) - (start + len(new_png)) < 7
            assert len(js2["bufferViews"]) == len(orig_js["bufferViews"])
            for i, b2 in enumerate(orig_js["bufferViews"]):
                b1 = js2["bufferViews"][i]
                if i == bvi:
                    assert b1["byteLength"] == len(new_png)
                    continue
                assert b1 == b2, "%s: bufferView %d changed" % (name, i)
                s = b2.get("byteOffset", 0)
                assert binc2[s:s + b2["byteLength"]] == orig_bin[s:s + b2["byteLength"]], \
                    "%s: bufferView %d bytes changed" % (name, i)
            assert binc2[:start] == orig_bin[:start]
            assert binc2[start:start + len(new_png)] == new_png
            rec["verified"] = True

            # keep a copy of the downsampled sidecar for rendering and inspection
            side = os.path.join(OUT, "maps")
            os.makedirs(side, exist_ok=True)
            open(os.path.join(side, "%s_normal_%d.png" % (name, size)), "wb").write(new_png)
            # and the original, so the paired render can use the exact shipped bytes
            side0 = os.path.join(OUT, "maps2048")
            os.makedirs(side0, exist_ok=True)
            open(os.path.join(side0, "%s_normal_2048.png" % name), "wb").write(old)

        report["levels"][name] = rec
        s, d = rec["src"]["surface"], rec["dst"]["surface"]
        print("%-12s %4d -> %4d  png %8d -> %7d  glb %9d -> %9d  (-%.1f%% png)  "
              "surface meanRGB %.3f/%.3f/%.3f -> %.3f/%.3f/%.3f  meanZ %+.2f -> %+.2f  "
              "texels %d -> %d" % (
                  name, rec["src_size"][0], rec["dst_size"][0], rec["src_png_bytes"],
                  rec["dst_png_bytes"], rec["glb_bytes_before"], rec["glb_bytes_after"],
                  100.0 * (1 - rec["dst_png_bytes"] / float(rec["src_png_bytes"])),
                  s["mean_rgb"][0], s["mean_rgb"][1], s["mean_rgb"][2],
                  d["mean_rgb"][0], d["mean_rgb"][1], d["mean_rgb"][2],
                  s["mean_z"], d["mean_z"], s["texels"], d["texels"]))

    out = os.path.join(OUT, "downsample_normal%s.json" % ("" if args.apply else "_dryrun"))
    open(out, "w").write(json.dumps(report, indent=1))
    print("wrote", os.path.relpath(out, ROOT))
    return 0


if __name__ == "__main__":
    sys.exit(main())
