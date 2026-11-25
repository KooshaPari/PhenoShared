"""round2_exp1_meshopt_2026_11_25.py -- EXPERIMENT 1: break the Blender collapse floor.

Established fact being attacked: Blender DECIMATE/COLLAPSE cannot go below a measured
4,935 triangles for this cleaned source (T72B_REPORT.md 7b), so COL_2000/1000/500 do
not exist. This script uses a different simplifier, meshoptimizer's, through the
official gltfpack CLI that is already present in the work root
(tools/gltfpack/gltfpack.exe, gltfpack 1.3).

Input is the SAME cleaned source the collapse path used:
  import -> join -> transform_apply -> weld 0.0001 -> triangulate
  -> island cleanup at 1% of the 12.6043 model diagonal
  -> split into the protected barrel capsule and the body (no Solidify: this is the
     plain-geometry path, matching col_ladder_2026_11_24.py).

The barrel is handled as its own mesh with its own triangle budget, which is a
stricter form of "per-primitive handling" than gltfpack's per-file -si ratio: gltfpack
applies -si to every primitive in a file, so the two parts are simplified in two
separate gltfpack runs and re-joined afterwards, and the joined result's barrel
triangle count is re-measured in the assembled LOD.

Two simplification modes are attempted per target:
  sa  : -sa  (aggressive: hit the ratio, disregard the quality guard)
  se  : -se 0.2 (error-bounded at 20% deviation, no aggressive override)
The (-si) ratio is searched per part until the measured triangle count lands within
2% of the part budget, because -si is a ratio, not a count.

Everything after the simplification is the frozen rig, unchanged:
same clay material, camera derived from HIGH only, lights frozen at light_scale=1.0,
4 views, 1280x720, 16 samples, HIGH re-rendered in the same session and checked
against the archived HIGH before any LOD is trusted.

Renders and GLBs go to out/t72b/round2/, never over the shipped levels.

Run:
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" -b \
      -P pipeline\\round2_exp1_meshopt_2026_11_25.py
"""
import bmesh
import bpy
import json
import os
import re
import subprocess
import sys
import time
from types import SimpleNamespace

import numpy as np

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import dlod  # noqa: E402

SRC = os.path.join(ROOT, "assets", "sketchfab", "t72b_tank_only.glb")
OUT = os.path.join(ROOT, "out", "t72b")
EXP = os.path.join(OUT, "round2")
EXP1 = os.path.join(EXP, "meshopt")
SRCDIR = os.path.join(EXP1, "src")
PARTDIR = os.path.join(EXP1, "parts")
REND = os.path.join(EXP, "renders")
GLTFPACK = os.path.join(ROOT, "tools", "gltfpack", "gltfpack.exe")
BASE_ARCHIVE = os.path.join(OUT, "baseline_2026_11_24_before_fix")
for d in (SRCDIR, PARTDIR, REND):
    os.makedirs(d, exist_ok=True)

T0 = time.time()
ISLAND_DIAG_PCT = 0.01
TARGETS = [10000, 5000, 2000, 1000, 500]
BARREL_BUDGET = {10000: 400, 5000: 220, 2000: 100, 1000: 60, 500: 45}
VIEWS = [("34front", 35.0, 16.0), ("side", 90.0, 6.0),
         ("rear", 208.0, 18.0), ("barrel", 12.0, 9.0)]
TRI_RE = re.compile(r"output: \d+ mesh primitives \((\d+) triangles")


def log(msg, *a):
    print("[%7.1fs] %s" % (time.time() - T0, msg % a if a else msg), flush=True)


# ---------------------------------------------------------------- mesh helpers
def tri_of(o):
    o.data.calc_loop_triangles()
    return len(o.data.loop_triangles)


def components(bm):
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    bm.verts.index_update()
    bm.faces.index_update()
    seen = set()
    out = []
    for f0 in bm.faces:
        if f0.index in seen:
            continue
        stack, comp = [f0], []
        seen.add(f0.index)
        while stack:
            f = stack.pop()
            comp.append(f)
            for e in f.edges:
                for g in e.link_faces:
                    if g.index not in seen:
                        seen.add(g.index)
                        stack.append(g)
        out.append(comp)
    return out


