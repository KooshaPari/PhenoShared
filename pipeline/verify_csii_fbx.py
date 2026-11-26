"""Re-import exported FBX files into clean Blender scenes and compare with GLB sources.

Run:
  blender.exe --background --factory-startup --python pipeline/verify_csii_fbx.py -- <repo-root> <output-json>
"""

import json
import os
import sys

import bpy
from mathutils import Vector


PAIRS = [
    ("T72B.fbx", "out/t72b/candidate/meshopt_se_10000.glb"),
    ("T72B_LOD1.fbx", "out/t72b/candidate/meshopt_se_5000.glb"),
    ("T72B_LOD2.fbx", "out/t72b/candidate/meshopt_se_2000.glb"),
    ("T72B_LOD3.fbx", "out/t72b/candidate/meshopt_se_1000.glb"),
    ("T72B_LOD4.fbx", "out/t72b/candidate/voxel_500.glb"),
    ("T72B_SHIPPED_10K.fbx", "out/t72b/gltfpack/t72b_10k.glb"),
    ("T72B_SHIPPED_COL_5000.fbx", "out/t72b/lod_col_5000/lod_5000.glb"),
]

FBX_DIR = os.path.join("out", "t72b", "csii_fbx")


def tri_count(mesh):
    return sum(max(0, len(poly.vertices) - 2) for poly in mesh.polygons)


def scene_stats():
    depsgraph = bpy.context.evaluated_depsgraph_get()
    objects = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    tris = 0
    corners = []
    for obj in objects:
        evaluated = obj.evaluated_get(depsgraph)
        mesh = evaluated.to_mesh()
        tris += tri_count(mesh)
        corners.extend(obj.matrix_world @ Vector(corner) for corner in obj.bound_box)
        evaluated.to_mesh_clear()

    dims = [0.0, 0.0, 0.0]
    if corners:
        for axis in range(3):
            dims[axis] = max(c[axis] for c in corners) - min(c[axis] for c in corners)

    materials = []
    for mat in bpy.data.materials:
        nodes = list(mat.node_tree.nodes) if mat.use_nodes and mat.node_tree else []
        images = []
        normal_images = []
        for node in nodes:
            if node.type != "TEX_IMAGE" or not node.image:
                continue
            image = node.image
            path = bpy.path.abspath(image.filepath)
            record = {
                "name": image.name,
                "filepath": image.filepath,
                "resolved": path,
                "exists": os.path.isfile(path),
                "packed": bool(image.packed_file),
            }
            images.append(record)
            for output in node.outputs:
                for link in output.links:
                    if link.to_node.type == "NORMAL_MAP":
                        normal_images.append(record)
        materials.append(
            {
                "name": mat.name,
                "node_types": sorted({n.type for n in nodes}),
                "images": images,
                "normal_map_images": normal_images,
            }
        )

    return {
        "objects": len(objects),
        "triangles": tris,
        "bounds_xyz": [round(v, 6) for v in dims],
        "materials": sorted(materials, key=lambda m: m["name"]),
        "bound_box_source": "evaluated object bounding-box corners in world space",
    }


def clean_import(path, importer):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if importer == "gltf":
        bpy.ops.import_scene.gltf(filepath=path)
    else:
        bpy.ops.import_scene.fbx(filepath=path, use_manual_orientation=False)
    return scene_stats()


def main():
    root = sys.argv[sys.argv.index("--") + 1]
    out = sys.argv[sys.argv.index("--") + 2]

    rows = []
    for fbx_name, source_rel in PAIRS:
        glb_path = os.path.join(root, source_rel)
        fbx_path = os.path.join(root, FBX_DIR, fbx_name)
        glb_stats = clean_import(glb_path, "gltf")
        fbx_stats = clean_import(fbx_path, "fbx")
        rows.append(
            {
                "fbx": fbx_name,
                "source_glb": source_rel,
                "fbx_bytes": os.path.getsize(fbx_path),
                "source": glb_stats,
                "reimported_fbx": fbx_stats,
                "triangle_delta": fbx_stats["triangles"] - glb_stats["triangles"],
                "bounds_delta_xyz": [
                    round(a - b, 6)
                    for a, b in zip(
                        fbx_stats["bounds_xyz"], glb_stats["bounds_xyz"]
                    )
                ],
                "material_names_match": sorted(m["name"] for m in glb_stats["materials"]) == sorted(m["name"] for m in fbx_stats["materials"]),
                "normal_map_source_count": sum(len(m["normal_map_images"]) for m in glb_stats["materials"]),
                "normal_map_fbx_count": sum(len(m["normal_map_images"]) for m in fbx_stats["materials"]),
                "flag": None,
            }
        )
        row = rows[-1]
        if row["triangle_delta"] != 0:
            row["flag"] = "TRIANGLE_COUNT_MISMATCH"
        elif row["material_names_match"] is False:
            row["flag"] = "MATERIAL_NAME_MISMATCH"
        elif row["normal_map_source_count"] > row["normal_map_fbx_count"]:
            row["flag"] = "NORMAL_MAP_DROPPED"
        elif max(abs(v) for v in row["bounds_delta_xyz"]) > 0.001:
            row["flag"] = "BOUNDS_MISMATCH"

    with open(out, "w", encoding="utf-8") as stream:
        json.dump(rows, stream, indent=2)
        stream.write("\n")
    print(json.dumps(rows, indent=2))


if __name__ == "__main__":
    main()
