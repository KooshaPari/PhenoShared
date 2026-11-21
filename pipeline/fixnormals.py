"""
fixnormals.py -- repair high-to-low tangent-space normal maps that bake wrong.

Diagnosis behind this script
  The original bake used Cycles selected-to-active with a cage.  The measured
  normal maps are far from neutral in the blue channel (LOD_10000 mean
  (0.044, 0.043, 0.072); LOD_2000 mean (0.175, 0.172, 0.299) against a correct
  ~(0.5, 0.5, 1.0)), i.e. the recorded normals point mostly sideways or are
  inverted.  That is a tangent-basis / projection problem on the LOW side, not a
  material problem: the shading normals of a heavily decimated mesh are a poor
  basis to express high-poly detail in, and cage projection then encodes the
  error.  Result: dark, faceted shading.

Fix (per-instruction route)
  1. recalculate the LOD normals outward
  2. Data Transfer CUSTOM_NORMAL from HIGH to the LOD  (accurate per-vertex
     basis, no ray projection, no cage)
  3. self-bake NORMAL from the LOD to the LOD            (records the delta
     between transferred normals and the LOD's own split normals)
  4. clear the custom normals                            (so the map is not
     applied twice at render time)
  5. re-render the same 3 views, plus a clay (no normal map) reference, and
     compare mean luma numerically.

Usage (run inside Blender):
  blender -b out/epic_body/work.blend -P pipeline/fixnormals.py -- ^
      --outdir out/epic_body --targets 10000,2000 --tex 1024 --samples 32
"""

import os
import sys
import json
import time
import math
import argparse
import traceback

import bpy
import numpy as np
from mathutils import Vector

T0 = time.time()


def log(msg, *a):
    print("[fixn %6.2fs] %s" % (time.time() - T0, (msg % a) if a else msg),
          flush=True)


def parse_args():
    argv = sys.argv
    argv = argv[argv.index("--") + 1:] if "--" in argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--outdir", required=True)
    p.add_argument("--high", default="HIGH")
    p.add_argument("--targets", default="10000,2000")
    p.add_argument("--tex", type=int, default=1024)
    p.add_argument("--samples", type=int, default=32)
    p.add_argument("--views", default="34front:35:16,side:90:6,rear:208:18")
    return p.parse_args(argv)


def activate(obj):
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def mesh_bbox(obj):
    co = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
    obj.data.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    m = np.array(obj.matrix_world)
    co = co @ m[:3, :3].T + m[:3, 3]
    return Vector(co.min(0).tolist()), Vector(co.max(0).tolist())


def recalc_outside(obj):
    activate(obj)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")


def transfer_custom_normals(low, high):
    """Data Transfer CUSTOM_NORMAL high -> low, applied.  No rays, no cage."""
    activate(low)
    for m in list(low.modifiers):
        low.modifiers.remove(m)
    m = low.modifiers.new("dt_normals", "DATA_TRANSFER")
    m.object = high
    m.use_object_transform = True
    m.use_loop_data = True
    m.data_types_loops = {"CUSTOM_NORMAL"}
    m.loop_mapping = "POLYINTERP_NEAREST"
    m.max_distance = 1e6
    m.use_max_distance = False
    bpy.ops.object.modifier_apply(modifier=m.name)
    return low.data.has_custom_normals


def make_bake_image(name, size):
    old = bpy.data.images.get(name)
    if old is not None:
        bpy.data.images.remove(old)
    img = bpy.data.images.new(name, width=size, height=size, alpha=False,
                              float_buffer=False)
    buf = np.empty((size * size * 4,), dtype=np.float32)
    buf[0::4] = 0.5
    buf[1::4] = 0.5
    buf[2::4] = 1.0
    buf[3::4] = 1.0
    img.pixels.foreach_set(buf)
    try:
        img.colorspace_settings.name = "Non-Color"
    except Exception:
        pass
    return img


def set_bake_target(low, img):
    """Ensure low's material has img as the active image-texture node."""
    mat = low.active_material
    if mat is None:
        mat = bpy.data.materials.new("bake")
        mat.use_nodes = True
        low.data.materials.append(mat)
        low.active_material = mat
    nt = mat.node_tree
    node = None
    for n in nt.nodes:
        if n.type == "TEX_IMAGE" and n.image == img:
            node = n
            break
    if node is None:
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = img
        node.location = (-1200, 600)
    for n in nt.nodes:
        n.select = False
    node.select = True
    nt.nodes.active = node
    return mat


