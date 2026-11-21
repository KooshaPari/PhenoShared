"""Rank CC Thingiverse-mirror items for named real modern armoured vehicles by size."""
import json, urllib.parse, urllib.request

terms = ("abrams OR M1A2 OR leopard OR challenger2 OR strv OR T-90 OR T-72 OR T-80 OR T-64 OR "
         "BMP OR BTR OR humvee OR hmmwv OR mrap OR stryker OR bradley OR m113 OR merkava OR "
         "centurion OR chieftain OR scimitar OR warrior OR lav")
q = (f'mediatype:data AND identifier:thingiverse-* AND title:({terms}) AND '
     f'licenseurl:(*creativecommons.org*)')
params = [("q", q), ("rows", "100"), ("output", "json"), ("sort[]", "item_size desc"),
          ("fl[]", "identifier"), ("fl[]", "title"), ("fl[]", "licenseurl"), ("fl[]", "item_size")]
url = "https://archive.org/advancedsearch.php?" + urllib.parse.urlencode(params)
d = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "asset-scout/1.0"}), timeout=120))
docs = d["response"]["docs"]
print("numFound", d["response"]["numFound"])
json.dump(docs, open("assets/raw/ia_modern_tanks.json", "w"), indent=1)
for x in docs[:40]:
    lic = (x.get("licenseurl") or "").split("/licenses/")[-1]
    print(f"{(x.get('item_size') or 0)/1e6:8.1f} MB {lic[:12]:<13} {str(x.get('title'))[:66]!r} {x['identifier']}")
