"""Extract packed GLB images, rebind them to PNG paths, and re-export FBX with references.

Run:
  blender.exe --background --factory-startup --python pipeline/export_csii_fbx_textured.py -- <repo-root>
"""

import json
import os
import sys

import bpy


SOURCES = [
    ("out/t72b/candidate/meshopt_se_10000.glb", "T72B.fbx"),
    ("out/t72b/candidate/meshopt_se_5000.glb", "T72B_LOD1.fbx"),
    ("out/t72b/candidate/meshopt_se_2000.glb", "T72B_LOD2.fbx"),
    ("out/t72b/candidate/meshopt_se_1000.glb", "T72B_LOD3.fbx"),
    ("out/t72b/candidate/voxel_500.glb", "T72B_LOD4.fbx"),
    ("out/t72b/gltfpack/t72b_10k.glb", "T72B_SHIPPED_10K.fbx"),
    ("out/t72b/lod_col_5000/lod_5000.glb", "T72B_SHIPPED_COL_5000.fbx"),
]

FBX_DIR = os.path.join("out", "t72b", "csii_fbx")
TEX_DIR = os.path.join(FBX_DIR, "textures")


def save_packed_images(root):
    os.makedirs(os.path.join(root, TEX_DIR), exist_ok=True)
    saved = {}
    for image in bpy.data.images:
        if not image.packed_file:
            continue
        name = bpy.path.clean_name(image.name) + ".png"
        path = os.path.join(root, TEX_DIR, name)
        previous = image.filepath_raw
        image.filepath_raw = path
        image.file_format = "PNG"
        image.save()
        image.filepath_raw = previous
        image.filepath = os.path.relpath(path, os.path.join(root, FBX_DIR)).replace(
            "\\", "/"
        )
        saved[image.name] = {
            "name": name,
            "abs": path,
            "rel": image.filepath,
            "bytes": os.path.getsize(path),
        }
    return saved


def tri_count(mesh):
    return sum(max(0, len(poly.vertices) - 2) for poly in mesh.polygons)


def main():
    root = sys.argv[sys.argv.index("--") + 1]
    report = []

    for rel_source, fbx_name in SOURCES:
        source = os.path.join(root, rel_source)
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=source)
        textures = save_packed_images(root)
        objects = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
        source_tris = sum(tri_count(obj.data) for obj in objects)
        fbx_path = os.path.join(root, FBX_DIR, fbx_name)

        bpy.ops.export_scene.fbx(
            filepath=fbx_path,
            use_selection=False,
            object_types={"MESH"},
            axis_forward="Z",
            axis_up="Y",
            global_scale=1.0,
            apply_unit_scale=False,
            apply_scale_options="FBX_SCALE_NONE",
            use_mesh_modifiers=False,
            mesh_smooth_type="FACE",
            use_mesh_edges=False,
            use_tspace=True,
            add_leaf_bones=False,
            bake_anim=False,
            path_mode="RELATIVE",
            embed_textures=False,
        )
        report.append(
            {
                "source": rel_source,
                "fbx": fbx_name,
                "source_triangles": source_tris,
                "fbx_bytes": os.path.getsize(fbx_path),
                "textures": textures,
            }
        )

    manifest = os.path.join(root, FBX_DIR, "export_textured_manifest.json")
    with open(manifest, "w", encoding="utf-8") as stream:
        json.dump(report, stream, indent=2)
        stream.write("\n")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
