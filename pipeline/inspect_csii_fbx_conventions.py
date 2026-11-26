"""Read Cities: Skylines II example FBX metadata without modifying game files.

Run with Blender's bundled Python via:
  blender.exe --background --factory-startup --python pipeline/inspect_csii_fbx_conventions.py -- <output-json>
"""

import json
import os
import sys
from collections import Counter

import bpy


def prop_value(prop):
    if hasattr(prop, "tolist"):
        return prop.tolist()
    if isinstance(prop, bytes):
        return prop.decode("utf-8", "replace")
    return prop


def props_dict(elem):
    props = elem[1]
    return {str(k): prop_value(v) for k, v in zip(props[::2], props[1::2])}


def find_elem(elems, key):
    for elem in elems:
        if elem[0] == key:
            return elem
    return None


def main():
    install = r"C:\Program Files (x86)\Steam\steamapps\common\Cities Skylines II"
    toolchain = os.path.join(
        install, "Cities2_Data", "Content", "Game", ".ModdingToolchain"
    )
    examples = os.path.join(toolchain, "ExampleAssets")
    addon_root = os.path.join(
        os.path.dirname(bpy.app.binary_path), "5.3", "scripts", "addons_core"
    )
    sys.path.insert(0, addon_root)
    from io_scene_fbx import parse_fbx

    rows = []
    for root, dirs, files in os.walk(examples):
        dirs.sort()
        for name in sorted(files):
            if not name.lower().endswith(".fbx"):
                continue
            path = os.path.join(root, name)
            tree, _fbx_version = parse_fbx.parse(path, use_namedtuple=False)
            global_settings = find_elem(tree[3], b"GlobalSettings")
            properties70 = None
            if global_settings:
                properties70 = find_elem(global_settings[3], b"Properties70")
            gs_props = {}
            if properties70:
                for entry in properties70[3]:
                    entry_props = entry[1]
                    if len(entry_props) >= 5:
                        key = entry_props[0]
                        if isinstance(key, bytes):
                            key = key.decode("utf-8", "replace")
                        value = entry_props[4]
                        if isinstance(value, bytes):
                            value = value.decode("utf-8", "replace")
                        gs_props[key] = value
            folder = os.path.relpath(root, examples).replace("\\", "/")
            rel = os.path.relpath(path, examples).replace("\\", "/")
            rows.append(
                {
                    "path": rel,
                    "folder": folder,
                    "name": name,
                    "bytes": os.path.getsize(path),
                    "up_axis": gs_props.get("UpAxis"),
                    "up_axis_sign": gs_props.get("UpAxisSign"),
                    "front_axis": gs_props.get("FrontAxis"),
                    "front_axis_sign": gs_props.get("FrontAxisSign"),
                    "coord_axis": gs_props.get("CoordAxis"),
                    "coord_axis_sign": gs_props.get("CoordAxisSign"),
                    "unit_scale_factor": gs_props.get("UnitScaleFactor"),
                    "original_unit_scale_factor": gs_props.get(
                        "OriginalUnitScaleFactor"
                    ),
                }
            )

    suffixes = Counter()
    for row in rows:
        stem = os.path.splitext(row["name"])[0]
        parts = stem.split("_")
        lod_indexes = [i for i, p in enumerate(parts) if p.lower() == "lod"]
        if lod_indexes:
            i = lod_indexes[0]
            suffixes["_LOD" + "_".join(parts[i + 1 :])] += 1
        elif any(p in {"Gls", "Win", "Wat", "Gra"} for p in parts):
            suffixes["_" + "_".join(p for p in parts if p in {"Gls", "Win", "Wat", "Gra"})] += 1
        else:
            suffixes["(base / variant name)"] += 1

    summary = {
        "install": install,
        "toolchain": toolchain,
        "example_root": examples,
        "fbx_count": len(rows),
        "top_level_example_dirs": sorted(
            d for d in os.listdir(examples) if os.path.isdir(os.path.join(examples, d))
        ),
        "name_suffix_counts": dict(sorted(suffixes.items())),
        "axis signatures": dict(
            Counter(
                ",".join(
                    str(x)
                    for x in (
                        r["up_axis"],
                        r["up_axis_sign"],
                        r["front_axis"],
                        r["front_axis_sign"],
                        r["coord_axis"],
                        r["coord_axis_sign"],
                    )
                )
                for r in rows
            )
        ),
        "unit_scale_factors": dict(
            Counter(str(r["unit_scale_factor"]) for r in rows)
        ),
        "original_unit_scale_factors": dict(
            Counter(str(r["original_unit_scale_factor"]) for r in rows)
        ),
        "rows": rows,
    }
    summary = json.loads(json.dumps(summary, default=lambda value: value.decode("utf-8", "replace") if isinstance(value, bytes) else str(value)))
    out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else None
    if out:
        with open(out, "w", encoding="utf-8") as stream:
            json.dump(summary, stream, indent=2)
            stream.write("\n")
    print(json.dumps({k: v for k, v in summary.items() if k != "rows"}, indent=2))


if __name__ == "__main__":
    main()
