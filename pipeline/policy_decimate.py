"""
policy_decimate.py -- DECIMATION POLICY A/B engine (compact, resumable).

A = uniform Decimate/COLLAPSE (shipping policy).
B = planar-first DISSOLVE (use_dissolve_boundaries) -> triangulate -> COLLAPSE
    residual to the same triangle budget, with the sub-centimetre relief
    carried by a cage/ray-baked tangent normal map.

Per target it writes renders immediately, so a run that is interrupted still
leaves complete A/B pairs on disk, and policy.json is checkpointed per target.

  blender -b out\epic_body\work.blend -P pipeline\policy_decimate.py -- ^
      --targets 500,1000,2000,5000 --angle 12 --tex 1024 --samples 12

  Blender -b --factory-startup -P pipeline\policy_decimate.py -- ^
      --input assets\raw\epic\files\Body_with_plasmas_unsupported.stl ...
"""

import os
import sys
import json
import math
import time
import argparse
import traceback
from types import SimpleNamespace

import bpy
import numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod  # noqa: E402

log = dlod.log
T0 = time.time()
CLAY = (0.42, 0.43, 0.45, 1.0)


def safe_rel(path, start=ROOT):
    """relpath that survives a different drive letter."""
    try:
        return os.path.relpath(os.path.abspath(path), start)
    except ValueError:
        return os.path.abspath(path)


def parse_args():
    argv = sys.argv
    rest = argv[argv.index("--") + 1:] if "--" in argv else []
    p = argparse.ArgumentParser(prog="policy_decimate")
    p.add_argument("--input", default=os.path.join(
        ROOT, "assets", "raw", "epic", "files",
        "Body_with_plasmas_unsupported.stl"))
    p.add_argument("--blend", default=None,
                   help="open an existing scene with HIGH (skips STL import)")
    p.add_argument("--outdir", default=os.path.join(ROOT, "out", "policy"))
    p.add_argument("--targets", default="500,1000,2000,5000")
    p.add_argument("--angle", type=float, default=12.0)
    p.add_argument("--tex", type=int, default=1024)
    p.add_argument("--samples", type=int, default=12)
    p.add_argument("--cage-scale", type=float, default=0.012)
    p.add_argument("--bake-margin", type=int, default=16)
    p.add_argument("--close-pos", default="2.35,0.15,0.55")
    p.add_argument("--close-target", default="0.60,0.05,0.0")
    p.add_argument("--close-lens", type=float, default=55.0)
    p.add_argument("--no-render", action="store_true")
    p.add_argument("--metrics-only", action="store_true")
    return p.parse_args(rest)


def vec3(s):
    return Vector([float(x) for x in s.split(",")])


# ---------------------------------------------------------------- geometry --

def peak_fraction(obj, radius, angle_deg=25.0, sample_max=5000):
    me = obj.data
    n = len(me.vertices)
    if n == 0:
        return 0.0
    co = np.empty(n * 3, dtype=np.float32)
    nr = np.empty(n * 3, dtype=np.float32)
    me.vertices.foreach_get("co", co)
    me.vertices.foreach_get("normal", nr)
    co, nr = co.reshape(-1, 3), nr.reshape(-1, 3)
    kd = KDTree(n)
    for i in range(n):
        kd.insert(Vector(co[i].tolist()), i)
    kd.balance()
    probe = (np.random.default_rng(7).choice(n, sample_max, replace=False)
             if n > sample_max else np.arange(n))
    cos_t = math.cos(math.radians(angle_deg))
    peaks = counted = 0
    for i in probe:
        idx = [j for (_c, j, _d) in kd.find_range(Vector(co[i].tolist()), radius)]
        if len(idx) < 4:
            continue
        avg = nr[idx].sum(axis=0)
        ln = float(np.linalg.norm(avg))
        if ln < 1e-6:
            continue
        counted += 1
        if float(np.dot(nr[i], avg / ln)) < cos_t:
            peaks += 1
    return float(peaks) / float(max(counted, 1))


def planar_base(src, angle_deg, name="PBASE"):
    dup = dlod.new_object_from(src, name)
    m = dup.modifiers.new("planar", "DECIMATE")
    m.decimate_type = "DISSOLVE"
    m.angle_limit = math.radians(angle_deg)
    m.use_dissolve_boundaries = True
    try:
        m.delimit = {"MATERIAL", "SEAM"}
    except Exception:
        pass
    t = time.time()
    dlod.apply_all_modifiers(dup)
    faces = len(dup.data.polygons)
    dlod.tri_me(dup.data)
    n = dlod.tri_count(dup)
    return dup, {"angle_deg": angle_deg, "faces_after_dissolve": faces,
                 "tris_after": n, "seconds": round(time.time() - t, 2)}


