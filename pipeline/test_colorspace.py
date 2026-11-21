import bpy
import numpy as np

img = bpy.data.images.new("t", 8, 8)
buf = np.full((8 * 8 * 4,), 0.5, dtype=np.float32)
buf[3::4] = 1.0
img.pixels.foreach_set(buf)


def mean():
    a = np.empty((8 * 8 * 4,), dtype=np.float32)
    img.pixels.foreach_get(a)
    return float(a.reshape(-1, 4)[:, :3].mean())


print("BEFORE", mean())
img.colorspace_settings.name = "Non-Color"
print("AFTER_NONCOLOR", mean())
img.colorspace_settings.name = "sRGB"
print("AFTER_SRGB", mean())
