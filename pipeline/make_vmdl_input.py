"""Blender script: emit a tiny 1 m cube as FBX into pipeline/vmdl/ for a
headless ResourceCompiler smoke test. Run headless:

  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" -b -P pipeline\\make_vmdl_input.py

Writes pipeline\\vmdl\\cube.fbx (and cube.obj as a fallback). Creates new files only.
"""
import os

import bpy

OUT = r"E:\koosh\Agents\scratch\cs2-decimation-proof\pipeline\vmdl"
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 0.5))
cube = bpy.context.active_object
cube.name = "smoke_cube"
bpy.ops.object.shade_flat()

# Source 2 treats +Z as up in .vmdl space; Blender is +Z up too, but FBX is Y-up,
# so use the axis conversion that keeps the cube upright in-editor.
bpy.ops.export_scene.fbx(
    filepath=os.path.join(OUT, "cube.fbx"),
    use_selection=True,
    apply_scale_options="FBX_SCALE_ALL",
    axis_forward="-Y",
    axis_up="Z",
    object_types={"MESH"},
    mesh_smooth_type="FACE",
)
bpy.ops.wm.obj_export(
    filepath=os.path.join(OUT, "cube.obj"),
    export_selected_objects=True,
    forward_axis="NEGATIVE_Y",
    up_axis="Z",
)
print("WROTE", os.path.join(OUT, "cube.fbx"))
