"""Count triangles in zipped STL/OBJ sets without full extraction."""
import glob, struct, sys, zipfile


def stl_tris(zf, name):
    with zf.open(name) as f:
        head = f.read(84)
        if len(head) < 84:
            return 0, "short"
        if head[:5].lower() == b"solid":
            # could still be binary; check size consistency
            pass
        n = struct.unpack("<I", head[80:84])[0]
        info = zf.getinfo(name)
        expected = 84 + n * 50
        if abs(expected - info.file_size) <= 4:
            return n, "binary"
        # ascii fallback: count 'facet normal'
        f.seek(0)
        data = f.read()
        return data.lower().count(b"facet normal"), f"ascii(size={info.file_size})"


def obj_tris(zf, name):
    with zf.open(name) as f:
        return sum(1 for line in f if line.startswith(b"f ")), "obj"


for path in sys.argv[1:]:
    zf = zipfile.ZipFile(path)
    total = 0
    per = []
    for name in zf.namelist():
        low = name.lower()
        if low.endswith(".stl"):
            n, kind = stl_tris(zf, name)
        elif low.endswith(".obj"):
            n, kind = obj_tris(zf, name)
        else:
            continue
        total += n
        per.append((n, name, kind))
    per.sort(reverse=True)
    print(f"== {path}  files={len(per)} total_tris={total:,}")
    for n, name, kind in per[:10]:
        print(f"   {n:>10,}  {kind:<18} {name}")
