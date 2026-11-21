"""Diagnose the flat normal bake and test two fixes.

Run: blender -b out/<tag>/work.blend -P pipeline/bake_test.py
Prints image statistics only; writes out/<tag>/bake_test_*.png.
"""

import os
import numpy as np
import bpy

HERE = os.path.dirname(os.path.abspath(bpy.data.filepath))
high = bpy.data.objects["HIGH"]
low = bpy.data.objects["LOD_2000"]

print("UVS", [(l.name, l.active_render) for l in low.data.uv_layers])
print("ACTIVE_UV", low.data.uv_layers.active.name if low.data.uv_layers.active else None)
print("HIGH_SELECTABLE", high.hide_get(), high.hide_render)
print("LOW_SELECTABLE", low.hide_get(), low.hide_render)


def setup_mat(obj, img):
    mat = bpy.data.materials.new("bake_test_mat")
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        if n.type not in ("BSDF_PRINCIPLED", "OUTPUT_MATERIAL"):
            nt.nodes.remove(n)
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.select = True
    nt.nodes.active = tex
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    obj.active_material = mat


def stats(img, name):
    arr = np.array(img.pixels[:], dtype=np.float32).reshape(-1, 4)[:, :3]
    neutral = np.abs(arr - np.array([0.5, 0.5, 1.0], dtype=np.float32)).max(axis=1)
    print("STATS", name, "min", arr.min(0).round(3), "max", arr.max(0).round(3),
          "mean", arr.mean(0).round(3), "frac_nonneutral",
          round(float((neutral > 0.01).mean()), 4), flush=True)


def select_only(a, b):
    bpy.ops.object.select_all(action="DESELECT")
    a.select_set(True)
    b.select_set(True)
    bpy.context.view_layer.objects.active = b


def bake(img, selected_to_active, kind="NORMAL"):
    bpy.context.scene.render.engine = "CYCLES"
    bpy.context.scene.cycles.device = "CPU"
    bpy.context.scene.cycles.samples = 2
    bk = bpy.context.scene.render.bake
    bk.use_selected_to_active = selected_to_active
    bk.use_cage = False
    bk.cage_extrusion = 0.05
    bk.max_ray_distance = 2.0
    bk.margin = 8
    bk.use_clear = False
    bpy.ops.object.bake(type=kind)


# Test 1: classic selected-to-active against HIGH
img1 = bpy.data.images.new("BAKE_TEST_1", 512, 512, alpha=False)
setup_mat(low, img1)
for o in bpy.context.scene.objects:
    if o.type == "MESH":
        o.hide_render = o not in (high, low)
high.hide_render = False
low.hide_render = False
select_only(high, low)
bake(img1, True)
stats(img1, "selected_to_active")

# Test 2: copy HIGH loop normals onto LOW with Data Transfer, then self-bake
for m in list(low.modifiers):
    low.modifiers.remove(m)
dt = low.modifiers.new("dt_normals", "DATA_TRANSFER")
dt.object = high
dt.use_loop_data = True
dt.data_types_loops = {"CUSTOM_NORMAL"}
dt.loop_mapping = "POLYINTERP_NEAREST"
bpy.context.view_layer.objects.active = low
bpy.ops.object.modifier_apply(modifier=dt.name)

img2 = bpy.data.images.new("BAKE_TEST_2", 512, 512, alpha=False)
setup_mat(low, img2)
select_only(low, low)
bake(img2, False)
stats(img2, "data_transfer_self_bake")

for img, nm in ((img1, "bake_test_1.png"), (img2, "bake_test_2.png")):
    img.filepath_raw = os.path.join(HERE, nm)
    img.file_format = "PNG"
    img.save()
print("BAKE_TEST_DONE", flush=True)
