"""One-off probe: save a packed GLB normal map as PNG in the scratch work root."""

import os
import sys

import bpy

root = sys.argv[sys.argv.index("--") + 1]
source = os.path.join(root, "out", "t72b", "candidate", "voxel_500.glb")
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
for image in bpy.data.images:
    print("IMAGE", image.name, image.source, image.size[:], bool(image.packed_file))
    if image.packed_file:
        out = os.path.join(root, "out", "probe_normal.png")
        os.makedirs(os.path.dirname(out), exist_ok=True)
        image.filepath_raw = out
        image.file_format = "PNG"
        image.save()
        print("SAVED", out, os.path.getsize(out))
