import json

m = json.load(open("assets/raw/ia_meta_t80u.json"))
md = m.get("metadata", {})
keep = {k: md.get(k) for k in ("identifier", "title", "creator", "licenseurl", "date", "addeddate",
                               "description", "subject", "source", "mediatype")}
out = json.dumps(keep, indent=1, ensure_ascii=True)
open("assets/raw/t80u_provenance.json", "w").write(out)
print(out)
files = [f["name"] + "  " + str(f.get("size")) for f in m.get("files", [])]
print("\n".join(files[:8]))
