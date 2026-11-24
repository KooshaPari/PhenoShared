"""
dlod.py -- Decimation + high-to-low texture-bake LOD pipeline.

Runs INSIDE Blender (headless).  Everything that touches bpy lives here; the
image-space metric pass is pipeline/metrics.py.

    blender -b --factory-startup -P pipeline/dlod.py -- ^
        --input <file.glb|.gltf|.fbx|.obj|synthetic> --tag <name> ^
        --targets 10000,5000,2000,1000,500

Stages, in order, all in one process:
  prep   import/join/triangulate/normalize -> HIGH
  bake   per LOD: decimate -> UV -> high-to-low NORMAL/AO/DIFFUSE bake -> material
  export per LOD: .glb + .fbx (+ textures on disk)
  render HIGH and every LOD from identical camera/light/world
Then writes <outdir>/dlod_stage.json with counts, timings, bake settings, paths.

Design notes / deliberate choices
  * One shared camera+light rig is derived from the HIGH bounding box only, so
    every LOD is rendered with byte-identical framing.
  * LOD geometry is produced by iterative Decimate/COLLAPSE with
    use_collapse_triangulate, re-derived from HIGH on every iteration (never
    stacked), and the ratio is corrected until the result is <= target.
  * UVs: the imported UV set is preserved when it survives an overlap test,
    otherwise Smart UV Project.  Bakes always target a dedicated "UVBake" map so
    the albedo source UVs of HIGH are never disturbed.
  * Bakes use Cycles on CPU with selected-to-active projection.  Cage extrusion
    is retried while a sentinel-fill coverage test says islands are unfilled.
  * Renders have film_transparent=True: the alpha channel is the silhouette used
    for IoU, and RGB is composited over neutral grey for PSNR/SSIM.
"""

import os
import sys
import json
import time
import math
import argparse
import traceback

import bpy
import bmesh
import numpy as np
from mathutils import Vector, Matrix

# ----------------------------------------------------------------------------
# logging / timing
# ----------------------------------------------------------------------------

T0 = time.time()
STAGE_TIMES = []


def log(msg, *a):
    txt = msg % a if a else msg
    print("[dlod %7.2fs] %s" % (time.time() - T0, txt), flush=True)


class timed(object):
    def __init__(self, name):
        self.name = name

    def __enter__(self):
        self.t = time.time()
        log(">> %s", self.name)
        return self

    def __exit__(self, et, ev, tb):
        dt = time.time() - self.t
        STAGE_TIMES.append({"stage": self.name, "seconds": round(dt, 2)})
        log("<< %s  (%.2fs)", self.name, dt)
        return False


# ----------------------------------------------------------------------------
# args
# ----------------------------------------------------------------------------

def parse_args():
    argv = sys.argv
    argv = argv[argv.index("--") + 1:] if "--" in argv else []
    p = argparse.ArgumentParser(prog="dlod")
    p.add_argument("--input", default="synthetic",
                   help="model path (.glb/.gltf/.fbx/.obj) or 'synthetic'")
    p.add_argument("--tag", default=None, help="output folder name")
    p.add_argument("--outdir", default=None, help="default <root>/out/<tag>")
    p.add_argument("--targets", default="10000,5000,2000,1000,500")
    p.add_argument("--synthetic-tris", type=int, default=500000)
    p.add_argument("--tex", type=int, default=2048)
    p.add_argument("--bigtex", type=int, default=4096)
    p.add_argument("--bigtex-target", type=int, default=10000,
                   help="LOD that gets --bigtex instead of --tex")
    p.add_argument("--res", default="1280x720")
    p.add_argument("--render-samples", type=int, default=96)
    p.add_argument("--samples-normal", type=int, default=2)
    p.add_argument("--samples-ao", type=int, default=48)
    p.add_argument("--samples-diffuse", type=int, default=8)
    p.add_argument("--margin", type=int, default=16)
    p.add_argument("--maps", default="NORMAL,AO,DIFFUSE",
                   help="comma list of baked maps: any of NORMAL,AO,DIFFUSE")
    p.add_argument("--cage-scale", type=float, default=0.012,
                   help="cage extrusion as fraction of bbox diagonal")
    p.add_argument("--no-render", action="store_true")
    p.add_argument("--stage", default="all",
                   choices=["all", "prep", "bake", "export", "render"])
    p.add_argument("--workfile", default=None)
    p.add_argument("--keep-uv", default="auto", choices=["auto", "always", "never"])
    p.add_argument("--light-scale", type=float, default=1.0)
    return p.parse_args(argv)


ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))


# ----------------------------------------------------------------------------
# small bpy helpers
# ----------------------------------------------------------------------------

def deselect_all():
    for o in list(bpy.context.view_layer.objects):
        if o is None:
            continue
        try:
            o.select_set(False)
        except (ReferenceError, RuntimeError):
            pass


def activate(obj, select_only=True):
    if select_only:
        deselect_all()
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def mesh_objs():
    return [o for o in bpy.context.scene.objects if o.type == "MESH"]


def tri_count(obj):
    me = obj.data
    me.calc_loop_triangles()
    return len(me.loop_triangles)


def vert_count(obj):
    return len(obj.data.vertices)


