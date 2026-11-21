"""Top CC-licensed Thingiverse-mirror items by size whose titles mention armour/tank terms."""
import json, re, urllib.parse, urllib.request

q = ('mediatype:data AND identifier:thingiverse-* AND '
     'title:(tank OR panzer OR armor OR armour OR armoured OR armored OR artillery OR halftrack) AND '
     'licenseurl:(*creativecommons.org*)')
params = [("q", q), ("rows", "100"), ("output", "json"),
          ("sort[]", "item_size desc"),
          ("fl[]", "identifier"), ("fl[]", "title"), ("fl[]", "licenseurl"),
          ("fl[]", "item_size"), ("fl[]", "downloads")]
url = "https://archive.org/advancedsearch.php?" + urllib.parse.urlencode(params)
d = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "asset-scout/1.0"}), timeout=120))
docs = d["response"]["docs"]
print("numFound", d["response"]["numFound"], "returned", len(docs))
json.dump(docs, open("assets/raw/ia_big_tanks.json", "w"), indent=1)
for x in docs[:45]:
    lic = (x.get("licenseurl") or "")
    print(f"{(x.get('item_size') or 0)/1e6:8.1f} MB {lic.split('/licenses/')[-1][:11]:<12} {str(x.get('title'))[:66]!r} {x['identifier']}")
