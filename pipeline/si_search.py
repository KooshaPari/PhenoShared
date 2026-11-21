"""Query Smithsonian Open Access for 3D models (CC0) and dump candidates with 3D package info."""
import json, sys, urllib.parse, urllib.request

KEY = "DEMO_KEY"
BASE = "https://api.si.edu/openaccess/api/v1.0/search"
QUERIES = sys.argv[1:] or [
    'online_media_type:"3D Models" AND (tank OR armored OR artillery OR helicopter OR rifle OR missile)',
    'online_media_type:"3D Models" AND unit_code:NASM',
    'online_media_type:"3D Models"',
]
found = {}
for q in QUERIES:
    params = {"api_key": KEY, "q": q, "rows": "100", "start": "0"}
    url = BASE + "?" + urllib.parse.urlencode(params)
    try:
        d = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "asset-scout/1.0"}), timeout=60))
    except Exception as e:
        print("ERR", q, e)
        continue
    rows = d.get("response", {}).get("rows", [])
    print(f"q={q!r} -> {len(rows)} rows (rowCount={d.get('response',{}).get('rowCount')})")
    for r in rows:
        c = r.get("content", {})
        dnr = c.get("descriptiveNonRepeating", {})
        om = dnr.get("online_media", {}) or {}
        if str(om.get("mediaCount", 0)) == "0":
            continue
        medias = om.get("media", []) or []
        t3d = [m for m in medias if "3d" in str(m.get("type", "")).lower() or "gltf" in json.dumps(m).lower()]
        if not t3d:
            continue
        found[r["id"]] = {
            "title": r.get("title"),
            "unit": r.get("unitCode"),
            "record_id": dnr.get("record_ID"),
            "guid": dnr.get("guid"),
            "usage": (c.get("freetext", {}) or {}).get("creditLine", [{}])[0].get("content") if (c.get("freetext", {}) or {}).get("creditLine") else None,
            "media": t3d,
        }
json.dump(found, open("assets/raw/si_3d_candidates.json", "w"), indent=1)
print(f"3D candidates: {len(found)}")
for k, v in list(found.items())[:25]:
    urls = [m.get("content") for m in v["media"]]
    print(f"- {v['title'][:70]!r} [{v['unit']}] {v['guid']}")
    for u in urls[:3]:
        print("    ", u)
