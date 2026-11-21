from PIL import Image
import numpy as np, hashlib, os

d = r"E:\koosh\Agents\scratch\cs2-decimation-proof\out\epic_body\renders"

def load(n):
    return np.array(Image.open(os.path.join(d, n)).convert("RGBA"))

h = load("HIGH_34front.png")
ha = h[..., 3] > 16
print("HIGH alpha_px", int(ha.sum()))
for n in ["HIGH_34front.png", "LOD_10000_34front.png", "LOD_2000_34front.png", "LOD_500_34front.png"]:
    a = load(n)
    al = a[..., 3] > 16
    inter = int((ha & al).sum())
    uni = int((ha | al).sum())
    diff = float(np.abs(a[..., :3].astype(int) - h[..., :3].astype(int)).mean())
    rgb_hash = hashlib.md5(a[..., :3].tobytes()).hexdigest()[:12]
    alpha_hash = hashlib.md5(a[..., 3].tobytes()).hexdigest()[:12]
    print(f"{n:26s} alpha_px={int(al.sum()):7d} IoU={inter/uni:.4f} meanRGBdiff={diff:6.2f} rgb={rgb_hash} alpha={alpha_hash}")
