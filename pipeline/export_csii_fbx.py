"""Export T72B LOD GLBs to Cities: Skylines II-style FBX files.

Run:
  blender.exe --background --factory-startup --python pipeline/export_csii_fbx.py -- <repo-root>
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


def tri_count(mesh):
    return sum(max(0, len(poly.vertices) - 2) for poly in mesh.polygons)


def main():
    root = sys.argv[sys.argv.index("--") + 1]
    out_dir = os.path.join(root, "out", "t72b", "csii_fbx")
    os.makedirs(out_dir, exist_ok=True)
    report = []

    for rel_source, fbx_name in SOURCES:
        source = os.path.join(root, rel_source)
        if not os.path.isfile(source):
            report.append(
                {
                    "source": rel_source,
                    "fbx": fbx_name,
                    "status": "missing source",
                }
            )
            continue

        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=source)
        objects = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
        source_tris = sum(tri_count(obj.data) for obj in objects)
        source_materials = sorted(
            {
                slot.material.name
                for obj in objects
                for slot in obj.material_slots
                if slot.material
            }
        )

        bpy.ops.export_scene.fbx(
            filepath=os.path.join(out_dir, fbx_name),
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
            path_mode="AUTO",
            embed_textures=False,
        )

        fbx_path = os.path.join(out_dir, fbx_name)
        report.append(
            {
                "source": rel_source,
                "fbx": fbx_name,
                "status": "exported",
                "source_triangles": source_tris,
                "source_objects": len(objects),
                "source_materials": source_materials,
                "fbx_bytes": os.path.getsize(fbx_path),
            }
        )

    manifest = os.path.join(out_dir, "export_manifest.json")
    with open(manifest, "w", encoding="utf-8") as stream:
        json.dump(report, stream, indent=2)
        stream.write("\n")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