def bbox_world(obj, depsgraph=None):
    mn = Vector((1e30, 1e30, 1e30))
    mx = Vector((-1e30, -1e30, -1e30))
    co = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
    obj.data.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    m = np.array(obj.matrix_world)
    co = co @ m[:3, :3].T + m[:3, 3]
    mn = co.min(axis=0)
    mx = co.max(axis=0)
    return Vector(mn.tolist()), Vector(mx.tolist())


def apply_all_modifiers(obj):
    activate(obj)
    for m in list(obj.modifiers):
        try:
            bpy.ops.object.modifier_apply(modifier=m.name)
        except RuntimeError as e:
            log("WARN modifier_apply(%s) failed: %s", m.name, e)


def new_object_from(obj, name):
    """Full copy of obj (mesh data duplicated) linked to the same collections."""
    dup = obj.copy()
    dup.data = obj.data.copy()
    dup.name = name
    dup.data.name = name + "_mesh"
    for c in obj.users_collection:
        c.objects.link(dup)
    return dup


def delete_object(obj):
    me = obj.data
    bpy.data.objects.remove(obj, do_unlink=True)
    if me.users == 0:
        bpy.data.meshes.remove(me)


def ensure_object_mode():
    if bpy.context.object and bpy.context.object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")


def tri_me(me):
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method="BEAUTY",
                          ngon_method="BEAUTY")
    bm.to_mesh(me)
    bm.free()
    me.update()


def shade_smooth_sharp(obj, angle_deg=45.0):
    """Smooth shading with sharp edges above angle_deg -> split normals."""
    me = obj.data
    n = len(me.polygons)
    me.polygons.foreach_set("use_smooth", np.ones(n, dtype=bool).tolist())
    me.update()
    activate(obj)
    try:
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="DESELECT")
        bpy.ops.mesh.select_mode(type="EDGE")
        bpy.ops.mesh.edges_select_sharp(sharpness=math.radians(angle_deg))
        bpy.ops.mesh.mark_sharp()
        bpy.ops.mesh.select_all(action="DESELECT")
        bpy.ops.object.mode_set(mode="OBJECT")
    except RuntimeError as e:
        log("WARN sharp-edge tagging failed: %s", e)
        ensure_object_mode()


# ----------------------------------------------------------------------------
# scene reset
# ----------------------------------------------------------------------------

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = "METRIC"
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    log("scene reset; engine=%s", sc.render.engine)


# ----------------------------------------------------------------------------
# import
# ----------------------------------------------------------------------------

def _import_one(path):
    ext = os.path.splitext(path)[1].lower()
    if ext in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=path)
    elif ext == ".fbx":
        bpy.ops.import_scene.fbx(filepath=path, use_custom_normals=True,
                                 ignore_leaf_bones=True)
    elif ext == ".obj":
        bpy.ops.wm.obj_import(filepath=path)
    elif ext == ".stl":
        try:
            bpy.ops.wm.stl_import(filepath=path)
        except AttributeError:
            bpy.ops.import_mesh.stl(filepath=path)
    elif ext == ".blend":
        bpy.ops.wm.open_mainfile(filepath=path)
    else:
        raise RuntimeError("unsupported import extension: %s" % ext)


def import_model(path):
    # Multiple meshes may be supplied as "a.stl|b.stl".
    for part in [p for p in path.split("|") if p.strip()]:
        _import_one(part.strip())


def join_all_meshes():
    objs = mesh_objs()
    if not objs:
        raise RuntimeError("import produced no mesh objects")
    deselect_all()
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active
    j.name = "HIGH"
    j.data.name = "HIGH_mesh"
    return j


def make_synthetic(target_tris):
    """Suzanne + Catmull-Clark subsurf, then a single correction decimate to hit
    the requested triangle count exactly-ish."""
    bpy.ops.mesh.primitive_monkey_add(size=2.0, location=(0, 0, 0))
    obj = bpy.context.view_layer.objects.active
    obj.name = "HIGH"
    base = len(obj.data.polygons)
    # pick subdivision level that lands at or above target
    lvl = 1
    while base * (4 ** lvl) * 2 < target_tris * 0.98 and lvl < 7:
        lvl += 1
    mod = obj.modifiers.new("subsurf", "SUBSURF")
    mod.levels = lvl
    mod.render_levels = lvl
    mod.subdivision_type = "CATMULL_CLARK"
    apply_all_modifiers(obj)
    tri_me(obj.data)
    n = tri_count(obj)
    log("synthetic: subsurf level %d -> %d tris (base faces %d)", lvl, n, base)
    if n > target_tris:
        ratio = float(target_tris) / float(n)
        for _ in range(6):
            dup = new_object_from(obj, "HIGH_tmp")
            m = dup.modifiers.new("d", "DECIMATE")
            m.decimate_type = "COLLAPSE"
            m.ratio = ratio
            m.use_collapse_triangulate = True
            apply_all_modifiers(dup)
            nn = tri_count(dup)
            if nn <= target_tris:
                # keep the corrected mesh
                old = obj.data
                obj.data = dup.data
                delete_object(dup)
                if old.users == 0:
                    bpy.data.meshes.remove(old)
                n = tri_count(obj)
                log("synthetic: corrected to %d tris (ratio %.5f)", n, ratio)
                break
            delete_object(dup)
            ratio *= (float(target_tris) / nn) * 0.995
    return obj


