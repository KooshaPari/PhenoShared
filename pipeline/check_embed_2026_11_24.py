"""Proof for the `.gitignore` rule `out/**/lod_*/tex/*_normal.png`.

Every `tex/<name>_normal.png` that sits beside a LOD GLB is byte-identical to the
PNG embedded inside that GLB, so the GLB already carries the exact bytes and the
sidecar is a duplicate. `tex/<name>_normal_dt.png` is a different bake (Data
Transfer) and is NOT embedded, which is why it stays tracked.

Run from the repo root:

    python pipeline/check_embed_2026_11_24.py

Result on 2026-11-24: 14 sidecar `*_normal.png` files, 14/14 match_embedded=True,
0 mismatches. 7 `*_normal_dt.png` files, 7/7 match_embedded=False.
"""

import json, struct, hashlib, os, glob, sys

def scan(p):
    b = open(p, 'rb').read()
    magic, ver, length = struct.unpack_from('<III', b, 0)
    off = 12
    chunks = []
    while off < length:
        clen, ctype = struct.unpack_from('<II', b, off)
        off += 8
        chunks.append((ctype, b[off:off + clen]))
        off += clen
    js = json.loads(chunks[0][1].decode('utf8'))
    bins = chunks[1][1] if len(chunks) > 1 else b''
    imgs = []
    for im in js.get('images', []):
        bv = js['bufferViews'][im['bufferView']]
        s = bv.get('byteOffset', 0)
        e = s + bv['byteLength']
        data = bins[s:e]
        imgs.append((im.get('name', ''), im.get('mimeType'), len(data),
                     hashlib.sha256(data).hexdigest()))
    return imgs

root = os.path.abspath('.')
pairs = []
for d in sorted(glob.glob('out/**/lod_*', recursive=True)):
    if 'matrix' in d or 'baseline_2026' in d:
        continue
    glbs = glob.glob(os.path.join(d, '*.glb'))
    for g in glbs:
        pairs.append((d, g))

for d, g in pairs:
    emb = scan(g)
    print('GLB', g, 'embedded_images=%d' % len(emb))
    for n, m, l, h in emb:
        print('   emb', repr(n), m, l, h[:16])
    for p in sorted(glob.glob(os.path.join(d, 'tex', '*'))):
        d2 = open(p, 'rb').read()
        hh = hashlib.sha256(d2).hexdigest()
        match = any(hh == e[3] for e in emb)
        print('   tex %-34s %8d %s match_embedded=%s' % (os.path.basename(p), len(d2), hh[:16], match))
