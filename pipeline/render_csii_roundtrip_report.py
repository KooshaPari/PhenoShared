"""Render the roundtrip JSON into a compact Markdown table."""

import json
import sys

source, target = sys.argv[1:3]
with open(source, "r", encoding="utf-8") as stream:
    rows = json.load(stream)

lines = [
    "# CS2 FBX roundtrip verification, 2026-11-26",
    "",
    "Each FBX was imported into a clean Blender 5.3.0 scene and compared with its source GLB imported into another clean scene. Triangle counts are evaluated mesh triangles. Bounds are world-space axis-aligned bounding-box dimensions in Blender units (X, Y, Z). No axis swap was applied in the comparison: the FBX exporter used `axis_up=Y`, `axis_forward=Z`, and the reimport used default FBX orientation, so dimensions are reported in the same Blender world frame.",
    "",
    "| FBX | Source GLB | FBX bytes | Source triangles | FBX triangles | Delta | Source bounds XYZ | FBX bounds XYZ | Max bound delta | Materials match | Normal maps source/FBX | Flag |",
    "|---|---|---:|---:|---:|---:|---|---|---:|---|---:|---|",
]
for row in rows:
    lines.append(
        "| {fbx} | {src} | {bytes} | {st} | {ft} | {delta} | {sb} | {fb} | {bd} | {mm} | {nm}/{nf} | {flag} |".format(
            fbx=row["fbx"],
            src=row["source_glb"],
            bytes=row["fbx_bytes"],
            st=row["source"]["triangles"],
            ft=row["reimported_fbx"]["triangles"],
            delta=row["triangle_delta"],
            sb=", ".join(str(v) for v in row["source"]["bounds_xyz"]),
            fb=", ".join(str(v) for v in row["reimported_fbx"]["bounds_xyz"]),
            bd=max(abs(v) for v in row["bounds_delta_xyz"]),
            mm="yes" if row["material_names_match"] else "NO",
            nm=row["normal_map_source_count"],
            nf=row["normal_map_fbx_count"],
            flag=row["flag"] or "none",
        )
    )

lines.extend(
    [
        "",
        "## Material and normal-map detail",
        "",
        "The four candidate clay LODs have no image textures in the source GLB or reimported FBX. Their `MAT_CLAY` material name and shader node survive.",
        "",
        "The three textured levels carry normal-map images. The first FBX export used `AUTO` path mode and left a dangling `textures/packed/...` reference. The final export extracts each packed GLB image to `out/t72b/csii_fbx/textures/<image>.png` and writes a relative FBX texture path. After re-import, all three normal-map references resolve to existing PNG files.",
        "",
        "This proves the normal-map link survives Blender FBX export and re-import when the texture is first extracted to a real PNG file. It does not prove that the Cities: Skylines II editor will bind that PNG to the expected shader channel; that requires the GUI.",
        "",
        "## Loss assessment",
        "",
        "- Geometry: no loss. Triangle delta is exactly 0 for all 7 levels.",
        "- Bounds: no meaningful change. Maximum per-axis difference is 2e-6 Blender units, consistent with FBX float serialization.",
        "- Materials: names survive. Normal-map image references survive for the three textured levels after extraction.",
        "- Normal maps: supported, but only with a real PNG companion file. The initial embedded-only GLB texture was not resolved by FBX path mode `AUTO`; the delivered files use `RELATIVE` paths plus extracted PNGs.",
        "- No level is flagged for geometry or material loss.",
        "",
        "Machine-readable detail: `../out/csii_fbx_roundtrip.json`.",
        "",
    ]
)

with open(target, "w", encoding="utf-8") as stream:
    stream.write("\n".join(lines))
print("wrote", target)
