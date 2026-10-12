"""Local draft acceptance checks; not an eBay listing API payload validator."""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).parent
FIELDS = ("item", "color", "brand", "dimensions", "condition")


def expected_description(s):
    lines = [f"Item: {s['item']}.", f"Color: {s['color']}."]
    for field in ("brand", "dimensions", "condition"):
        value = s[field] if s[field] is not None else "not supplied"
        lines.append(f"{field.capitalize()}: {value}.")
    lines.extend(f"Exception: {n}." for n in s["source_notes"])
    return "\n".join(lines)


def validate(facts, drafts):
    errors = []
    source = {s["id"]: s for s in facts["items"]}
    ids = [d["id"] for d in drafts["items"]]
    if len(source) != 10 or len(ids) != 10 or set(ids) != set(source) or len(set(ids)) != 10:
        errors.append("C1 exact ten-item coverage failed")
    if drafts.get("publication_status") != "LOCAL_REVIEW_ONLY":
        errors.append("C6 local-only status failed")
    for d in drafts["items"]:
        s = source.get(d["id"])
        if s is None:
            continue
        expected_title = " ".join(v for v in (s["brand"], s["item"], s["color"]) if v)
        if not 1 <= len(d["title"]) <= 80 or d["title"] != expected_title:
            errors.append(f"C2 title unsupported or out of bounds: {s['id']}")
        if d["specifics"] != {f: s[f] for f in FIELDS} or d["description"] != expected_description(s):
            errors.append(f"C3 factual fidelity failed: {s['id']}")
        if d["exceptions"] != s["source_notes"] or not d["needs_review"]:
            errors.append(f"C4 exception/review preservation failed: {s['id']}")
        index = facts["items"].index(s)
        if d["provenance"] != {f: f"facts.json#/items/{index}/{f}" for f in FIELDS}:
            errors.append(f"C5 provenance failed: {s['id']}")
        if any(d.get(f) is not None for f in ("price", "category_id", "condition_id", "shipping")) or d["photos"]:
            errors.append(f"C6 unsafe completion failed: {s['id']}")
    return errors


if __name__ == "__main__":
    facts = json.loads((ROOT / "facts.json").read_text())
    drafts = json.loads((ROOT / "drafts.json").read_text())
    errors = validate(facts, drafts)
    print(json.dumps({"passed": not errors, "core_checks": 6, "items": len(drafts["items"]),
                      "fact_sha256": hashlib.sha256((ROOT / "facts.json").read_bytes()).hexdigest(),
                      "errors": errors}, indent=2))
    raise SystemExit(bool(errors))
