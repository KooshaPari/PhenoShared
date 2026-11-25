import os
import sys

sys.path.insert(0, os.path.join(os.getcwd(), "pipeline", "texladder"))
import inspect_glb as g

for name, rel in g.LEVELS:
    _, js, binc = g.read_glb(rel)
    print(
        "%-15s images=%d textures=%d image_bvs=%s bufferViews=%d buffer_len=%d bin_len=%d"
        % (
            name,
            len(js.get("images", [])),
            len(js.get("textures", [])),
            [
                (
                    im.get("bufferView"),
                    js["bufferViews"][im["bufferView"]].get("byteOffset", 0),
                    js["bufferViews"][im["bufferView"]]["byteLength"],
                )
                for im in js.get("images", [])
            ],
            len(js.get("bufferViews", [])),
            js["buffers"][0]["byteLength"],
            len(binc),
        )
    )