def self_bake_normal(low, img, samples, margin=16):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = False
    bk = sc.render.bake
    bk.use_selected_to_active = False
    bk.use_clear = False
    bk.margin = margin
    bk.margin_type = "EXTEND"
    bk.normal_space = "TANGENT"
    bk.cage_extrusion = 0.0
    bk.max_ray_distance = 0.0
    bk.use_cage = False
    bk.target = "IMAGE_TEXTURES"
    low.hide_render = False
    low.hide_viewport = False
    activate(low)
    t = time.time()
    bpy.ops.object.bake(type="NORMAL")
    return time.time() - t


def clear_custom_normals(obj):
    activate(obj)
    try:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
        return True
    except RuntimeError as e:
        log("WARN clear custom normals: %s", e)
        return False


def load_rgba(path):
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    buf = np.empty((w * h * 4,), dtype=np.float32)
    img.pixels.foreach_get(buf)
    arr = buf.reshape((h, w, 4)).copy()
    bpy.data.images.remove(img)
    return arr


def mean_luma(path):
    a = load_rgba(path)
    m = a[:, :, 3] > 0.5
    if m.sum() == 0:
        return 0.0
    return float(a[:, :, :3][m].mean())


def look_dir(az, el):
    az, el = math.radians(az), math.radians(el)
    return Vector((math.sin(az) * math.cos(el),
                   -math.cos(az) * math.cos(el), math.sin(el)))


def frame_camera(cam, ctr, ext, az, el, rx, ry):
    d = look_dir(az, el)
    quat = (-d).to_track_quat("-Z", "Y")
    R = quat.to_matrix()
    right, up = R @ Vector((1, 0, 0)), R @ Vector((0, 1, 0))
    fwd = R @ Vector((0, 0, -1))
    tan_hx = cam.data.sensor_width * 0.5 / cam.data.lens
    tan_hy = tan_hx * float(ry) / float(rx)
    ex = ey = 0.0
    for sx in (-0.5, 0.5):
        for sy in (-0.5, 0.5):
            for sz in (-0.5, 0.5):
                c = Vector((sx * ext.x, sy * ext.y, sz * ext.z))
                ex = max(ex, abs(c.dot(right)))
                ey = max(ey, abs(c.dot(up)))
    ex *= 2.0
    ey *= 2.0
    depth = max(abs(Vector((sx * ext.x, sy * ext.y, sz * ext.z)).dot(fwd))
                for sx in (-0.5, 0.5) for sy in (-0.5, 0.5)
                for sz in (-0.5, 0.5))
    dist = max(ex / (2 * tan_hx), ey / (2 * tan_hy)) * 1.12 + depth
    cam.location = ctr - fwd * dist
    cam.rotation_euler = quat.to_euler()
    cam.data.clip_start = max(dist * 0.01, 0.01)
    cam.data.clip_end = dist * 20.0


def render_set(obj, cam, ctr, ext, views, rx, ry, prefix, samples):
    sc = bpy.context.scene
    sc.cycles.samples = samples
    for o in sc.objects:
        if o.type == "MESH":
            o.hide_render = (o != obj)
    obj.hide_render = False
    os.makedirs(os.path.dirname(prefix), exist_ok=True)
    out = []
    for name, az, el in views:
        frame_camera(cam, ctr, ext, az, el, rx, ry)
        p = "%s_%s.png" % (prefix, name)
        sc.render.filepath = p
        bpy.ops.render.render(write_still=True)
        out.append(p)
        log("render %s", p)
    return out


def normal_node(mat):
    if mat is None or not mat.use_nodes:
        return None, None
    for n in mat.node_tree.nodes:
        if n.type == "NORMAL_MAP":
            return n, mat.node_tree
    return None, mat.node_tree