def normalize_mesh(obj, target_size=2.0):
    """Uniformly scale so the largest bbox axis is target_size, bbox centred on
    the origin, baked into vertex coordinates (object transform stays identity)."""
    me = obj.data
    co = np.empty(len(me.vertices) * 3, dtype=np.float32)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3).astype(np.float64)
    mn, mx = co.min(0), co.max(0)
    ctr = (mn + mx) * 0.5
    dim = mx - mn
    s = target_size / max(dim.max(), 1e-9)
    co = (co - ctr) * s
    me.vertices.foreach_set("co", co.astype(np.float32).ravel())
    me.update()
    obj.matrix_world = Matrix.Identity(4)
    log("normalized: src dims %.4f,%.4f,%.4f scale %.6f", dim[0], dim[1], dim[2], s)
    return s


# ----------------------------------------------------------------------------
# UV
# ----------------------------------------------------------------------------

def uv_overlap_ratio(obj, uv_name, samples=6, grid=192):
    """Sample barycentric points per triangle in UV space and compare summed
    triangle area against occupied cell area.  ~1.0 => no overlap, >>1 => overlap."""
    me = obj.data
    me.calc_loop_triangles()
    uvl = me.uv_layers.get(uv_name)
    if uvl is None:
        return 1e9
    uvd = uvl.data
    tris = me.loop_triangles
    if not len(tris):
        return 1e9
    rng = np.random.default_rng(1234)
    occ = np.zeros((grid, grid), dtype=bool)
    area_sum = 0.0
    for t in tris:
        li = t.loops
        uv = np.array([uvd[i].uv[:] for i in li], dtype=np.float64)
        a = abs((uv[1][0] - uv[0][0]) * (uv[2][1] - uv[0][1]) -
                (uv[2][0] - uv[0][0]) * (uv[1][1] - uv[0][1])) * 0.5
        area_sum += a
        w = rng.random((samples, 2))
        flip = w.sum(1) > 1.0
        w[flip] = 1.0 - w[flip]
        p = (uv[0][None, :] * (1 - w[:, 0:1] - w[:, 1:2]) +
             uv[1][None, :] * w[:, 0:1] + uv[2][None, :] * w[:, 1:2])
        gx = np.clip((p[:, 0] * grid).astype(int), 0, grid - 1)
        gy = np.clip((p[:, 1] * grid).astype(int), 0, grid - 1)
        occ[gy, gx] = True
    covered = occ.sum() / float(grid * grid)
    return float(area_sum / max(covered, 1e-9))


def uv_island_mask(obj, uv_name, size=512):
    me = obj.data
    me.calc_loop_triangles()
    uvl = me.uv_layers.get(uv_name)
    mask = np.zeros((size, size), dtype=bool)
    if uvl is None:
        return mask
    uvd = uvl.data
    for t in me.loop_triangles:
        uv = np.array([uvd[i].uv[:] for i in t.loops], dtype=np.float64)
        px = uv[:, 0] * size
        py = uv[:, 1] * size
        x0 = max(int(math.floor(px.min())), 0)
        x1 = min(int(math.ceil(px.max())) + 1, size)
        y0 = max(int(math.floor(py.min())), 0)
        y1 = min(int(math.ceil(py.max())) + 1, size)
        if x1 <= x0 or y1 <= y0:
            continue
        xs = np.arange(x0, x1) + 0.5
        ys = np.arange(y0, y1) + 0.5
        X, Y = np.meshgrid(xs, ys)
        def edge(ax, ay, bx, by):
            return (bx - ax) * (Y - ay) - (by - ay) * (X - ax)
        d1 = edge(px[0], py[0], px[1], py[1])
        d2 = edge(px[1], py[1], px[2], py[2])
        d3 = edge(px[2], py[2], px[0], py[0])
        has_neg = (d1 < 0) | (d2 < 0) | (d3 < 0)
        has_pos = (d1 > 0) | (d2 > 0) | (d3 > 0)
        inside = ~(has_neg & has_pos)
        mask[y0:y1, x0:x1] |= inside
    return mask


def prepare_uv(obj, mode, tag):
    me = obj.data
    info = {"existing_uvs": [l.name for l in me.uv_layers]}
    keep = None
    if mode in ("auto", "always") and me.uv_layers:
        name = me.uv_layers[0].name
        try:
            ov = uv_overlap_ratio(obj, name)
        except Exception as e:
            ov = 1e9
            log("WARN overlap test failed: %s", e)
        info["existing_overlap_ratio"] = round(float(ov), 4)
        if mode == "always" or ov <= 1.35:
            keep = name
    if keep is not None:
        info["uv_source"] = "preserved:" + keep
        log("%s: preserving UV set '%s' (overlap %.3f)", tag, keep,
            info.get("existing_overlap_ratio", -1))
    else:
        # Smart UV Project into a fresh bake layer.
        activate(obj)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(66.0),
                                 island_margin=0.02,
                                 area_weight=0.0,
                                 correct_aspect=True,
                                 scale_to_bounds=False)
        bpy.ops.object.mode_set(mode="OBJECT")
        keep = me.uv_layers[-1].name
        info["uv_source"] = "smart_uv_project"
        log("%s: smart UV project -> '%s'", tag, keep)
    # dedicated bake layer
    if "UVBake" in me.uv_layers:
        me.uv_layers.remove(me.uv_layers["UVBake"])
    bake = me.uv_layers.new(name="UVBake")
    uvs = np.empty(len(me.loops) * 2, dtype=np.float32)
    me.uv_layers[keep].data.foreach_get("uv", uvs)
    bake.data.foreach_set("uv", uvs)
    me.uv_layers.active = bake
    me.uv_layers["UVBake"].active_render = True
    me.uv_layers["UVBake"].active = True
    me.update()
    info["bake_uv"] = "UVBake"
    return info


