import bpy
import os
import sys

addon_root = os.path.join(
    os.path.dirname(bpy.app.binary_path), "5.3", "scripts", "addons_core"
)
sys.path.insert(0, addon_root)
from io_scene_fbx import parse_fbx

path = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else sys.argv[-1]
tree, version = parse_fbx.parse(path, use_namedtuple=False)
print("version", version)
for elem in tree[3]:
    print(elem[0], elem[1][:6], len(elem[3]))
    if elem[0] == b"GlobalSettings":
        for child in elem[3]:
            print("  ", child[0], child[1][:10], len(child[3]))
            if child[0] == b"Properties70":
                for entry in child[3]:
                    print("    ", entry[1][:6])
