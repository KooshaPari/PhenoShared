"""Compare t72b_tank_only.glb against t72b_destroyed.glb to test whether the
former is a local Blender re-export/subset of the latter.

Read-only. Measures, does not infer:
  - glTF asset block + generator per file
  - per-mesh primitive triangle counts (from accessor counts, not names)
  - embedded image byte hashes, and whether tank_only's images match destroyed's
  - world-space vertex positions (after scene-graph transforms), quantised to
    1e-4 units, intersected both ways

Output: JSON to stdout AND logs/t72b_derivation_2026_11_24.json
"""
import hashlib
import json
import os
import struct
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")
B = os.path.join(ROOT, "assets", "sketchfab", "t72b_destroyed.glb")

COMP = {5120: ("b", 1), 5121: ("B", 1), 5122: ("h", 2), 5123: ("H", 2),
        5125: ("I", 4), 5126: ("f", 4)}
NCOMP = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def load_glb(path):
    with open(path, "rb") as fh:
        magic, ver, total = struct.unpack("<4sII", fh.read(12))
        assert magic == b"glTF", path
        chunks = {}
        while fh.tell() < total:
            clen, ctype = struct.unpack("<I4s", fh.read(8))
            chunks[ctype] = fh.read(clen)
    gltf = json.loads(chunks[b"JSON"].decode("utf-8"))
    bin_blob = chunks.get(b"BIN\x00", b"")
    return gltf, bin_blob


def accessor_array(gltf, bin_blob, idx):
    acc = gltf["accessors"][idx]
    n = acc["count"]
    ncomp = NCOMP[acc["type"]]
    fmt, size = COMP[acc["componentType"]]
    dt = np.dtype("<" + fmt)
    if "bufferView" not in acc:
        return np.zeros((n, ncomp), dtype=dt)
    bv = gltf["bufferViews"][acc["bufferView"]]
    offset = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    stride = bv.get("byteStride") or (size * ncomp)
    need = offset + stride * (n - 1) + size * ncomp
    if need > len(bin_blob):
        raise ValueError("accessor %d overruns BIN chunk (%d > %d)" % (idx, need, len(bin_blob)))
    if stride == size * ncomp:
        arr = np.frombuffer(bin_blob, dtype=dt, count=n * ncomp, offset=offset)
        return arr.reshape(n, ncomp)
    out = np.empty((n, ncomp), dtype=dt)
    raw = np.frombuffer(bin_blob, dtype=np.uint8, count=stride * n, offset=offset)
    raw = raw.reshape(n, stride)[:, : size * ncomp]
    out = np.ascontiguousarray(raw).view(dt).reshape(n, ncomp)
    return out


def node_matrix(node):
    if "matrix" in node:
        return np.array(node["matrix"], dtype=np.float64).reshape(4, 4).T
    m = np.eye(4)
    t = node.get("translation", [0, 0, 0])
    r = node.get("rotation", [0, 0, 0, 1])
    s = node.get("scale", [1, 1, 1])
    x, y, z, w = r
    rot = np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 0],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 0],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y), 0],
        [0, 0, 0, 1],
    ])
    S = np.diag([s[0], s[1], s[2], 1.0])
    T = np.eye(4); T[:3, 3] = t
    m = T @ rot @ S
    return m


def world_positions(gltf, bin_blob):
    """Return (positions Nx3 float64 in world space, total_tris)."""
    nodes = gltf.get("nodes", [])
    parent = {}
    for i, nd in enumerate(nodes):
        for c in nd.get("children", []) or []:
            parent[c] = i
    world_cache = {}

    def world(i):
        if i in world_cache:
            return world_cache[i]
        m = node_matrix(nodes[i])
        if i in parent:
            m = world(parent[i]) @ m
        world_cache[i] = m
        return m

    chunks = []
    total_tris = 0
    per_mesh = []
    for ni, nd in enumerate(nodes):
        if "mesh" not in nd:
            continue
        M = world(ni)
        mesh = gltf["meshes"][nd["mesh"]]
        for pi, prim in enumerate(mesh.get("primitives", [])):
            attrs = prim.get("attributes", {})
            if "POSITION" not in attrs:
                continue
            pos = accessor_array(gltf, bin_blob, attrs["POSITION"]).astype(np.float64)
            idx = prim.get("indices")
            if idx is not None:
                tri = len(accessor_array(gltf, bin_blob, idx)) // 3
            else:
                tri = len(pos) // 3
            total_tris += tri
            per_mesh.append({
                "node": nd.get("name"),
                "mesh": mesh.get("name"),
                "primitive": pi,
                "material": gltf["materials"][prim["material"]]["name"] if "material" in prim else None,
                "tris": int(tri),
                "verts": int(len(pos)),
            })
            hom = np.hstack([pos, np.ones((len(pos), 1))])
            wp = (M @ hom.T).T[:, :3]
            chunks.append(wp)
    if not chunks:
        return np.zeros((0, 3)), 0, per_mesh
    return np.vstack(chunks), int(total_tris), per_mesh


