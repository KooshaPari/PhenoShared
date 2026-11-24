"""Extract the glTF JSON chunk of a GLB and print every licence-related child of
`asset` verbatim, plus the whole `asset` block. No third-party libraries.

Usage: python probe_glb_license_2026_11_24.py <file.glb>
"""
import hashlib
import json
import os
import struct
import sys


def read_glb_json(path):
    with open(path, "rb") as fh:
        data = fh.read()
    magic, version, length = struct.unpack_from("<4sII", data, 0)
    if magic != b"glTF":
        raise SystemExit("not a GLB: magic=%r" % magic)
    if length != len(data):
        raise SystemExit("declared length %d != file length %d" % (length, len(data)))
    offset = 12
    chunks = []
    while offset < length:
        clen, ctype = struct.unpack_from("<I4s", data, offset)
        body = data[offset + 8: offset + 8 + clen]
        chunks.append((ctype, clen, body))
        offset += 8 + clen
    json_chunk = next((b for t, _, b in chunks if t == b"JSON"), None)
    if json_chunk is None:
        raise SystemExit("no JSON chunk")
    doc = json.loads(json_chunk.decode("utf-8"))
    return doc, chunks, data


def main():
    path = sys.argv[1]
    doc, chunks, data = read_glb_json(path)
    print("file        :", path)
    print("bytes       :", len(data))
    print("sha256      :", hashlib.sha256(data).hexdigest())
    print("glb version :", struct.unpack_from("<I", data, 4)[0])
    print("chunks      :", [(t.decode("ascii", "replace"), n) for t, n, _ in chunks])
    asset = doc.get("asset", {})
    print("asset keys  :", list(asset.keys()))
    print()
    print("===== asset block, verbatim JSON =====")
    print(json.dumps(asset, indent=2, ensure_ascii=False, sort_keys=True))
    print()
    print("===== licence-related entries in asset =====")
    found = False
    for key, value in sorted(asset.items()):
        low = key.lower()
        if any(word in low for word in ("licen", "copyr", "right", "credit", "author", "title")):
            found = True
            print("%-10s: %s" % (key, value))
    extras = asset.get("extras") or {}
    print()
    print("===== asset.extras, one key per line =====")
    for key in sorted(extras):
        print("%-10s: %s" % (key, extras[key]))
    print()
    print("extras key count:", len(extras), "found licence-ish top-level keys:", found)
    print()
    print("===== scene/node names containing licence words =====")
    hits = []
    for node in doc.get("nodes", []):
        name = str(node.get("name", ""))
        if any(w in name.lower() for w in ("licen", "cc0", "cc-by", "credit")):
            hits.append(name)
    print(hits or "none")
    print()
    print("===== top-level document keys =====")
    print(sorted(doc.keys()))
    if "extras" in doc:
        print()
        print("document.extras:", json.dumps(doc["extras"], indent=2, ensure_ascii=False))

    out_json = sys.argv[2] if len(sys.argv) > 2 else path.rsplit(".", 1)[0] + ".asset-block.json"
    os.makedirs(os.path.dirname(os.path.abspath(out_json)), exist_ok=True)
    with open(out_json, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(
            {
                "file": path,
                "bytes": len(data),
                "sha256": hashlib.sha256(data).hexdigest(),
                "asset": asset,
                "document_extras": doc.get("extras"),
            },
            fh,
            indent=2,
            ensure_ascii=False,
            sort_keys=True,
        )
        fh.write("\n")
    print()
    print("wrote", out_json)


if __name__ == "__main__":
    main()
