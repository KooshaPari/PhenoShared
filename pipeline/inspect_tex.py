import bpy, os
import numpy as np

ROOT = r"E:\koosh\Agents\scratch\cs2-decimation-proof"
out = os.path.join(ROOT, "out", "texcheck")
os.makedirs(out, exist_ok=True)

for img in list(bpy.data.images):
    if "normal" not in img.name.lower():
        continue
    w, h = img.size
    if w == 0 or h == 0:
        print("IMG", img.name, "empty")
        continue
    buf = np.empty((w * h * 4,), dtype=np.float32)
    img.pixels.foreach_get(buf)
    a = buf.reshape(-1, 4)
    print("IMG %-24s %dx%d mean_rgb=(%.3f,%.3f,%.3f) max=%.3f" % (
        img.name, w, h, a[:, 0].mean(), a[:, 1].mean(), a[:, 2].mean(), a[:, :3].max()))
    p = os.path.join(out, img.name + "_recover.png")
    try:
        img.save_render(p)
        print("SAVED", p)
    except Exception as e:
        print("SAVE_FAIL", img.name, e)