# --------------------------------------------------------------- materials --

def clay(name, normal_img=None):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = CLAY
    bsdf.inputs["Roughness"].default_value = 0.52
    bsdf.inputs["Metallic"].default_value = 0.0
    if normal_img is not None:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = normal_img
        tex.location = (-900, 300)
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.location = (-560, 300)
        nmap.space = "TANGENT"
        nt.links.new(tex.outputs["Color"], nmap.inputs["Color"])
        nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def wire_mat(name, normal_img=None):
    mat = clay(name + "_wire", normal_img)
    wf = mat.node_tree.nodes.new("ShaderNodeWireframe")
    wf.use_pixel_size = True
    wf.size = 1.0
    em = mat.node_tree.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (0.02, 0.55, 0.95, 1.0)
    em.inputs["Strength"].default_value = 1.6
    mix = mat.node_tree.nodes.new("ShaderNodeMixShader")
    out = next(n for n in mat.node_tree.nodes if n.type == "OUTPUT_MATERIAL")
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    mat.node_tree.links.new(wf.outputs["Fac"], mix.inputs["Fac"])
    mat.node_tree.links.new(bsdf.outputs["BSDF"], mix.inputs[1])
    mat.node_tree.links.new(em.outputs["Emission"], mix.inputs[2])
    mat.node_tree.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    mat.name = name
    return mat


# ------------------------------------------------------------------- image --

def load_raw(path):
    img = bpy.data.images.load(path, check_existing=False)
    try:
        img.colorspace_settings.name = "Non-Color"
    except Exception:
        pass
    w, h = img.size
    buf = np.empty((w * h * 4,), dtype=np.float32)
    img.pixels.foreach_get(buf)
    bpy.data.images.remove(img)
    return buf.reshape(h, w, 4)


def save_raw(arr, path, name):
    h, w, _ = arr.shape
    old = bpy.data.images.get(name)
    if old:
        bpy.data.images.remove(old)
    img = bpy.data.images.new(name, width=w, height=h, alpha=True,
                              float_buffer=False)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(np.ascontiguousarray(arr, dtype=np.float32).ravel())
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def gray(a):
    return 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]