def image_hashes(gltf, bin_blob):
    out = []
    for i, img in enumerate(gltf.get("images", []) or []):
        rec = {"index": i, "name": img.get("name"), "mime": img.get("mimeType")}
        if "bufferView" in img:
            bv = gltf["bufferViews"][img["bufferView"]]
            off = bv.get("byteOffset", 0)
            ln = bv["byteLength"]
            data = bin_blob[off: off + ln]
            rec["bytes"] = ln
            rec["sha256"] = hashlib.sha256(data).hexdigest()
        elif "uri" in img:
            uri = img["uri"]
            rec["uri"] = uri[:120]
            if uri.startswith("data:"):
                import base64
                data = base64.b64decode(uri.split(",", 1)[1])
                rec["bytes"] = len(data)
                rec["sha256"] = hashlib.sha256(data).hexdigest()
        out.append(rec)
    return out


def quantise(pos):
    """Unique quantised vertex rows as a 1-D void dtype (so set ops work on rows,
    not on flattened scalars)."""
    q = np.rint(pos * 10000.0).astype(np.int64)
    q = np.ascontiguousarray(q)
    rows = q.view(np.dtype((np.void, q.dtype.itemsize * 3))).ravel()
    return np.unique(rows)


def main():
    res = {}
    arrays = {}
    for tag, path in (("tank_only", A), ("destroyed", B)):
        gltf, blob = load_glb(path)
        pos, tris, per_mesh = world_positions(gltf, blob)
        arrays[tag] = quantise(pos)
        res[tag] = {
            "path": os.path.relpath(path, ROOT),
            "file_bytes": os.path.getsize(path),
            "asset": gltf.get("asset"),
            "generator": (gltf.get("asset") or {}).get("generator"),
            "scene_names": [s.get("name") for s in gltf.get("scenes", [])],
            "node_count": len(gltf.get("nodes", [])),
            "mesh_count": len(gltf.get("meshes", [])),
            "material_names": [m.get("name") for m in gltf.get("materials", [])],
            "total_tris": tris,
            "unique_world_vertices_1e4": int(len(arrays[tag])),
            "bbox_min": pos.min(axis=0).round(4).tolist() if len(pos) else None,
            "bbox_max": pos.max(axis=0).round(4).tolist() if len(pos) else None,
            "per_mesh": per_mesh,
            "images": image_hashes(gltf, blob),
        }

    a, b = arrays["tank_only"], arrays["destroyed"]
    inter = np.intersect1d(a, b, assume_unique=True)
    res["derivation_test"] = {
        "method": "unique world-space vertex positions quantised to 1e-4 units, "
                  "np.intersect1d on the two sets",
        "tank_only_unique_vertices": int(len(a)),
        "destroyed_unique_vertices": int(len(b)),
        "shared_vertices": int(len(inter)),
        "fraction_of_tank_only_in_destroyed": round(len(inter) / max(1, len(a)), 6),
        "fraction_of_destroyed_in_tank_only": round(len(inter) / max(1, len(b)), 6),
        "destroyed_minus_tank_only_vertices": int(len(b) - len(inter)),
        "image_sha256_equal": sorted(
            {i["sha256"] for i in res["tank_only"]["images"] if i.get("sha256")}
            & {i["sha256"] for i in res["destroyed"]["images"] if i.get("sha256")}),
        "n_images_tank_only": len(res["tank_only"]["images"]),
        "n_images_destroyed": len(res["destroyed"]["images"]),
    }

    # Is the tri count of the destroyed per-mesh list separable into tank_only's?
    res["derivation_test"]["destroyed_mesh_tris_sorted_desc"] = sorted(
        [m["tris"] for m in res["destroyed"]["per_mesh"]], reverse=True)
    res["derivation_test"]["tank_only_tris"] = res["tank_only"]["total_tris"]
    res["derivation_test"]["destroyed_tris"] = res["destroyed"]["total_tris"]
    res["derivation_test"]["tri_delta"] = (
        res["destroyed"]["total_tris"] - res["tank_only"]["total_tris"])

    outdir = os.path.join(ROOT, "logs")
    os.makedirs(outdir, exist_ok=True)
    with open(os.path.join(outdir, "t72b_derivation_2026_11_24.json"), "w",
              encoding="utf-8") as fh:
        json.dump(res, fh, indent=1)
    print(json.dumps({k: v for k, v in res.items() if k != "derivation_test"}, indent=1)[:12000])
    print("--- derivation_test ---")
    print(json.dumps(res["derivation_test"], indent=1))


if __name__ == "__main__":
    main()
