#!/usr/bin/env python3
"""Inspect an audit corpus read-only; emit counts and hashes, never corpus text."""
import argparse
from collections import Counter
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re


def fingerprint(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def inspect_rubric(data, schema):
    criteria = data.get("criteria", [])
    domains = Counter(row.get("domain") for row in criteria)
    ids = Counter(row.get("id") for row in criteria)
    required = schema["required"]
    properties = schema["properties"]
    failures = Counter()
    for row in criteria:
        if any(key not in row for key in required):
            failures["missing_required_fields"] += 1
        if set(row) - set(properties):
            failures["unknown_fields"] += 1
        for key, rules in properties.items():
            if key not in row:
                continue
            value = row[key]
            types = rules.get("type", [])
            types = [types] if isinstance(types, str) else types
            matches = {"string": isinstance(value, str),
                       "number": isinstance(value, (int, float))
                       and not isinstance(value, bool), "null": value is None}
            if types and not any(matches.get(t, False) for t in types):
                failures["invalid_field_type"] += 1
                continue
            if "enum" in rules and value not in rules["enum"]:
                failures["invalid_enum"] += 1
            if isinstance(value, str):
                if "pattern" in rules and not re.search(rules["pattern"], value):
                    failures["invalid_pattern"] += 1
                if len(value) < rules.get("minLength", 0):
                    failures["short_string"] += 1
            if isinstance(value, (int, float)) and not isinstance(value, bool):
                if value < rules.get("minimum", float("-inf")):
                    failures["below_minimum"] += 1
                if value > rules.get("maximum", float("inf")):
                    failures["above_maximum"] += 1
    declarations = data.get("domains", [])
    declared = {row.get("domain", row.get("name")): row.get("count")
                for row in declarations}
    result = {
        "criteria": len(criteria), "unique_ids": len(ids),
        "duplicate_id_groups": sum(n > 1 for n in ids.values()),
        "duplicate_id_extra_rows": sum(n - 1 for n in ids.values()),
        "actual_domains": len(domains), "declared_domains": len(declarations),
        "declared_total_matches": data.get("total_criteria") == len(criteria),
        "domain_declarations_match": dict(domains) == declared,
        "schema_failures": dict(sorted(failures.items())),
    }
    result["valid"] = (result["declared_total_matches"]
                       and result["domain_declarations_match"]
                       and not result["duplicate_id_extra_rows"] and not failures)
    return result


def inspect_evidence(data, rubric, root):
    counts = Counter()
    rows = data.get("index", [])
    for row in rows:
        raw = row.get("resolved_path")
        if not isinstance(raw, str) or not raw.strip():
            counts["empty_path"] += 1
            continue
        path = (root / raw).resolve()
        if not path.is_relative_to(root.resolve()):
            counts["outside_corpus"] += 1
        elif not path.exists():
            counts["missing_path"] += 1
        elif path.is_dir():
            counts["directory_anchor"] += 1
        elif path.is_file():
            counts["existing_file"] += 1
        else:
            counts["other_path"] += 1
    index_ids = Counter(row.get("id") for row in rows)
    rubric_ids = Counter(row.get("id") for row in rubric["criteria"])
    summary = data.get("summary", {})
    per_domain_resolved = sum(row.get("resolved", 0)
                              for row in summary.get("by_domain", {}).values())
    result = {
        "entries": len(rows), "path_counts": dict(sorted(counts.items())),
        "index_id_multiplicity_matches_rubric": index_ids == rubric_ids,
        "fallback_anchors": sum(row.get("resolution") == "fallback-anchor"
                                for row in rows),
        "summary_total_matches": summary.get("total") == len(rows),
        "summary_resolved": summary.get("resolved"),
        "sum_domain_resolved": per_domain_resolved,
        "summary_domain_resolved_matches": summary.get("resolved") == per_domain_resolved,
    }
    # Existing directories are discovery anchors, not criterion-level evidence.
    result["valid"] = (counts["existing_file"] == len(rows)
                       and not result["fallback_anchors"]
                       and result["index_id_multiplicity_matches_rubric"]
                       and result["summary_total_matches"]
                       and result["summary_domain_resolved_matches"])
    return result


def validate(root):
    names = ["CONSOLIDATED_RUBRIC.json", "rubric/rubric-v1.json",
             "rubric/schema.json", "rubric/evidence-index.json"]
    before = {name: fingerprint(root / name) for name in names}
    data = {name: json.loads((root / name).read_text()) for name in names}
    original = data[names[0]]
    normalized = data[names[1]]
    schema = data[names[2]]
    normalize_title = lambda row: " ".join(row["title"].lower().split())
    input_titles = Counter(normalize_title(row) for row in original["criteria"])
    output_titles = Counter(normalize_title(row) for row in normalized["criteria"])
    relation = {
        "input_declared_by_normalized": normalized.get("deduped_from"),
        "input_count_matches_lineage": normalized.get("deduped_from") == len(original["criteria"]),
        "removed_rows": len(original["criteria"]) - len(normalized["criteria"]),
        "normalized_titles_absent_from_input": sum((output_titles - input_titles).values()),
        "input_timestamp_precedes_normalized": original.get("generated_at", "")
        < normalized.get("generated_at", ""),
    }
    result = {"observed_utc": datetime.now(timezone.utc).isoformat(),
              "source_hashes": before, "lineage": relation,
              "normalized": inspect_rubric(normalized, schema),
              "precursor": inspect_rubric(original, schema),
              "evidence": inspect_evidence(data[names[3]], normalized, root)}
    after = {name: fingerprint(root / name) for name in names}
    result["sources_unchanged"] = before == after
    result["acceptance"] = "PASS" if (result["normalized"]["valid"]
                            and result["evidence"]["valid"]
                            and result["sources_unchanged"]) else "FAIL"
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    args = parser.parse_args()
    try:
        result = validate(args.root.resolve())
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        # Deliberately omit exception text: paths and malformed values may be private.
        print(json.dumps({"acceptance": "ERROR", "reason": "unreadable_or_invalid_input"}))
        return 2
    print(json.dumps(result, indent=2, sort_keys=True))
    return 0 if result["acceptance"] == "PASS" else 1


if __name__ == "__main__":
    raise SystemExit(main())
