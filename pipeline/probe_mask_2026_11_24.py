"""Colour-coded confirmation of the barrel + plate selections, 2026-11-24.

Whole model in clay grey, candidate barrel in red, base plate in blue.
Renders 34front and rear so both ends are identifiable.
"""
import bpy, bmesh, os, sys
import numpy as np
from types import SimpleNamespace

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod

SRC = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")
OUT = os.path.join(ROOT, "out", "t72b", "probe")

# barrel capsule from probe_barrel_negx: axis y=0.0554x+0.1398 z=-0.0843x+0.4151
FY = (0.0554, 0.1398)
FZ = (-0.0843, 0.4151)


def barrel_mask(co):
    dy = co[:, 1] - (FY[0] * co[:, 0] + FY[1])
    dz = co[:, 2] - (FZ[0] * co[:, 0] + FZ[1])
    r = np.sqrt(dy * dy + dz * dz)
    return (co[:, 0] < -1.6) & (co[:, 0] > -5.2) & (r < 0.34)


def plate_mask(co):
    return (co[:, 2] < -0.35) | ((co[:, 0] > 0.6) & (co[:, 2] < 0.26))


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
if len(objs) > 1:
    bpy.ops.object.join()
src = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

co = np.empty(len(src.data.vertices) * 3, dtype=np.float32)
src.data.vertices.foreach_get("co", co)
co = co.reshape(-1, 3).astype(np.float64)
bmask = barrel_mask(co)
pmask = plate_mask(co) & ~bmask

# material slots: 0 clay, 1 red, 2 blue
mats = []
for nm, rgb in (("clay", (0.42, 0.43, 0.45)), ("red", (0.9, 0.05, 0.05)), ("blue", (0.05, 0.2, 0.9))):
    m = bpy.data.materials.new("M_" + nm)
    m.use_nodes = True
    bs = next(x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
    bs.inputs["Base Color"].default_value = (rgb[0], rgb[1], rgb[2], 1.0)
    em = bs.inputs.get("Emission Color")
    if em is not None and nm != "clay":
        em.default_value = (rgb[0], rgb[1], rgb[2], 1.0)
        bs.inputs["Emission Strength"].default_value = 1.6
    mats.append(m)

src.data.materials.clear()
for m in mats:
    src.data.materials.append(m)
for p in src.data.polygons:
    idx = [src.data.vertices[v].index for v in p.vertices]
    p.material_index = 1 if any(bmask[i] for i in idx) else (2 if any(pmask[i] for i in idx) else 0)

mn, mx = dlod.bbox_world(src)
cam, ctr, ext, lights = dlod.setup_rig(mn, mx, 1280, 720, 2.0)
args = SimpleNamespace(render_samples=24)
views = [("34front", 35.0, 16.0), ("rear", 215.0, 16.0), ("side", 90.0, 8.0)]
paths = dlod.render_views(src, os.path.join(OUT, "MASK"), cam, ctr, ext, args, 1280, 720, views=views)
print("RENDERED", paths, flush=True)
print("BARREL_VERT_FRACTION %.4f PLATE %.4f" % (bmask.mean(), pmask.mean()), flush=True)
print("DONE_MASK", flush=True)
