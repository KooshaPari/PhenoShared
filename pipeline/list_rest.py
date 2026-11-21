import json
d = json.load(open("assets/raw/ia_big_tanks.json"))
for x in d[40:100]:
    lic = (x.get("licenseurl") or "").split("/licenses/")[-1]
    print(f"{(x.get('item_size') or 0)/1e6:8.1f} MB {lic[:12]:<13} {str(x.get('title'))[:64]!r} {x['identifier']}")