# ----------------------------------------------------------------------------
# decimation
# ----------------------------------------------------------------------------

def decimate_to(src, target, name, max_iter=8):
    """Return a new object decimated from src with tris <= target."""
    n0 = tri_count(src)
    if n0 <= target:
        dup = new_object_from(src, name)
        return dup, {"requested": target, "source_tris": n0, "iterations": 0}

    ratio = float(target) / n0
    iters = 0
    best = None
    for _ in range(max_iter):
        iters += 1
        dup = new_object_from(src, name)
        m = dup.modifiers.new("decimate", "DECIMATE")
        m.decimate_type = "COLLAPSE"
        m.ratio = max(1e-7, min(1.0, ratio))
        m.use_collapse_triangulate = True
        apply_all_modifiers(dup)
        n = tri_count(dup)
        log("%s: attempt %d ratio %.6f -> %d tris", name, iters, ratio, n)
        if n <= target:
            if best is not None:
                delete_object(best)
            return dup, {"requested": target, "source_tris": n0,
                         "iterations": iters, "ratio": round(ratio, 6),
                         "result_tris": n}
        delete_object(dup)
        ratio *= (float(target) / n) * 0.997
    raise RuntimeError("decimation to %d tris failed for %s" % (target, name))


# ----------------------------------------------------------------------------
# bake
# ----------------------------------------------------------------------------

SENTINEL = {
    "NORMAL": (0.0, 0.0, 0.0),
    "AO": (0.0, 0.85, 0.0),
    "DIFFUSE": (0.85, 0.0, 0.85),
}

BAKE_STATE = {"extrusion": None, "coverage": []}


def make_image(name, size, sentinel, colorspace="sRGB"):
    img = bpy.data.images.get(name)
    if img is not None:
        bpy.data.images.remove(img)
    img = bpy.data.images.new(name, width=size, height=size, alpha=False,
                              float_buffer=False)
    # Colorspace MUST be set before the pixel buffer is written. Assigning it
    # afterwards silently resets a generated image to all-zero pixels.
    if img.colorspace_settings.name != colorspace:
        img.colorspace_settings.name = colorspace
    buf = np.empty((size * size * 4,), dtype=np.float32)
    buf[0::4] = sentinel[0]
    buf[1::4] = sentinel[1]
    buf[2::4] = sentinel[2]
    buf[3::4] = 1.0
    img.pixels.foreach_set(buf)
    # Do NOT pack here: a packed image saves its original sentinel bytes and
    # loses the bake result on export. Keep it as a generated image instead.
    return img


def image_array(img):
    w, h = img.size
    buf = np.empty((w * h * 4,), dtype=np.float32)
    img.pixels.foreach_get(buf)
    return buf.reshape((h, w, 4))


def resize_mask(mask, w, h):
    sh, sw = mask.shape
    yi = (np.arange(h, dtype=np.int64) * sh) // h
    xi = (np.arange(w, dtype=np.int64) * sw) // w
    return mask[np.ix_(yi, xi)]


def bake_coverage(img, sentinel, island_mask):
    """Fraction of texels inside UV islands that still hold the sentinel."""
    arr = image_array(img)
    w, h = img.size
    rgb = arr[:, :, :3]
    d = np.abs(rgb - np.array(sentinel, dtype=np.float32)).max(axis=2)
    sent = d < 0.004
    m = island_mask
    if m.shape != (h, w):
        m = resize_mask(m, w, h)
    if m.sum() == 0:
        return float(sent.mean())
    return float((sent & m).sum()) / float(m.sum())


