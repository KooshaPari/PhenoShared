import json, sys, urllib.parse, urllib.request

TERMS = sys.argv[1:] or ["tank", "military vehicle", "humvee", "apc", "btr", "t-72",
                          "abrams", "bradley", "ifv", "mlrs", "howitzer", "armored car"]
BASE = "https://api.sketchfab.com/v3/search"
out = []
for term in TERMS:
    for sort in ("-faceCount", "relevance"):
        q = {"type": "models", "q": term, "downloadable": "true", "count": "24",
             "archives_flavours": "false", "sort_by": sort}
        url = BASE + "?" + urllib.parse.urlencode(q)
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "asset-scout/1.0"})
            d = json.load(urllib.request.urlopen(req, timeout=40))
        except Exception as e:
            print(f"ERR {term} {sort}: {e}")
            continue
        for r in d.get("results", []):
            out.append({
                "term": term, "sort": sort, "uid": r.get("uid"), "name": r.get("name"),
                "faces": r.get("faceCount"), "verts": r.get("vertexCount"),
                "license": (r.get("license") or {}).get("slug"),
                "user": (r.get("user") or {}).get("username"),
                "url": r.get("viewerUrl"),
            })

# dedupe and keep downloadable CC0/CC-BY with high face counts
seen = {}
for o in out:
    seen[o["uid"]] = o
rows = [o for o in seen.values() if o["license"] in ("cc0", "cc-by") and (o["faces"] or 0) >= 200000]
rows.sort(key=lambda o: -(o["faces"] or 0))
json.dump(sorted(seen.values(), key=lambda o: -(o["faces"] or 0)), open("assets/raw/sf_candidates.json", "w"), indent=1)
print(f"total={len(seen)} highpoly_cc={len(rows)}")
for o in rows[:40]:
    print(f"{o['faces']:>9} f  {o['verts'] or 0:>9} v  {o['license']:<6} {o['user']:<22} {o['name'][:44]!r} {o['uid']}")
