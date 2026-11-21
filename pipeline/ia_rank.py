"""Stage 2: filter archive.org Thingiverse mirror candidates to real military vehicles, rank by item size."""
import json, re, urllib.parse, urllib.request, time

MIL = re.compile(
    r"\b(tiger|tiger\s?ii|panther|panzer|panzerkampfwagen|jagdtiger|jagdpanther|stug|hetzer|maus|"
    r"t-?34|t-?54|t-?55|t-?62|t-?72|t-?80|t-?90|kv-?1|kv-?2|is-?2|is-?3|"
    r"abrams|m1a1|m1a2|sherman|pershing|patton|leopard|leclerc|challenger|merkava|"
    r"humvee|hummer|hmmwv|mrap|bmp|btr|bradley|stryker|lav-?25|m113|m-?atv|"
    r"tank\s?destroyer|main\s?battle\s?tank|mbt|armou?red\s?(car|vehicle|personnel)|"
    r"self-?propelled|halftrack|half-?track|sdkfz|willys|jeep|land\s?rover\s?wolf|"
    r"churchill|cromwell|matilda|comet|centurion|walker\s?bulldog|hellcat|wolverine|"
    r"artillery|howitzer|paladin|archer|priest|wespe|hummel|"
    r"apc|ifv|tank)\b", re.I)
BAD = re.compile(
    r"water\s?tank|fish\s?tank|fuel\s?tank|gas\s?tank|vape|aquarium|sink|strainer|hose|"
    r"\bcap\b|lid|holder|mount|thread|drain|expansion|toilet|propane|compost|septic|"
    r"measurement|sensor|pump|bottle|jug|container|filter|heater|radiator|coolant|"
    r"resin|photopolymer|\bipa\b|steam|broom|vacuum|solder|airbrush|pressure|"
    r"robot|rc\s?car|drone|cosplay|sword|helmet\s?stand", re.I)

cand = json.load(open("assets/raw/ia_thingiverse_military.json"))
ids = list(cand.keys())
out = []
BATCH = 60
for i in range(0, len(ids), BATCH):
    chunk = ids[i:i + BATCH]
    q = " OR ".join(f'identifier:"{x}"' for x in chunk)
    params = {"q": f"({q})", "fl[]": ["identifier", "title", "licenseurl", "item_size", "downloads"],
              "rows": str(len(chunk)), "output": "json"}
    url = "https://archive.org/advancedsearch.php?" + urllib.parse.urlencode(params, doseq=True)
    for a in range(3):
        try:
            d = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "asset-scout/1.0"}), timeout=90))
            break
        except Exception as e:
            print("retry", e); time.sleep(4); d = None
    if not d:
        continue
    out.extend(d.get("response", {}).get("docs", []))
    time.sleep(0.3)

keep = []
for x in out:
    t = x.get("title") or ""
    if MIL.search(t) and not BAD.search(t):
        keep.append({"id": x["identifier"], "title": t, "license": x.get("licenseurl"),
                     "size": x.get("item_size") or 0, "downloads": x.get("downloads") or 0})
keep.sort(key=lambda r: -r["size"])
json.dump(keep, open("assets/raw/ia_mil_ranked.json", "w"), indent=1)
print("kept", len(keep))
for r in keep[:35]:
    print(f"{r['size']/1e6:8.2f} MB  dl={r['downloads']:<5} {r['license'].split('/licenses/')[-1][:12]:<13} {r['title'][:58]!r} {r['id']}")
