"""Measure the texture budget each LOD actually uses, so the ladder has evidence.

For every Blender-exported LOD: world-space surface area, UV-space area of the triangles
(sum of |det|/2 over triangles, i.e. how much of the map the mesh can sample), and the
resulting texels per triangle at 2048 and at the ladder resolution. The material binds
the normal map to UV set 1, so TEXCOORD_1 is the one measured.

The gltfpack file is skipped: its geometry is EXT_meshopt_compression, and it is the same
mesh and the same map as VOX_10000, which is measured directly.

    python pipeline/texladder/uv_density.py
"""
import json
import os
import struct
import sys

import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))

LEVELS = [
    ("COL_10000", "out/t72b/lod_10000/lod_10000.glb", 1024),
    ("COL_5000", "out/t72b/lod_col_5000/lod_5000.glb", 1024),
    ("VOX_10000", "out/t72b/lod_vox_10000/lod_10000.glb", 1024),
    ("VOX_5000", "out/t72b/lod_vox_5000/lod_5000.glb", 1024),
    ("VOX_2000", "out/t72b/lod_vox_2000/lod_2000.glb", 512),
    ("VOX_1000", "out/t72b/lod_vox_1000/lod_1000.glb", 512),
    ("VOX_500", "out/t72b/lod_vox_500/lod_500.glb", 256),
]

CT = {5126: ("f", 4), 5123: ("H", 2), 5125: ("I", 4), 5121: ("B", 1), 5120: ("b", 1)}
NCOMP = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


def read_glb(path):
    b = open(path, "rb").read()
    length = struct.unpack_from("<I", b, 8)[0]
    off = 12
    chunks = []
    while off < length:
        clen, ctype = struct.unpack_from("<II", b, off)
        off += 8
        chunks.append((ctype, b[off:off + clen]))
        off += clen
    return json.loads(chunks[0][1].decode("utf8")), chunks[1][1]


def accessor(js, binc, i):
    acc = js["accessors"][i]
    bv = js["bufferViews"][acc["bufferView"]]
    fmt, size = CT[acc["componentType"]]
    n = NCOMP[acc["type"]]
    stride = bv.get("byteStride") or size * n
    start = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    out = np.zeros((acc["count"], n), dtype=np.float64)
    raw = binc
    for k in range(acc["count"]):
        vals = struct.unpack_from("<" + fmt * n, raw, start + k * stride)
        out[k] = vals
    if acc.get("normalized"):
        out = out / {5123: 65535.0, 5121: 255.0, 5120: 127.0}[acc["componentType"]]
    return out


def main():
    rows = []
    print("%-12s %7s %9s %9s %8s %10s %10s %8s" % (
        "level", "tris", "area_u2", "uv_area", "uv/area", "tex/tris@2048",
        "tex/tris@lod", "lod dim"))
    for name, rel, dim in LEVELS:
        js, binc = read_glb(os.path.join(ROOT, rel))
        prim = js["meshes"][0]["primitives"][0]
        pos = accessor(js, binc, prim["attributes"]["POSITION"])
        uvs = accessor(js, binc, prim["attributes"]["TEXCOORD_1"])
        idx = accessor(js, binc, prim["indices"]).astype(int).reshape(-1)
        tri = idx.reshape(-1, 3)
        p0, p1, p2 = pos[tri[:, 0]], pos[tri[:, 1]], pos[tri[:, 2]]
        area = 0.5 * np.linalg.norm(np.cross(p1 - p0, p2 - p0), axis=1).sum()
        t0, t1, t2 = uvs[tri[:, 0]], uvs[tri[:, 1]], uvs[tri[:, 2]]
        e1, e2 = t1 - t0, t2 - t0
        uv_area = 0.5 * np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum()
        ntri = len(tri)
        cov2048 = uv_area * 2048 * 2048
        covlod = uv_area * dim * dim
        row = {
            "level": name, "glb": rel, "tris": ntri,
            "surface_area": round(float(area), 4),
            "uv_area": round(float(uv_area), 4),
            "uv_per_surface": round(float(uv_area / area), 6) if area else None,
            "texel_per_tri_2048": round(float(cov2048 / ntri), 2),
            "texel_per_tri_lod": round(float(covlod / ntri), 2),
            "lod_dim": dim,
            "map_bytes_2048": None,
            "map_bytes_lod": None,
        }
        rows.append(row)
        print("%-12s %7d %9.4f %9.4f %8.5f %10.1f %10.1f %8d" % (
            name, ntri, area, uv_area, uv_area / area if area else 0,
            cov2048 / ntri, covlod / ntri, dim))
    dest = os.path.join(ROOT, "out", "t72b", "texladder", "uv_density.json")
    open(dest, "w").write(json.dumps({"levels": rows}, indent=1))
    print("\nwrote", os.path.relpath(dest, ROOT))
    return 0


if __name__ == "__main__":
    sys.exit(main())