def main():
    args = parse_args()
    outdir = os.path.abspath(args.outdir)
    targets = [int(t) for t in args.targets.split(",") if t.strip()]
    views = []
    for spec in args.views.split(","):
        n, az, el = spec.split(":")
        views.append((n, float(az), float(el)))

    sc = bpy.context.scene
    rx, ry = sc.render.resolution_x, sc.render.resolution_y
    high = bpy.data.objects.get(args.high)
    if high is None:
        raise RuntimeError("no object named %r" % args.high)
    cam = sc.camera
    if cam is None:
        raise RuntimeError("no camera in scene")
    mn, mx = mesh_bbox(high)
    ctr = (mn + mx) * 0.5
    ext = mx - mn
    report = {"tool": "fixnormals.py", "blender": bpy.app.version_string,
              "high": high.name, "high_tris": (high.data.calc_loop_triangles() or
                                               len(high.data.loop_triangles)),
              "attempts": {}, "renders": {}, "luma": {}}

    for T in targets:
        lod = bpy.data.objects.get("LOD_%d" % T)
        if lod is None:
            log("missing LOD_%d, skipped", T)
            continue
        rec = {}
        rec["tris"] = len(lod.data.polygons)
        log("== LOD_%d (%d faces) ==", T, rec["tris"])
        # 1. outward normals
        recalc_outside(lod)
        # 2. custom normals from HIGH
        got = transfer_custom_normals(lod, high)
        rec["custom_normals_transferred"] = bool(got)
        log("LOD_%d custom normals transferred: %s", T, got)
        # 3. self-bake
        img = make_bake_image("LOD_%d_normal_dt" % T, args.tex)
        mat = set_bake_target(lod, img)
        high.hide_render = True
        dt = self_bake_normal(lod, img, samples=1)
        rec["bake_seconds"] = round(dt, 2)
        arr = load_rgba_array(img)
        rgb = arr[:, :, :3]
        rec["map_mean_before_clear"] = [round(float(x), 4) for x in rgb.reshape(-1, 3).mean(0)]
        rec["frac_near_neutral"] = round(float(
            (np.abs(rgb - np.array([0.5, 0.5, 1.0])).max(axis=2) < 0.08).mean()), 4)
        log("LOD_%d baked normal map mean %s (%.1f%% near-neutral)", T,
            rec["map_mean_before_clear"], rec["frac_near_neutral"] * 100)
        # 4. clear custom normals
        rec["custom_normals_cleared"] = clear_custom_normals(lod)
        # save the repaired map
        texdir = os.path.join(outdir, "lod_%d" % T, "tex")
        os.makedirs(texdir, exist_ok=True)
        png = os.path.join(texdir, "LOD_%d_normal_dt.png" % T)
        img.filepath_raw = png
        img.file_format = "PNG"
        img.save()
        rec["map"] = png
        rec["map_bytes"] = os.path.getsize(png)
        # 5. point the material at the repaired map
        nmap, nt = normal_node(mat)
        if nmap is not None:
            src = None
            for n in nt.nodes:
                if n.type == "TEX_IMAGE" and n.image == img:
                    src = n
                    break
            if src is not None:
                for l in list(nmap.inputs["Color"].links):
                    nt.links.remove(l)
                nt.links.new(src.outputs["Color"], nmap.inputs["Color"])
            nmap.inputs["Strength"].default_value = 1.0
        report["attempts"][str(T)] = rec
        # 6. renders + clay reference
        fixed = render_set(lod, cam, ctr, ext, views, rx, ry,
                           os.path.join(outdir, "renders_fixed", "LOD_%d" % T),
                           args.samples)
        clay = None
        if nmap is not None:
            nmap.mute = True
            clay = render_set(lod, cam, ctr, ext, views, rx, ry,
                              os.path.join(outdir, "renders_clay_fixed", "LOD_%d" % T),
                              args.samples)
            nmap.mute = False
        report["renders"]["LOD_%d" % T] = {
            "fixed": fixed, "clay": clay}
        lf = [mean_luma(p) for p in fixed]
        lc = [mean_luma(p) for p in clay] if clay else []
        report["luma"]["LOD_%d" % T] = {
            "fixed": [round(x, 4) for x in lf],
            "clay": [round(x, 4) for x in lc],
            "ratio_vs_clay": [round(a / b, 4) for a, b in zip(lf, lc)] if lc else [],
        }
        log("LOD_%d mean luma fixed=%s clay=%s", T, report["luma"]["LOD_%d" % T]["fixed"],
            report["luma"]["LOD_%d" % T]["clay"])

    report["total_seconds"] = round(time.time() - T0, 1)
    jp = os.path.join(outdir, "normalmap_fix.json")
    with open(jp, "w") as f:
        json.dump(report, f, indent=1)
    log("wrote %s", jp)
    print("FIX_OK", jp, flush=True)


def load_rgba_array(img):
    w, h = img.size
    buf = np.empty((w * h * 4,), dtype=np.float32)
    img.pixels.foreach_get(buf)
    return buf.reshape((h, w, 4))


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        print("FIX_FAIL", flush=True)
        sys.exit(1)