def setup_bake_material(low, img, name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        if n.type != "BSDF_PRINCIPLED" and n.type != "OUTPUT_MATERIAL":
            nt.nodes.remove(n)
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.name = "BAKE_TARGET"
    tex.location = (-420, 240)
    tex.select = True
    nt.nodes.active = tex
    low.data.materials.clear()
    low.data.materials.append(mat)
    low.active_material = mat
    return mat


def set_bake_settings(scene, kind, samples, margin, cage, ray):
    r = scene.render
    r.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.seed = 0
    bk = r.bake
    bk.use_selected_to_active = kind in ("NORMAL", "DIFFUSE")
    bk.use_clear = False
    bk.margin = margin
    bk.margin_type = "EXTEND"
    bk.cage_extrusion = cage
    bk.max_ray_distance = ray
    bk.use_cage = False
    if kind == "DIFFUSE":
        bk.use_pass_direct = False
        bk.use_pass_indirect = False
        bk.use_pass_color = True
    bk.view_from = "ABOVE_SURFACE"


def bake_pass(low, high, kind, size, args, tag, island_mask):
    """Bake one map high->low.  Iterates cage extrusion until islands fill."""
    sentinel = SENTINEL[kind]
    img = make_image("%s_%s" % (tag, kind.lower()), size, sentinel,
                     colorspace="Non-Color" if kind in ("NORMAL", "AO") else "sRGB")
    setup_bake_material(low, img, "bakemat_%s_%s" % (tag, kind.lower()))
    samples = {"NORMAL": args.samples_normal, "AO": args.samples_ao,
               "DIFFUSE": args.samples_diffuse}[kind]

    mn, mx = bbox_world(high)
    diag = (mx - mn).length
    attempts = []
    base = args.cage_scale
    for mult in (1.0, 2.5, 5.0, 10.0):
        cage = diag * base * mult
        ray = max(diag * 0.5, cage * 3.0)
        attempts.append((cage, ray))

    best = None
    for idx, (cage, ray) in enumerate(attempts):
        set_bake_settings(bpy.context.scene, kind, samples, args.margin, cage, ray)
        # selection: high first, low last (active)
        deselect_all()
        high.hide_render = False
        low.hide_render = False
        high.select_set(True)
        low.select_set(True)
        bpy.context.view_layer.objects.active = low
        t = time.time()
        try:
            bpy.ops.object.bake(type=kind)
        except RuntimeError as e:
            log("WARN bake %s %s failed (cage %.4f): %s", tag, kind, cage, e)
            continue
        dt = time.time() - t
        cov = bake_coverage(img, sentinel, island_mask)
        log("bake %s %s: %dx%d cage=%.4f ray=%.4f %.1fs island_fill=%.2f%%",
            tag, kind, size, size, cage, ray, dt, (1.0 - cov) * 100.0)
        rec = {"cage_extrusion": round(cage, 6), "max_ray_distance": round(ray, 6),
               "seconds": round(dt, 2), "sentinel_fraction": round(cov, 5),
               "samples": samples}
        if best is None or cov < best[0]:
            best = (cov, rec)
        if cov < 0.008:
            break
    if best is None:
        raise RuntimeError("all bake attempts failed for %s %s" % (tag, kind))
    return img, best[1]


# ----------------------------------------------------------------------------
# material
# ----------------------------------------------------------------------------

def build_low_material(low, albedo, normal, ao, name, rough=0.55, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    for n in list(nt.nodes):
        if n not in (bsdf, out):
            nt.nodes.remove(n)

    def tex(img, x, y, noncol=False):
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = img
        n.location = (x, y)
        # Colorspace was set when the image was created; reassigning it here
        # would reset the baked pixel buffer to zero.
        return n

    if normal is not None:
        t_nrm = tex(normal, -900, 300, noncol=True)
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.location = (-560, 300)
        nmap.space = "TANGENT"
        nmap.inputs["Strength"].default_value = 1.0
        nt.links.new(t_nrm.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    if albedo is not None and ao is not None:
        # AO multiplied into albedo (typical for props that ship a baked AO map)
        t_alb = tex(albedo, -900, -260)
        t_ao = tex(ao, -900, 20, noncol=True)
        mix = nt.nodes.new("ShaderNodeMixRGB")
        mix.location = (-560, -160)
        mix.blend_type = "MULTIPLY"
        mix.inputs["Fac"].default_value = 1.0
        nt.links.new(t_alb.outputs["Color"], mix.inputs["Color1"])
        nt.links.new(t_ao.outputs["Color"], mix.inputs["Color2"])
        nt.links.new(mix.outputs["Color"], bsdf.inputs["Base Color"])
    elif albedo is not None:
        t_alb = tex(albedo, -900, -260)
        nt.links.new(t_alb.outputs["Color"], bsdf.inputs["Base Color"])
    elif ao is not None:
        t_ao = tex(ao, -900, 20, noncol=True)
        nt.links.new(t_ao.outputs["Color"], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = (0.62, 0.63, 0.65, 1.0)

    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metallic

    low.data.materials.clear()
    low.data.materials.append(mat)
    low.active_material = mat
    return mat


# ----------------------------------------------------------------------------
# render rig
# ----------------------------------------------------------------------------

VIEWS = [
    ("34front", 35.0, 16.0),
    ("side", 90.0, 6.0),
    ("rear", 208.0, 18.0),
]


def look_dir(az_deg, el_deg):
    az = math.radians(az_deg)
    el = math.radians(el_deg)
    return Vector((math.sin(az) * math.cos(el),
                   -math.cos(az) * math.cos(el),
                   math.sin(el)))


def setup_rig(bbox_mn, bbox_mx, res_x, res_y, light_scale):
    sc = bpy.context.scene
    ctr = (bbox_mn + bbox_mx) * 0.5
    ext = bbox_mx - bbox_mn
    # camera
    cam_data = bpy.data.cameras.new("Cam")
    cam_data.lens = 50.0
    cam_data.sensor_fit = "HORIZONTAL"
    cam_data.sensor_width = 36.0
    cam = bpy.data.objects.new("Cam", cam_data)
    sc.collection.objects.link(cam)
    sc.camera = cam

    # world: dim cool ambient so the silhouette reads without hdri
    world = bpy.data.worlds.new("W")
    sc.world = world
    world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes.get("Background") or nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.055, 0.065, 0.085, 1.0)
    bg.inputs["Strength"].default_value = 1.0

    # lights, fixed in world space, energies scaled to model size
    def light(name, loc, energy, size, color=(1, 1, 1)):
        ld = bpy.data.lights.new(name, "AREA")
        ld.shape = "SQUARE"
        ld.size = size
        ld.energy = energy * light_scale
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        sc.collection.objects.link(lo)
        lo.location = Vector(loc)
        d = (ctr - Vector(loc)).normalized()
        lo.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
        return lo

    s = max(ext)
    lights = [
        light("Key", (1.9 * s, -2.3 * s, 2.1 * s), 900.0, 1.5 * s, (1.0, 0.97, 0.92)),
        light("Fill", (-2.2 * s, -1.6 * s, 0.7 * s), 260.0, 2.6 * s, (0.82, 0.88, 1.0)),
        light("Rim", (-0.9 * s, 2.6 * s, 1.7 * s), 700.0, 1.2 * s, (0.85, 0.92, 1.0)),
    ]

    r = sc.render
    r.resolution_x = res_x
    r.resolution_y = res_y
    r.resolution_percentage = 100
    r.film_transparent = True
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = "RGBA"
    r.image_settings.color_depth = "8"
    r.image_settings.compression = 15
    r.use_persistent_data = False
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = 0.0
    sc.display_settings.display_device = "sRGB"

    sc.cycles.device = "CPU"
    sc.cycles.samples = 0  # set later
    sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.015
    sc.cycles.max_bounces = 6
    sc.cycles.diffuse_bounces = 3
    sc.cycles.glossy_bounces = 3
    sc.cycles.transmission_bounces = 2
    try:
        sc.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception as e:
        log("WARN denoiser unavailable: %s", e)
    try:
        sc.cycles.texture_limit_render = "2048"
    except Exception:
        pass
    return cam, ctr, ext, lights


def frame_camera(cam, ctr, ext, az, el, res_x, res_y):
    d = look_dir(az, el)
    quat = (-d).to_track_quat("-Z", "Y")
    R = quat.to_matrix()
    right = R @ Vector((1, 0, 0))
    up = R @ Vector((0, 1, 0))
    fwd = R @ Vector((0, 0, -1))  # view direction
    lens = cam.data.lens
    half_sensor = cam.data.sensor_width * 0.5
    tan_hx = half_sensor / lens
    tan_hy = tan_hx * (float(res_y) / float(res_x))
    # bbox corners relative to centre
    corners = []
    for sx in (-0.5, 0.5):
        for sy in (-0.5, 0.5):
            for sz in (-0.5, 0.5):
                corners.append(Vector((sx * ext.x, sy * ext.y, sz * ext.z)))
    ex = max(abs(c.dot(right)) for c in corners) * 2.0
    ey = max(abs(c.dot(up)) for c in corners) * 2.0
    depth = max(abs(c.dot(fwd)) for c in corners)
    dist = max(ex / (2.0 * tan_hx), ey / (2.0 * tan_hy)) * 1.12 + depth
    cam.location = ctr - fwd * dist
    cam.rotation_euler = quat.to_euler()
    cam.data.clip_start = max(dist * 0.01, 0.01)
    cam.data.clip_end = dist * 20.0
    return dist


def render_views(model_obj, out_prefix, cam, ctr, ext, args, res_x, res_y,
                 views=VIEWS):
    sc = bpy.context.scene
    sc.cycles.samples = args.render_samples
    # Isolate the object under test: every other mesh is hidden from render.
    for o in sc.objects:
        if o.type == "MESH":
            o.hide_render = (o != model_obj)
    model_obj.hide_render = False
    bpy.context.view_layer.update()
    os.makedirs(os.path.dirname(out_prefix), exist_ok=True)
    paths = []
    for name, az, el in views:
        frame_camera(cam, ctr, ext, az, el, res_x, res_y)
        p = "%s_%s.png" % (out_prefix, name)
        sc.render.filepath = p
        t = time.time()
        bpy.ops.render.render(write_still=True)
        log("render %s (%.1fs)", p, time.time() - t)
        paths.append(p)
    return paths


def mean_luma(path):
    arr = image_rgba(path)
    a = arr[:, :, 3] > 0.5
    if a.sum() == 0:
        return 0.0
    return float(arr[:, :, :3][a].mean())


def image_rgba(path):
    """Load a saved PNG back as float array (0..1) with numpy (sRGB bytes/255)."""
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    buf = np.empty((w * h * 4,), dtype=np.float32)
    img.pixels.foreach_get(buf)
    arr = buf.reshape((h, w, 4))
    bpy.data.images.remove(img)
    return arr


# ----------------------------------------------------------------------------
# export
# ----------------------------------------------------------------------------

def export_lod(obj, lod_dir, tag, tri_target):
    os.makedirs(lod_dir, exist_ok=True)
    m = obj.active_material
    texdir = os.path.join(lod_dir, "tex")
    os.makedirs(texdir, exist_ok=True)
    tex_bytes = 0
    tex_info = []
    if m and m.use_nodes:
        for n in m.node_tree.nodes:
            if n.type == "TEX_IMAGE" and n.image is not None:
                img = n.image
                path = os.path.join(texdir, "%s.png" % img.name)
                img.filepath_raw = path
                img.file_format = "PNG"
                try:
                    img.save()
                    tex_bytes += os.path.getsize(path)
                    tex_info.append({"name": img.name,
                                     "path": os.path.relpath(path, ROOT),
                                     "bytes": os.path.getsize(path),
                                     "size": list(img.size)})
                except Exception as e:
                    log("WARN could not save image %s: %s", img.name, e)

    activate(obj)
    glb = os.path.join(lod_dir, "lod_%d.glb" % tri_target)
    try:
        bpy.ops.export_scene.gltf(
            filepath=glb, export_format="GLB", use_selection=True,
            export_apply=True, export_yup=True, export_normals=True,
            export_tangents=True, export_texcoords=True,
            export_materials="EXPORT", export_image_format="AUTO",
            export_animations=False, export_cameras=False, export_lights=False,
            export_extras=False, export_skins=False, export_morph=False)
    except Exception as e:
        log("WARN glb export failed: %s", e)
        glb = None

    fbx = os.path.join(lod_dir, "lod_%d.fbx" % tri_target)
    try:
        bpy.ops.export_scene.fbx(
            filepath=fbx, use_selection=True, object_types={"MESH"},
            use_mesh_modifiers=True, path_mode="COPY", embed_textures=True,
            use_tspace=True, use_triangles=True, mesh_smooth_type="OFF",
            apply_scale_options="FBX_SCALE_ALL")
    except Exception as e:
        log("WARN fbx export failed: %s", e)
        fbx = None

    return {
        "dir": os.path.relpath(lod_dir, ROOT),
        "glb": os.path.relpath(glb, ROOT) if glb else None,
        "glb_bytes": os.path.getsize(glb) if glb and os.path.exists(glb) else 0,
        "fbx": os.path.relpath(fbx, ROOT) if fbx else None,
        "fbx_bytes": os.path.getsize(fbx) if fbx and os.path.exists(fbx) else 0,
        "textures": tex_info,
        "texture_bytes": tex_bytes,
    }


# ----------------------------------------------------------------------------
# main
# ----------------------------------------------------------------------------

def main():
    args = parse_args()
    if args.input == "synthetic":
        tag = args.tag or "synthetic"
    else:
        tag = args.tag or os.path.splitext(os.path.basename(args.input))[0]
    outdir = args.outdir or os.path.join(ROOT, "out", tag)
    outdir = os.path.abspath(outdir)
    os.makedirs(outdir, exist_ok=True)
    os.makedirs(os.path.join(outdir, "renders"), exist_ok=True)
    rx, ry = [int(v) for v in args.res.lower().split("x")]
    targets = [int(t) for t in args.targets.split(",") if t.strip()]

    log("tag=%s outdir=%s targets=%s", tag, outdir, targets)
    report = {
        "tool": "dlod.py",
        "blender": bpy.app.version_string,
        "tag": tag,
        "input": args.input,
        "args": vars(args),
        "targets": targets,
        "started_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "outdir": os.path.relpath(outdir, ROOT),
        "lod": {},
        "errors": [],
    }

    reset_scene()
    scene = bpy.context.scene

    # ---------------- prep ----------------
    with timed("prep:import"):
        if args.input == "synthetic":
            high = make_synthetic(args.synthetic_tris)
            report["source"] = {"kind": "synthetic",
                                "generator": "Suzanne + Catmull-Clark subsurf",
                                "target_tris": args.synthetic_tris}
        else:
            import_model(os.path.abspath(args.input))
            high = join_all_meshes()
            report["source"] = {"kind": "file",
                                "path": os.path.abspath(args.input),
                                "bytes": os.path.getsize(args.input)}

    with timed("prep:cleanup"):
        ensure_object_mode()
        # remove non-mesh leftovers
        for o in list(scene.objects):
            if o.type not in ("MESH", "CAMERA", "LIGHT"):
                bpy.data.objects.remove(o, do_unlink=True)
        activate(high)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        high.name = "HIGH"
        tri_me(high.data)
        # recompute normals outward only when clearly consistent-needed
        try:
            bpy.ops.object.mode_set(mode="EDIT")
            bpy.ops.mesh.select_all(action="SELECT")
            bpy.ops.mesh.normals_make_consistent(inside=False)
            bpy.ops.object.mode_set(mode="OBJECT")
        except RuntimeError as e:
            log("WARN normals_make_consistent: %s", e)
            ensure_object_mode()
        normalize_mesh(high, 2.0)
        shade_smooth_sharp(high, 45.0)
        n_high = tri_count(high)
        v_high = vert_count(high)
        report["high"] = {"tris": n_high, "verts": v_high,
                          "materials": len(high.data.materials),
                          "uv_layers": [l.name for l in high.data.uv_layers]}
        log("HIGH: %d tris, %d verts", n_high, v_high)

    bbox_mn, bbox_mx = bbox_world(high)
    ext = bbox_mx - bbox_mn
    ctr = (bbox_mn + bbox_mx) * 0.5
    report["high"]["bbox_min"] = [round(v, 5) for v in bbox_mn]
    report["high"]["bbox_max"] = [round(v, 5) for v in bbox_mx]

    # scene-level render/cycles tuning happens in the rig
    cam, ctr, ext, lights = setup_rig(bbox_mn, bbox_mx, rx, ry, args.light_scale)
    # keep high's original material reference for the HIGH render
    high_mat = high.active_material.name if high.active_material else None

    # ---------------- bake ----------------
    lows = {}
    if args.stage in ("all", "prep", "bake"):
        for T in targets:
            with timed("bake:%d" % T):
                try:
                    lod = bake_one_lod(high, T, args, tag, outdir,
                                       n_high, report)
                    lows[T] = lod
                except Exception as e:
                    log("ERROR LOD %d failed: %s", T, e)
                    traceback.print_exc()
                    report["errors"].append({"lod": T, "error": str(e),
                                             "trace": traceback.format_exc()[-2000:]})

    # ---------------- export ----------------
    if args.stage in ("all", "export") and lows:
        for T in sorted(lows):
            with timed("export:%d" % T):
                obj = lows[T]["obj"]
                lod_dir = os.path.join(outdir, "lod_%d" % T)
                info = export_lod(obj, lod_dir, tag, T)
                lows[T]["export"] = info
                report["lod"][str(T)] = slim_lod(lows[T])
                log("exported %d -> %s (%d bytes glb)", T, info["glb"],
                    info["glb_bytes"])

    # ---------------- render ----------------
    if not args.no_render and args.stage in ("all", "render"):
        with timed("render:high"):
            rend = os.path.join(outdir, "renders")
            high_paths = render_views(high, os.path.join(rend, "HIGH"), cam, ctr,
                                      ext, args, rx, ry)
            luma = mean_luma(high_paths[0])
            log("HIGH mean luma %.4f", luma)
            for _ in range(3):
                if luma <= 0.001 or (0.20 <= luma <= 0.52):
                    break
                scale = max(0.15, min(6.0, 0.35 / luma))
                log("re-exposing lights by %.3f (luma %.3f)", scale, luma)
                for L in lights:
                    L.data.energy *= scale
                high_paths = render_views(high, os.path.join(rend, "HIGH"), cam,
                                          ctr, ext, args, rx, ry)
                luma = mean_luma(high_paths[0])
                log("HIGH mean luma after fix %.4f", luma)
            report["renders"] = {"HIGH": [os.path.relpath(p, ROOT) for p in high_paths],
                                 "mean_luma_high": round(luma, 4)}
            if high_mat:
                report["renders"]["high_material"] = high_mat

        for T in sorted(lows):
            with timed("render:%d" % T):
                obj = lows[T]["obj"]
                p = render_views(obj, os.path.join(rend, "LOD_%d" % T), cam, ctr,
                                 ext, args, rx, ry)
                report["renders"]["LOD_%d" % T] = [os.path.relpath(x, ROOT) for x in p]
                report["lod"].setdefault(str(T), {})["renders"] = \
                    [os.path.relpath(x, ROOT) for x in p]

    # ---------------- wrap up ----------------
    report["stage_timings"] = STAGE_TIMES
    report["total_seconds"] = round(time.time() - T0, 1)
    stage_json = os.path.join(outdir, "dlod_stage.json")
    with open(stage_json, "w") as f:
        json.dump(report, f, indent=1)
    log("wrote %s", stage_json)

    # final .blend for inspection / re-render
    try:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(outdir, "work.blend"),
                                    compress=True)
        log("saved work.blend")
    except Exception as e:
        log("WARN could not save work.blend: %s", e)

    log("DONE total %.1fs", time.time() - T0)
    print("DLOD_OK", stage_json, flush=True)


def slim_lod(lod):
    d = {k: v for k, v in lod.items() if k != "obj"}
    return d


def bake_one_lod(high, T, args, tag, outdir, n_high, report):
    """Decimate + UV + bake + material for a single triangle target."""
    name = "LOD_%d" % T
    lod, dinfo = decimate_to(high, T, name)
    n = tri_count(lod)
    v = vert_count(lod)
    log("%s: %d tris / %d verts", name, n, v)
    shade_smooth_sharp(lod, 45.0)
    uvinfo = prepare_uv(lod, args.keep_uv, name)
    size = args.bigtex if T >= args.bigtex_target else args.tex
    island = uv_island_mask(lod, "UVBake", size=min(size, 1024))

    # hide everything except high + this lod for clean bake rays
    for o in bpy.context.scene.objects:
        if o.type == "MESH":
            o.hide_render = True
    high.hide_render = False
    lod.hide_render = False

    bakes = {}
    imgs = {"NORMAL": None, "AO": None, "DIFFUSE": None}
    maplist = [m.strip().upper() for m in args.maps.split(",") if m.strip()]
    for kind in maplist:
        with timed("bake:%d:%s" % (T, kind.lower())):
            img, rec = bake_pass(lod, high, kind, size, args, name, island)
            imgs[kind] = img
            bakes[kind] = rec

    build_low_material(lod, imgs["DIFFUSE"], imgs["NORMAL"], imgs["AO"],
                       "mat_%s" % name)
    high.hide_render = False
    lod.hide_render = False

    return {
        "obj": lod,
        "target_tris": T,
        "tris": n,
        "verts": v,
        "source_tris": n_high,
        "reduction_ratio": round(float(n_high) / float(max(n, 1)), 2),
        "reduction_pct": round(100.0 * (1.0 - float(n) / float(max(n_high, 1))), 2),
        "decimate": dinfo,
        "uv": uvinfo,
        "tex_size": size,
        "bakes": bakes,
        "material": lod.active_material.name,
    }


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        print("DLOD_FAIL", flush=True)
        sys.exit(1)