def wssim(x, y, win=8):
    C1, C2 = 0.01 ** 2, 0.03 ** 2
    H, W = x.shape
    H2, W2 = (H // win) * win, (W // win) * win
    if not H2 or not W2:
        return 0.0
    xb = x[:H2, :W2].reshape(H2 // win, win, W2 // win, win)
    yb = y[:H2, :W2].reshape(H2 // win, win, W2 // win, win)
    xb = xb.transpose(0, 2, 1, 3).reshape(-1, win, win)
    yb = yb.transpose(0, 2, 1, 3).reshape(-1, win, win)
    mx, my = xb.mean((1, 2)), yb.mean((1, 2))
    vx, vy = xb.var((1, 2)), yb.var((1, 2))
    cxy = ((xb - mx[:, None, None]) * (yb - my[:, None, None])).mean((1, 2))
    s = ((2 * mx * my + C1) * (2 * cxy + C2)) / \
        ((mx ** 2 + my ** 2 + C1) * (vx + vy + C2))
    return float(s.mean())


def hf(gl, m):
    if m.sum() < 64:
        return 0.0
    ys, xs = np.where(m)
    y0, y1 = max(ys.min() - 1, 0), min(ys.max() + 2, gl.shape[0])
    x0, x1 = max(xs.min() - 1, 0), min(xs.max() + 2, gl.shape[1])
    p, mm = gl[y0:y1, x0:x1], m[y0:y1, x0:x1]
    lap = (-4 * p + np.roll(p, 1, 0) + np.roll(p, -1, 0)
           + np.roll(p, 1, 1) + np.roll(p, -1, 1))
    core = mm.copy()
    core[0, :] = core[-1, :] = core[:, 0] = core[:, -1] = False
    return float(np.abs(lap[core]).mean()) if core.sum() else 0.0


def compare(ref, test):
    ha, la = ref[..., 3] > 0.02, test[..., 3] > 0.02
    u = ha | la
    if u.sum() == 0:
        return {}
    iou = float((ha & la).sum()) / float(u.sum())
    gh, gl = gray(ref), gray(test)
    mse = float(((gh[u] - gl[u]) ** 2).mean())
    psnr = 99.0 if mse <= 1e-12 else float(10 * math.log10(1 / mse))
    ys, xs = np.where(u)
    y0, y1 = max(ys.min() - 8, 0), min(ys.max() + 9, gh.shape[0])
    x0, x1 = max(xs.min() - 8, 0), min(xs.max() + 9, gh.shape[1])
    return {"iou": round(iou, 4), "psnr_db": round(psnr, 2),
            "ssim": round(wssim(gh[y0:y1, x0:x1], gl[y0:y1, x0:x1]), 4),
            "luma": round(float(gl[la].mean()) if la.sum() else 0.0, 4),
            "hf_energy": round(hf(gl, la), 5)}


# ------------------------------------------------------------------ render --

def setup_render(args, ctr, ext):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = args.samples
    sc.cycles.use_denoising = True
    try:
        sc.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    sc.render.use_persistent_data = False
    sc.render.film_transparent = True
    sc.render.resolution_x = 1280
    sc.render.resolution_y = 720
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "8"
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = -0.35
    cam = bpy.data.objects.get("Cam")
    if cam is None:
        mn, mx = ctr - ext * 0.5, ctr + ext * 0.5
        cam, _c, _e, lights = dlod.setup_rig(mn, mx, 1280, 720, 1.0)
        for L in lights:
            L.data.energy *= 0.45
        sc.view_settings.exposure = -0.35
    sc.camera = cam
    return cam


def shoot(args, cam, ctr, ext, obj, tag, view):
    sc = bpy.context.scene
    for o in sc.objects:
        if o.type == "MESH":
            o.hide_render = (o is not obj)
    obj.hide_render = False
    bpy.context.view_layer.update()
    if view == "close":
        cam.data.lens = args.close_lens
        cam.data.sensor_fit = "HORIZONTAL"
        cam.data.sensor_width = 36.0
        cam.location = vec3(args.close_pos)
        d = (vec3(args.close_target) - cam.location).normalized()
        cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
        cam.data.clip_start = 0.01
        cam.data.clip_end = 50.0
    else:
        cam.data.lens = 50.0
        dlod.frame_camera(cam, ctr, ext, 35.0, 16.0, 1280, 720)
    p = os.path.join(args.outdir, "renders", "%s_%s.png" % (tag, view))
    sc.render.filepath = p
    t = time.time()
    bpy.ops.render.render(write_still=True)
    log("render %s (%.1fs)", os.path.basename(p), time.time() - t)
    return p


# -------------------------------------------------------------------- main --

def open_scene(args):
    if args.blend:
        bpy.ops.wm.open_mainfile(filepath=os.path.abspath(args.blend))
        high = bpy.data.objects.get("HIGH")
        if high is None:
            raise RuntimeError("no HIGH object in %s" % args.blend)
    else:
        dlod.reset_scene()
        dlod.import_model(os.path.abspath(args.input))
        high = dlod.join_all_meshes()
        dlod.activate(high)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        dlod.tri_me(high.data)
        dlod.normalize_mesh(high, 2.0)
        dlod.shade_smooth_sharp(high, 45.0)
    return high


def safe_rel(p, _root=None):
    a = os.path.abspath(p)
    r = os.path.abspath(ROOT)
    if a.lower().startswith(r.lower() + os.sep):
        return a[len(r) + 1:]
    return a


def main():
    args = parse_args()
    os.makedirs(os.path.join(args.outdir, "renders"), exist_ok=True)
    os.makedirs(os.path.join(args.outdir, "tex"), exist_ok=True)
    os.makedirs(os.path.join(args.outdir, "sheets"), exist_ok=True)
    targets = [int(t) for t in args.targets.split(",") if t.strip()]

    high = open_scene(args)
    n_high = dlod.tri_count(high)
    mn, mx = dlod.bbox_world(high)
    ctr, ext = (mn + mx) * 0.5, mx - mn
    radius = 0.03 * max(ext)
    log("HIGH %d tris, bbox %.3f", n_high, max(ext))

    jpath = os.path.join(args.outdir, "policy.json")
    if os.path.exists(jpath):
        with open(jpath) as f:
            out = json.load(f)
    else:
        out = {"tool": "policy_decimate.py", "blender": bpy.app.version_string,
               "generated_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
               "policy": {
                   "A": "uniform Decimate/COLLAPSE to target (shipping policy)",
                   "B": "planar DISSOLVE (use_dissolve_boundaries) then COLLAPSE "
                        "residual to target; relief baked to tangent normal",
                   "rationale": "spend geometry on silhouette and large "
                                "curvature, not on sub-centimetre relief that "
                                "a normal map resolves per pixel"},
               "source": {"path": safe_rel(os.path.abspath(args.blend or args.input), ROOT),
                          "tris": n_high,
                          "peak_radius": round(radius, 4)},
               "targets": targets, "variants": {"A": {}, "B": {}},
               "metrics": {"close": {}, "full": {}},
               "renders": {}, "sheets": []}
    out["targets"] = targets
    out["source"]["tris"] = n_high
    out.setdefault("variants", {"A": {}, "B": {}})
    out.setdefault("metrics", {"close": {}, "full": {}})
    out.setdefault("renders", {})
    out.setdefault("sheets", [])

    bargs = SimpleNamespace(cage_scale=args.cage_scale, margin=args.bake_margin,
                            samples_normal=2, samples_ao=8, samples_diffuse=4)

    if not args.metrics_only:
        pb, pinfo = planar_base(high, args.angle)
        out["planar"] = pinfo
        pn = dlod.tri_count(pb)
        log("planar %.1f deg: %d -> %d tris (%.1f%% of HIGH)",
            args.angle, n_high, pn, 100.0 * pn / n_high)
        cam = setup_render(args, ctr, ext)

        # HIGH clay reference
        hm = clay("MAT_HIGH_CLAY")
        high.data.materials.clear()
        high.data.materials.append(hm)
        high.active_material = hm
        for v in (("close", "full") if not args.no_render else ()):
            p = shoot(args, cam, ctr, ext, high, "HIGH", v)
            out["renders"]["HIGH_" + v] = safe_rel(p, ROOT)

        for T in targets:
            for variant in ("A", "B"):
                name = "%s_%d" % (variant, T)
                log("=== %s ===", name)
                try:
                    src = high if variant == "A" else pb
                    lod, dinfo = dlod.decimate_to(src, T, name)
                    n, vn = dlod.tri_count(lod), dlod.vert_count(lod)
                    dlod.shade_smooth_sharp(lod, 60.0)
                    uvinfo = dlod.prepare_uv(lod, "never", name)
                    island = dlod.uv_island_mask(lod, "UVBake",
                                                 size=min(args.tex, 1024))
                    for o in bpy.context.scene.objects:
                        if o.type == "MESH":
                            o.hide_render = True
                    high.hide_render = False
                    lod.hide_render = False
                    img, brec = dlod.bake_pass(lod, high, "NORMAL", args.tex,
                                               bargs, name, island)
                    high.hide_render = False
                    lod.hide_render = False
                    npath = os.path.join(args.outdir, "tex", "%s_normal.png" % name)
                    img.filepath_raw = npath
                    img.file_format = "PNG"
                    img.save()
                    arr = load_raw(npath)[:, :, :3]
                    cover = arr.max(axis=2) > 0.02
                    nstats = {"mean_b": round(float(arr[:, :, 2][cover].mean()), 4),
                              "mean_abs_rg_minus_half": round(float(
                                  np.abs(arr[:, :, :2][cover] - 0.5).mean()), 4),
                              "frac_b_lt_half": round(float(
                                  (arr[:, :, 2][cover] < 0.5).mean()), 4),
                              "tex_px": args.tex} if cover.sum() else {}
                    nstats["neutral_ok"] = bool(nstats.get("mean_b", 0) > 0.70)
                    mat = clay("MAT_%s" % name, img)
                    lod.data.materials.clear()
                    lod.data.materials.append(mat)
                    lod.active_material = mat
                    lod.name = name
                    rec = {"tris": n, "verts": vn,
                           "reduction_pct": round(100.0 * (1 - n / float(n_high)), 2),
                           "policy": ("collapse" if variant == "A" else
                                      "planar@%.0f+collapse" % args.angle),
                           "decimate": dinfo, "uv": uvinfo.get("uv_source"),
                           "bake": brec, "normal_map": nstats,
                           "normal_png": safe_rel(npath, ROOT),
                           "peak_fraction": round(peak_fraction(lod, radius), 4)}
                    out["variants"][variant][str(T)] = rec
                    log("%s: %d tris %d verts peaks %.3f mean_b %.3f", name, n,
                        vn, rec["peak_fraction"], nstats.get("mean_b", -1))
                    for view in (("close", "full") if not args.no_render else ()):
                        p = shoot(args, cam, ctr, ext, lod, name, view)
                        out["renders"]["%s_%s" % (name, view)] = safe_rel(p, ROOT)
                except Exception as e:
                    log("ERROR %s: %s", name, e)
                    traceback.print_exc()
                    out["variants"][variant][str(T)] = {"error": str(e)}
                with open(jpath, "w") as f:
                    json.dump(out, f, indent=1)

        # wireframe close-up for B at 2k
        if not args.no_render and 2000 in targets:
            b2 = bpy.data.objects.get("B_2000")
            if b2 is not None:
                nimg = None
                for nd in b2.active_material.node_tree.nodes:
                    if nd.type == "TEX_IMAGE":
                        nimg = nd.image
                wm = wire_mat("MAT_B_2000_WIRE", nimg)
                old = b2.active_material
                b2.data.materials.clear()
                b2.data.materials.append(wm)
                b2.active_material = wm
                p = shoot(args, cam, ctr, ext, b2, "B_2000_wire", "close")
                out["renders"]["B_2000_close_wire"] = safe_rel(p, ROOT)
                b2.data.materials.clear()
                b2.data.materials.append(old)
                b2.active_material = old

        try:
            bpy.ops.wm.save_as_mainfile(
                filepath=os.path.join(args.outdir, "policy.blend"), compress=True)
        except Exception as e:
            log("WARN blend save failed (non-fatal): %s", e)
        dlod.delete_object(pb)

    # -------------------------------- metrics + sheets --------------------
    R = {k: os.path.join(ROOT, v) for k, v in out.get("renders", {}).items()}
    for view in ("close", "full"):
        rp = R.get("HIGH_" + view)
        if not rp or not os.path.exists(rp):
            continue
        ref = load_raw(rp)
        m = ref[..., 3] > 0.02
        out["metrics"][view]["HIGH"] = {
            "iou": 1.0, "ssim": 1.0, "psnr_db": 99.0,
            "luma": round(float(gray(ref)[m].mean()), 4),
            "hf_energy": round(hf(gray(ref), m), 5)}
        for variant in ("A", "B"):
            for T in targets:
                key = "%s_%d_%s" % (variant, T, view)
                p = R.get(key)
                if not p or not os.path.exists(p):
                    continue
                c = compare(ref, load_raw(p))
                if c:
                    ref_luma = out["metrics"][view]["HIGH"]["luma"]
                    c["luma_ratio_vs_high"] = round(c["luma"] / ref_luma, 4) \
                        if ref_luma > 1e-6 else None
                    out["metrics"][view]["%s_%d" % (variant, T)] = c

    # direct A-vs-B at an identical triangle budget
    for view in ("close", "full"):
        for T in targets:
            pa, pbb = R.get("A_%d_%s" % (T, view)), R.get("B_%d_%s" % (T, view))
            if not (pa and pbb and os.path.exists(pa) and os.path.exists(pbb)):
                continue
            c = compare(load_raw(pa), load_raw(pbb))
            if c:
                c["note"] = ("A is the reference; hf_energy is B's, so higher "
                             "means B retains more relief than the collapse LOD")
                out["metrics"][view]["B_vs_A_%d" % T] = c

    BG = 0.16

    def comp(path):
        a = load_raw(path)
        al = a[..., 3:4]
        return np.concatenate([a[..., :3] * al + BG * (1 - al),
                               np.ones_like(al)], axis=2)

    def sheet(keys, out_name):
        imgs = [comp(R[k]) for k in keys if k in R and os.path.exists(R[k])]
        if len(imgs) < 2:
            return None
        p = os.path.join(args.outdir, "sheets", out_name)
        save_raw(np.concatenate(imgs, axis=1), p, "SHEET_" + out_name[:-4])
        return safe_rel(p, ROOT)

    sheets = []
    for view in ("close", "full"):
        for T in targets:
            s = sheet(["HIGH_" + view, "A_%d_%s" % (T, view),
                       "B_%d_%s" % (T, view)], "compare_%s_%d.png" % (view, T))
            if s:
                sheets.append(s)
    if "B_2000_close_wire" in R:
        s = sheet(["HIGH_close", "B_2000_close", "B_2000_close_wire"],
                  "wire_B_2000.png")
        if s:
            sheets.append(s)
    out["sheets"] = sheets
    out["finished_utc"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    out["total_seconds"] = round(time.time() - T0, 1)
    with open(jpath, "w") as f:
        json.dump(out, f, indent=1)
    log("wrote %s", jpath)
    print("POLICY_OK", jpath, flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        print("POLICY_FAIL", flush=True)
        sys.exit(1)
