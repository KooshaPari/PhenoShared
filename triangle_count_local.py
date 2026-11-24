import json, pathlib, struct, sys
root = pathlib.Path(r'E:\koosh\Agents\scratch\cs2-decimation-proof')
paths = sorted(list((root/'assets'/'sketchfab').glob('t72b*.glb')) + list((root/'out'/'t72b').rglob('*.glb')))
for p in paths:
    data = p.read_bytes()
    magic, version, total_length = struct.unpack_from('<III', data)
    assert magic == 0x46546c67 and total_length == len(data), (p, magic, total_length, len(data))
    offset, doc, bins = 12, None, []
    while offset < len(data):
        size, kind = struct.unpack_from('<II', data, offset)
        offset += 8
        chunk = data[offset:offset+size]
        offset += size
        if kind == 0x4E4F534A:
            doc = json.loads(chunk.decode('utf-8').rstrip(' \0'))
        elif kind == 0x004E4942:
            bins.append(chunk)
    if doc is None:
        raise RuntimeError(f'missing GLB JSON: {p}')
    accessors, views = doc.get('accessors', []), doc.get('bufferViews', [])
    total = 0
    print(f'{p}\tversion={version}\tbytes={len(data)}')
    for mi, mesh in enumerate(doc.get('meshes', [])):
        mesh_tris = 0
        for prim in mesh.get('primitives', []):
            mode = prim.get('mode', 4)
            if mode == 4:
                if 'indices' in prim:
                    accessor = accessors[prim['indices']]
                    n = accessor['count']
                    assert n % 3 == 0, (p, mi, n)
                    mesh_tris += n // 3
                else:
                    n = accessors[prim['attributes']['POSITION']]['count']
                    assert n % 3 == 0, (p, mi, n)
                    mesh_tris += n // 3
            elif mode in (5, 6):
                n = accessors[prim.get('indices')]['count'] if 'indices' in prim else accessors[prim['attributes']['POSITION']]['count']
                mesh_tris += max(0, n-2)
            else:
                print(f'  NON_TRIANGLE_PRIMITIVE mode={mode}')
        total += mesh_tris
        print(f'  mesh[{mi}] {mesh.get("name", "")!r}: {mesh_tris} triangles')
    print(f'  TOTAL_TRIANGLES={total}')