def island_count(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    n = len(components(bm))
    bm.free()
    return n


def cleanup_islands(o, pct, diag):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    comps = components(bm)
    nb = len(comps)
    doomed = []
    for comp in comps:
        vs = {v.index for f in comp for v in f.verts}
        co = np.array([bm.verts[i].co[:] for i in vs])
        if np.linalg.norm(co.max(0) - co.min(0)) / diag < pct:
            doomed.append(comp)
    tdel = sum(len(c) for c in doomed)
    if doomed:
        bmesh.ops.delete(bm, geom=[f for c in doomed for f in c], context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()
    return {"before": nb, "after": nb - len(doomed),
            "deleted_islands": len(doomed), "deleted_tris": tdel}


def axis_z(x):
    return 0.51 - 0.28 * (x - 3.6)


def barrel_mask(co):
    return ((co[:, 0] > 2.20) & (co[:, 0] < 5.06)
            & (np.abs(co[:, 1] + 1.10) < 0.40)
            & (co[:, 2] > axis_z(co[:, 0]) - 0.36)
            & (co[:, 2] < axis_z(co[:, 0]) + 0.34))


def vert_mask(o):
    co = np.empty(len(o.data.vertices) * 3, dtype=np.float32)
    o.data.vertices.foreach_get("co", co)
    return barrel_mask(co.reshape(-1, 3).astype(np.float64))


def barrel_tris(o):
    m = vert_mask(o)
    return sum(1 for p in o.data.polygons if all(m[v] for v in p.vertices))


def triangulate(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()


def split_by_face_mask(base, keep_mask, tag):
    a = dlod.new_object_from(base, tag + "_KEEP")
    b = dlod.new_object_from(base, tag + "_DROP")
    for o, keep in ((a, True), (b, False)):
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.verts.ensure_lookup_table()
        bm.verts.index_update()
        if keep:
            kill = [f for f in bm.faces if not all(keep_mask[v.index] for v in f.verts)]
        else:
            kill = [f for f in bm.faces if all(keep_mask[v.index] for v in f.verts)]
        if kill:
            bmesh.ops.delete(bm, geom=kill, context="FACES")
        loose = [v for v in bm.verts if not v.link_faces]
        if loose:
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bm.to_mesh(o.data)
        bm.free()
        o.data.update()
    return a, b


def join(objs, name):
    dlod.deselect_all()
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active
    j.name = name
    j.data.name = name + "_mesh"
    return j


def weld(o, th=0.0001):
    dlod.deselect_all()
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=th)
    bpy.ops.object.mode_set(mode="OBJECT")


def clay_material():
    m = bpy.data.materials.new("MAT_CLAY")
    m.use_nodes = True
    bs = next(x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
    bs.inputs["Base Color"].default_value = (0.42, 0.43, 0.45, 1.0)
    bs.inputs["Roughness"].default_value = 0.52
    return m


def set_clay(o, mat):
    o.data.materials.clear()
    o.data.materials.append(mat)
    o.active_material = mat


def png_compare(a, b):
    A, B = dlod.image_rgba(a), dlod.image_rgba(b)
    ma, mb = A[:, :, 3] > 0.5, B[:, :, 3] > 0.5
    union = ma | mb
    if not union.any():
        return {"iou": 0.0, "psnr_db": None, "luma_a": 0.0, "luma_b": 0.0}
    iou = float((ma & mb).sum()) / float(union.sum())
    d = (A[:, :, :3][union] - B[:, :, :3][union]).astype(np.float64)
    mse = float((d ** 2).mean())
    psnr = float(10.0 * np.log10(1.0 / mse)) if mse > 1e-12 else 99.0
    return {"iou": round(iou, 6), "psnr_db": round(psnr, 2),
            "luma_a": round(float(A[:, :, :3][ma].mean()), 4),
            "luma_b": round(float(B[:, :, :3][mb].mean()), 4)}


def export_part(o, path):
    """Position+index only: no UVs, no normals, no tangents, no material. Attribute
    discontinuities are what pins meshoptimizer's simplifier, and the clay metric
    scores geometry only, so the simplifier is fed pure geometry."""
    dlod.deselect_all()
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    while len(o.data.uv_layers):
        o.data.uv_layers.remove(o.data.uv_layers[0])
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True,
        export_apply=True, export_yup=True, export_normals=False,
        export_texcoords=False, export_tangents=False, export_materials="NONE",
        export_animations=False, export_cameras=False, export_lights=False,
        export_extras=False, export_skins=False, export_morph=False)
    return path


# ------------------------------------------------------------------ gltfpack
def gp_run(inp, outp, ratio, mode):
    cmd = [GLTFPACK, "-i", inp, "-o", outp, "-si", "%.9f" % ratio, "-noq", "-v"]
    cmd += ["-sa"] if mode == "sa" else ["-se", "0.2"]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError("gltfpack failed (%d): %s %s"
                           % (r.returncode, r.stdout[-400:], r.stderr[-400:]))
    m = TRI_RE.search(r.stdout)
    if not m:
        raise RuntimeError("gltfpack produced no triangle report: %s" % r.stdout[-600:])
    return int(m.group(1)), r.stdout


def simplify_to(inp, outp, n_in, target, mode, iters=5):
    """-si is a ratio, so search it until the measured output count is within 2% of
    the budget. Everything about the search is recorded."""
    ratio = float(target) / float(max(n_in, 1))
    attempts = []
    best = None
    for i in range(iters):
        n_out, stdout = gp_run(inp, outp, ratio, mode)
        attempts.append({"ratio": round(ratio, 9), "out_tris": n_out})
        rec = {"target": target, "out_tris": n_out, "ratio": round(ratio, 9),
               "abs_err": abs(n_out - target)}
        if best is None or rec["abs_err"] < best["abs_err"]:
            best = dict(rec)
        if abs(n_out - target) <= max(2.0, 0.02 * target):
            break
        if n_out <= 0:
            break
        new_ratio = ratio * float(target) / float(n_out)
        if abs(new_ratio - ratio) < 1e-6:
            break
        ratio = max(1e-6, min(0.999, new_ratio))
    return best, attempts, stdout


# ---------------------------------------------------------------------- build
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"
bpy.ops.import_scene.gltf(filepath=SRC)
objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.join()
HIGH = bpy.context.view_layer.objects.active
HIGH.name = "HIGH"
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
n_high = tri_of(HIGH)
mn, mx = dlod.bbox_world(HIGH)
diag = float((mx - mn).length)
log("HIGH tris=%d diag=%.4f", n_high, diag)

BASE = dlod.new_object_from(HIGH, "BASE")
weld(BASE)
triangulate(BASE)
welded = tri_of(BASE)
clean_base = cleanup_islands(BASE, ISLAND_DIAG_PCT, diag)
base_tris = tri_of(BASE)
log("BASE welded=%d cleanup=%s -> %d tris islands=%d",
    welded, clean_base, base_tris, island_count(BASE))

m = vert_mask(BASE)
BARREL_SRC, BODY_SRC = split_by_face_mask(BASE, m, "MOSPLIT")
cleanup_islands(BARREL_SRC, ISLAND_DIAG_PCT, diag)
barrel_n = tri_of(BARREL_SRC)
body_n = tri_of(BODY_SRC)
log("BARREL tris=%d BODY tris=%d (no solidify, same cleaned source as COL)",
    barrel_n, body_n)

body_src = export_part(BODY_SRC, os.path.join(SRCDIR, "body_clean.glb"))
barrel_src = export_part(BARREL_SRC, os.path.join(SRCDIR, "barrel_clean.glb"))
log("exported %s and %s", os.path.basename(body_src), os.path.basename(barrel_src))

# --------------------------------------------------------------- the rig, HIGH
cam, ctr, ext, lights = dlod.setup_rig(mn, mx, 1280, 720, 1.0)
rargs = SimpleNamespace(render_samples=16)
CLAY = clay_material()
set_clay(HIGH, CLAY)


def render_clay(o, prefix):
    set_clay(o, CLAY)
    return dlod.render_views(o, prefix, cam, ctr, ext, rargs, 1280, 720, views=VIEWS)


hp = render_clay(HIGH, os.path.join(REND, "HIGH"))
luma = dlod.mean_luma(hp[0])
for _ in range(4):
    if 0.20 <= luma <= 0.52:
        break
    scale = max(0.15, min(6.0, 0.35 / max(luma, 1e-4)))
    log("exposure fix x%.3f (luma %.4f)", scale, luma)
    for L in lights:
        L.data.energy *= scale
    hp = render_clay(HIGH, os.path.join(REND, "HIGH"))
    luma = dlod.mean_luma(hp[0])
log("HIGH luma %.4f (lights frozen)", luma)

rig_check = None
arch = os.path.join(BASE_ARCHIVE, "renders", "HIGH_34front.png")
if os.path.exists(arch):
    rig_check = png_compare(hp[0], arch)
    log("RIG CHECK new HIGH vs archived HIGH: iou=%.6f psnr=%s dB luma %.4f vs %.4f",
        rig_check["iou"], rig_check["psnr_db"], rig_check["luma_a"],
        rig_check["luma_b"])
else:
    log("RIG CHECK archived HIGH missing: %s", arch)

if rig_check and rig_check["iou"] < 0.999:
    log("ABORT: rig check failed, the new HIGH is not the archived HIGH")
    sys.exit(2)

report = {
    "tool": "round2_exp1_meshopt_2026_11_25.py",
    "experiment": "break the 4,935-triangle Blender COLLAPSE floor with meshoptimizer",
    "gltfpack": os.path.relpath(GLTFPACK, ROOT),
    "gltfpack_version": subprocess.run([GLTFPACK, "-v"], capture_output=True,
                                       text=True).stdout.strip(),
    "blender": bpy.app.version_string,
    "source": "assets/sketchfab/t72b_tank_only.glb",
    "high_tris": n_high,
    "model_diag": round(diag, 4),
    "welded_tris": welded,
    "island_cleanup": dict(clean_base, threshold_pct=ISLAND_DIAG_PCT * 100),
    "cleaned_tris": base_tris,
    "barrel_src_tris": barrel_n,
    "body_src_tris": body_n,
    "solidify": 0,
    "input_parts": {"body": os.path.relpath(body_src, ROOT),
                    "barrel": os.path.relpath(barrel_src, ROOT)},
    "input_attributes": "position + index only (no UV, no normals, no tangents)",
    "rig": {"camera_bbox_source": "HIGH", "views": [v[0] for v in VIEWS],
            "resolution": [1280, 720], "samples": 16,
            "high_mean_luma": round(luma, 4),
            "archived_high_check": rig_check},
    "high_renders": [os.path.relpath(p, ROOT) for p in hp],
    "levels": {},
    "parts": {},
    "errors": [],
}

bake_args = SimpleNamespace(samples_normal=1, samples_ao=8, samples_diffuse=8,
                            cage_scale=0.02, margin=16, tex=2048)

for mode in ("sa", "se"):
    for T in TARGETS:
        key = "MO_%s_%d" % (mode.upper(), T)
        tag = "T72B_" + key
        dname = os.path.join(EXP1, "lod_%s_%d" % (mode, T))
        rec = {"target": T, "mode": mode, "key": key}
        try:
            bbud = BARREL_BUDGET[T]
            body_budget = T - bbud
            # barrel first: it is small, and its realised count sets the body budget
            b_out = os.path.join(PARTDIR, "barrel_%s_%d.glb" % (mode, T))
            b_best, b_att, _ = simplify_to(barrel_src, b_out, barrel_n, bbud, mode)
            rec["barrel"] = {"budget": bbud, "result": b_best, "attempts": b_att,
                             "file": os.path.relpath(b_out, ROOT)}
            body_target = T - b_best["out_tris"]
            o_out = os.path.join(PARTDIR, "body_%s_%d.glb" % (mode, T))
            o_best, o_att, _ = simplify_to(body_src, o_out, body_n, body_target,
                                           mode)
            rec["body"] = {"target": body_target, "result": o_best,
                           "attempts": o_att, "file": os.path.relpath(o_out, ROOT)}
            rec["requested_total"] = T
            rec["summed_parts"] = b_best["out_tris"] + o_best["out_tris"]
            rec["hit_budget"] = (abs(rec["summed_parts"] - T) <= max(2, 0.05 * T))
            report["parts"][key] = {"barrel": b_best, "body": o_best,
                                    "summed": rec["summed_parts"]}
            log("%s parts: barrel %d/%d, body %d/%d -> total %d of %d (hit=%s)",
                key, b_best["out_tris"], bbud, o_best["out_tris"], body_target,
                rec["summed_parts"], T, rec["hit_budget"])

            if not rec["hit_budget"]:
                rec["skipped_render"] = ("simplifier could not reach this budget in "
                                         "mode %s" % mode)
                report["levels"][key] = rec
                print("KCODE_PROGRESS %s" % json.dumps(
                    {"percent": 0, "message": "%s missed budget" % key}), flush=True)
                continue

            # assemble: import both parts, join, weld, triangulate, clean islands
            before = {o.name for o in bpy.context.scene.objects}
            bpy.ops.import_scene.gltf(filepath=b_out)
            bpy.ops.import_scene.gltf(filepath=o_out)
            new = [o for o in bpy.context.scene.objects
                   if o.name not in before and o.type == "MESH"]
            lod = join(new, tag)
            rec["imported_tris"] = tri_of(lod)
            weld(lod)
            triangulate(lod)
            rec["welded_tris"] = tri_of(lod)
            rec["islands_before_cleanup"] = island_count(lod)
            rec["island_cleanup"] = cleanup_islands(lod, ISLAND_DIAG_PCT, diag)
            rec["tris"] = tri_of(lod)
            rec["barrel_tris_final"] = barrel_tris(lod)
            rec["budget_ok"] = rec["tris"] <= T
            rec["renders_clay"] = [os.path.relpath(p, ROOT) for p in
                                   render_clay(lod, os.path.join(REND, tag))]
            rec["export"] = dlod.export_lod(lod, dname, tag, T)
            log("%s assembled tris=%d barrel=%d islands=%s budget_ok=%s",
                key, rec["tris"], rec["barrel_tris_final"],
                rec["island_cleanup"], rec["budget_ok"])
            bpy.data.objects.remove(lod, do_unlink=True)
        except Exception as exc:
            import traceback
            traceback.print_exc()
            report["errors"].append({"level": key, "error": str(exc)})
        report["levels"][key] = rec
        print("KCODE_PROGRESS %s" % json.dumps(
            {"percent": 0, "message": key}), flush=True)

with open(os.path.join(EXP1, "exp1_meshopt.json"), "w", encoding="utf-8") as f:
    json.dump(report, f, indent=1)
log("wrote %s", os.path.join(EXP1, "exp1_meshopt.json"))
print("EXP1_OK", flush=True)
