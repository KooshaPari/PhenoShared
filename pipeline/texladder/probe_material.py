"""Dump the material node tree that the glTF importer builds for one LOD.

Diagnostic for pipeline/texladder/render_pairs_2026_11_25.py: the paired render needs to
find the Image Texture node that feeds the normal map. If that lookup fails, this prints
what is actually in the file instead of guessing.

    "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" -b ^
        -P pipeline\\texladder\\probe_material.py -- out/t72b/lod_vox_500/lod_500.glb
"""
import sys
import bpy

argv = sys.argv[sys.argv.index("--") + 1:]
path = argv[0]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
for o in bpy.context.scene.objects:
    if o.type != "MESH":
        continue
    print("OBJECT", o.name, "slots", len(o.data.materials),
          "active", o.active_material.name if o.active_material else None)
    for m in o.data.materials:
        print("  MATERIAL", m.name, "use_nodes", m.use_nodes)
        if not m.use_nodes:
            continue
        for n in m.node_tree.nodes:
            print("    NODE type=%s idname=%s name=%s image=%s" % (
                n.type, n.bl_idname, n.name,
                getattr(getattr(n, "image", None), "name", None)))
        for l in m.node_tree.links:
            print("    LINK %s.%s -> %s.%s" % (
                l.from_node.name, l.from_socket.name, l.to_node.name, l.to_socket.name))
