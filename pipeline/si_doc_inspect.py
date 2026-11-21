import json, glob, re
for f in sorted(glob.glob("assets/raw/doc_*.json")):
    d = json.load(open(f))
    s = json.dumps(d)
    print("==", f, "top:", list(d.keys())[:12])
    urls = sorted(set(re.findall(r'"(?:uri|url)"\s*:\s*"([^"]+)"', s)))
    for u in urls[:20]:
        print("   ", u)
