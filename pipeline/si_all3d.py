"""Enumerate all Smithsonian Open Access 3D models; flag military-relevant titles."""
import json, re, urllib.parse, urllib.request

KEY = "DEMO_KEY"
BASE = "https://api.si.edu/openaccess/api/v1.0/search"
MIL = re.compile(r"tank|armor|artiller|helicopter|huey|rifle|gun|missile|bomb|fighters?|bomber|"
                 r"warplane|torpedo|soldier|uniform|helmet|jeep|truck|destroyer|submarine|"
                 r"aircraft carrier|battleship|cannon|mortar|grenade|pistol|saber|sword|"
                 r"world war|wwi|wwii|combat|military|navy|army|air force|marine corps", re.I)
rows_all = []
start = 0
while True:
    params = {"api_key": KEY, "q": 'online_media_type:"3D Models"', "rows": "100", "start": str(start)}
    url = BASE + "?" + urllib.parse.urlencode(params)
    d = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "asset-scout/1.0"}), timeout=90))
    resp = d.get("response", {})
    rows = resp.get("rows", [])
    if not rows:
        break
    for r in rows:
        c = r.get("content", {})
        dnr = c.get("descriptiveNonRepeating", {})
        om = dnr.get("online_media", {}) or {}
        medias = om.get("media", []) or []
        pkg3d = [m.get("content") for m in medias if "3d" in json.dumps(m).lower()]
        rows_all.append({"title": r.get("title"), "unit": r.get("unitCode"),
                         "id": r.get("id"), "guid": dnr.get("guid"), "pkg3d": pkg3d})
    start += 100
    print(f"fetched {start}/{resp.get('rowCount')}")
    if start >= (resp.get("rowCount") or 0):
        break

json.dump(rows_all, open("assets/raw/si_all_3d.json", "w"), indent=1)
print("total", len(rows_all))
hits = [r for r in rows_all if MIL.search(r["title"] or "")]
print("military-ish", len(hits))
for h in hits:
    print(f"  {h['unit']:<14} {h['title'][:78]!r} {h['pkg3d'][:1]}")
