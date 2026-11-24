"""Read-only provenance probe for the GLB assets in assets/sketchfab.

Parses the GLB container header and the JSON chunk. Prints the glTF `asset` block,
every occurrence of provenance-ish keys (extras, copyright, license, author, url,
name, generator), the scene/node/mesh names, and the SHA-256 of the file.

Writes nothing. Prints a JSON summary to stdout.
"""
import hashlib
import json
import os
import struct
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILES = [
    os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb"),
    os.path.join(ROOT, "assets", "sketchfab", "t72b_destroyed.glb"),
    os.path.join(ROOT, "assets", "sketchfab", "military_landvehicle_kit.glb"),
]

INTERESTING = ("extras", "copyright", "license", "licence", "author", "creator",
               "artist", "url", "source", "generator", "name", "title", "uid",
               "attribut", "credit")


def sha256(path, buf=1 << 20):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        while True:
            b = fh.read(buf)
            if not b:
                break
            h.update(b)
    return h.hexdigest()


def read_json_chunk(path):
    with open(path, "rb") as fh:
        magic, version, length = struct.unpack("<4sII", fh.read(12))
        if magic != b"glTF":
            raise SystemExit("%s is not a GLB (magic=%r)" % (path, magic))
        chunk_len, chunk_type = struct.unpack("<I4s", fh.read(8))
        if chunk_type != b"JSON":
            raise SystemExit("%s first chunk is %r" % (path, chunk_type))
        payload = fh.read(chunk_len)
    return version, length, json.loads(payload.decode("utf-8")), chunk_len


def walk(obj, path="$"):
    """Yield (path, key, value) for every scalar leaf whose key is interesting."""
    if isinstance(obj, dict):
        for k, v in obj.items():
            if isinstance(v, (dict, list)):
                if k.lower() in INTERESTING and isinstance(v, dict) and v:
                    yield (path, k, json.dumps(v)[:600])
                yield from walk(v, path + "." + k)
            else:
                if k.lower() in INTERESTING:
                    sval = v if isinstance(v, str) else json.dumps(v)
                    yield (path, k, sval)


def main():
    out = {}
    for path in FILES:
        rec = {"path": os.path.relpath(path, ROOT), "bytes": os.path.getsize(path)}
        rec["sha256"] = sha256(path)
        rec["mtime_utc"] = __import__("datetime").datetime.utcfromtimestamp(
            os.path.getmtime(path)).isoformat() + "Z"
        try:
            version, total, gltf, chunk_len = read_json_chunk(path)
        except SystemExit as exc:
            rec["error"] = str(exc)
            out[rec["path"]] = rec
            continue
        rec["glb_version"] = version
        rec["declared_length"] = total
        rec["json_chunk_bytes"] = chunk_len
        rec["asset_block"] = gltf.get("asset")
        rec["extensions_used"] = gltf.get("extensionsUsed")
        rec["scenes"] = [s.get("name") for s in gltf.get("scenes", [])]
        rec["top_level_keys"] = sorted(gltf.keys())
        names = []
        for key in ("nodes", "meshes", "materials", "images", "animations", "cameras"):
            for item in gltf.get(key, []) or []:
                if isinstance(item, dict) and item.get("name"):
                    names.append((key, item["name"]))
        rec["names"] = names[:60]
        rec["name_count"] = len(names)
        rec["interesting"] = [
            {"at": p, "key": k, "value": v} for p, k, v in walk(gltf)
            if not (k.lower() == "name" and p in ("$.nodes", "$.meshes"))
        ][:80]
        out[rec["path"]] = rec
    print(json.dumps(out, indent=1)[:40000])


if __name__ == "__main__":
    main()
