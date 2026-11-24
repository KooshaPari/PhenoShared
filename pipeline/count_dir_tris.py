"""Count triangles across a directory of STL files (binary via header, ASCII via facet scan)."""
import glob
import os
import struct
import sys

root = sys.argv[1]
files = sorted(glob.glob(os.path.join(root, "**", "*.[sS][tT][lL]"), recursive=True))
total = 0
rows = []
for p in files:
    size = os.path.getsize(p)
    with open(p, "rb") as f:
        head = f.read(84)
    n = 0
    kind = "?"
    if len(head) == 84:
        n = struct.unpack("<I", head[80:84])[0]
        if abs(84 + n * 50 - size) <= 4:
            kind = "binary"
        else:
            n = 0
    if not n:
        with open(p, "rb") as f:
            data = f.read()
        n = data.lower().count(b"facet normal")
        kind = "ascii"
    total += n
    rows.append((n, kind, os.path.relpath(p, root)))
rows.sort(reverse=True)
out = [f"files={len(files)} total_tris={total:,} total_bytes={sum(os.path.getsize(os.path.join(root, r[2])) for r in rows)/1e6:.1f}MB"]
out += [f"{n:>9,} {kind:<7} {rel}" for n, kind, rel in rows[:12]]
txt = "\n".join(out)
open(os.path.join(root, "_tricount.txt"), "w").write(txt)
print(txt)
