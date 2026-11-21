"""Search archive.org's Thingiverse mirror for CC0/CC-BY military vehicle models."""
import json, sys, urllib.parse, urllib.request, time

TERMS = sys.argv[1:] or [
    "tank", "tank destroyer", "armored vehicle", "armoured", "panzer", "panzerkampfwagen",
    "T-34", "T-72", "T-90", "Tiger tank", "Abrams", "Leopard tank", "Sherman tank",
    "humvee", "hummer", "MRAP", "APC", "BMP", "Bradley", "half-track", "halftrack",
    "willys jeep", "military truck", "artillery", "howitzer", "self-propelled gun",
    "IFV", "armored car", "tank model", "battle tank", "main battle tank",
]

GOOD = ("creativecommons.org/publicdomain/zero", "creativecommons.org/licenses/by/")
rows = {}
for term in TERMS:
    q = (f'mediatype:data AND identifier:thingiverse-* AND title:({term}) '
         f'AND licenseurl:(*creativecommons.org*)')
    params = {"q": q, "fl[]": ["identifier", "title", "licenseurl", "downloads"],
              "rows": "100", "output": "json"}
    url = "https://archive.org/advancedsearch.php?" + urllib.parse.urlencode(params, doseq=True)
    for attempt in range(3):
        try:
            d = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "asset-scout/1.0"}), timeout=90))
            break
        except Exception as e:
            print("retry", term, e); time.sleep(4); d = None
    if not d:
        continue
    docs = d.get("response", {}).get("docs", [])
    ok = [x for x in docs if any(g in (x.get("licenseurl") or "") for g in GOOD)]
    print(f"{term:<20} found={len(docs):<4} cc_ok={len(ok)}")
    for x in ok:
        rows[x["identifier"]] = {"term": term, "title": x.get("title"),
                                "license": x.get("licenseurl"), "id": x["identifier"]}
    time.sleep(0.4)

json.dump(rows, open("assets/raw/ia_thingiverse_military.json", "w"), indent=1)
print("unique candidates", len(rows))
for r in list(rows.values())[:60]:
    print(f"  {r['license'][:46]:<48} {str(r['title'])[:56]!r} {r['id']}")
