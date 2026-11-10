"""Synthetic-only CSV proof with explicit transforms and reversible audit."""

import argparse
import csv
import hashlib
import io
import json
from pathlib import Path
from typing import Any


def parse(raw: bytes) -> list[list[str]]:
    """Read strict UTF-8 comma CSV as strings within declared scope."""
    try:
        records = list(
            csv.reader(io.StringIO(raw.decode("utf-8"), newline=""), strict=True)
        )
    except csv.Error as error:
        raise ValueError("malformed CSV quoting") from error
    if not records or not 1 <= len(records[0]) <= 15:
        raise ValueError("header requires 1..15 columns")
    header = records[0]
    if any(not c.strip() for c in header) or len(set(header)) != len(header):
        raise ValueError("blank or duplicate header")
    if len(records) > 501 or any(len(r) != len(header) for r in records[1:]):
        raise ValueError("row ceiling or width violation")
    return records


def validate(header: list[str], rules: dict[str, Any]) -> None:
    """Reject unknown columns and operations rather than guessing intent."""
    if set(rules) - {"columns", "duplicate_key"}:
        raise ValueError("unknown rule")
    columns, key = rules.get("columns", {}), rules.get("duplicate_key", [])
    if not isinstance(columns, dict) or not isinstance(key, list):
        raise TypeError("invalid rule containers")
    if any(not isinstance(c, str) for c in key) or len(set(key)) != len(key):
        raise ValueError("invalid key columns")
    if any(c not in header for c in key):
        raise ValueError("unknown key column")
    for column, operations in columns.items():
        if column not in header or not isinstance(operations, list):
            raise ValueError("unknown column or invalid operations")
        if any(op not in ("strip", "lower", "upper") for op in operations):
            raise ValueError("unknown operation")


def duplicate_plan(
    rows: list[list[str]], indexes: list[int]
) -> tuple[dict[int, int], list[dict[str, Any]]]:
    """Only drop identical original records; flag blank/conflicting keys."""
    groups: dict[tuple[str, ...], list[int]] = {}
    drops, flags = {}, []
    if not indexes:
        return drops, flags
    for index, row in enumerate(rows):
        key = tuple(row[c] for c in indexes)
        if any(not value.strip() for value in key):
            flags.append({"kind": "blank_duplicate_key", "source_row": index + 2})
        else:
            groups.setdefault(key, []).append(index)
    for members in groups.values():
        if len(members) < 2:
            continue
        first = members[0]
        if any(rows[i] != rows[first] for i in members[1:]):
            flags.append(
                {
                    "kind": "conflicting_duplicate_key",
                    "source_rows": [i + 2 for i in members],
                }
            )
        else:
            drops.update({i: first for i in members[1:]})
    return drops, flags


def transform(row: list[str], header: list[str], rules: dict[str, Any]) -> list[str]:
    """Apply only ordered operations explicitly authorized per column."""
    output = row.copy()
    for column, operations in rules.get("columns", {}).items():
        index = header.index(column)
        for operation in operations:
            output[index] = getattr(output[index], operation)()
    return output


def row_audit(row: list[str], output: list[str], number: int) -> dict[str, Any]:
    """Record exact changed cell strings and logical input row provenance."""
    changes = [
        {"column_index": i, "before": old, "after": new}
        for i, (old, new) in enumerate(zip(row, output))
        if old != new
    ]
    return {"source_row": number, "changes": changes}


def blank_flags(row: list[str], number: int) -> list[dict[str, Any]]:
    """Flag blank strings for review without asserting requiredness or filling."""
    return [
        {
            "kind": "blank_cell_review_required",
            "source_row": number,
            "column_index": col,
            "requiredness": "unknown",
        }
        for col, value in enumerate(row)
        if not value.strip()
    ]


def formula_flags(row: list[str], number: int) -> list[dict[str, Any]]:
    """Flag risky literal text without unsafe spreadsheet execution or rewriting."""
    return [
        {
            "kind": "spreadsheet_formula_risk",
            "source_row": number,
            "column_index": col,
            "mitigation": "not_applied",
        }
        for col, value in enumerate(row)
        if value.lstrip().startswith(("=", "+", "-", "@"))
    ]


def normalized_collisions(
    rows: list[list[str]], header: list[str], rules: dict[str, Any]
) -> list[dict[str, Any]]:
    """Flag keys made equal by formatting; they never authorize deduplication."""
    indexes = [header.index(c) for c in rules.get("duplicate_key", [])]
    groups: dict[tuple[str, ...], list[int]] = {}
    if not indexes:
        return []
    for i, row in enumerate(rows):
        output = transform(row, header, rules)
        key = tuple(output[c] for c in indexes)
        if all(value.strip() for value in key):
            groups.setdefault(key, []).append(i)
    return [
        {"kind": "normalized_key_collision", "source_rows": [i + 2 for i in members]}
        for members in groups.values()
        if len({tuple(rows[i][c] for c in indexes) for i in members}) > 1
    ]


def counts(
    rows: list[list[str]],
    cleaned: list[list[str]],
    drops: dict[int, int],
    provenance: list[dict[str, Any]],
) -> dict[str, int]:
    """Account for every original row, including explicit exact-duplicate removals."""
    return {
        "input_rows": len(rows),
        "output_rows": len(cleaned) - 1,
        "dropped_exact_duplicates": len(drops),
        "changed_cells": sum(len(e["changes"]) for e in provenance),
    }


def prove(raw: bytes, rules: dict[str, Any]) -> tuple[list[list[str]], dict[str, Any]]:
    """Generate a cleaned copy and deterministic logical reconstruction audit."""
    records = parse(raw)
    header, rows = records[0], records[1:]
    validate(header, rules)
    drops, flags = duplicate_plan(
        rows, [header.index(c) for c in rules.get("duplicate_key", [])]
    )
    flags.extend(formula_flags(header, 1))
    flags.extend(normalized_collisions(rows, header, rules))
    cleaned, provenance = [header.copy()], []
    for index, row in enumerate(rows):
        output = transform(row, header, rules)
        entry = row_audit(row, output, index + 2)
        flags.extend(formula_flags(row, index + 2))
        flags.extend(blank_flags(row, index + 2))
        if index in drops:
            entry.update(
                {
                    "status": "dropped_exact_duplicate",
                    "original": row.copy(),
                    "duplicate_of_source_row": drops[index] + 2,
                }
            )
        else:
            entry.update({"status": "retained", "output_row": len(cleaned) + 1})
            cleaned.append(output)
        provenance.append(entry)
    audit = {
        "schema_version": 1,
        "original_sha256": hashlib.sha256(raw).hexdigest(),
        "header": header,
        "rules": rules,
        "rows": provenance,
        "flags": flags,
        "counts": counts(rows, cleaned, drops, provenance),
    }
    return cleaned, audit


def reconstruct(cleaned: list[list[str]], audit: dict[str, Any]) -> list[list[str]]:
    """Recover original logical records; original bytes are preserved separately."""
    records = [audit["header"].copy()]
    for entry in audit["rows"]:
        if entry["status"] == "dropped_exact_duplicate":
            row = entry["original"].copy()
        else:
            row = cleaned[entry["output_row"] - 1].copy()
            for change in entry["changes"]:
                row[change["column_index"]] = change["before"]
        records.append(row)
    return records


def main() -> None:
    """Write only a fresh output directory after validation and reconstruction."""
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("source", "rules", "output"):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    raw = args.source.read_bytes()
    cleaned, audit = prove(raw, json.loads(args.rules.read_text(encoding="utf-8")))
    if reconstruct(cleaned, audit) != parse(raw):
        raise ValueError("reconstruction failed")
    args.output.mkdir(parents=True, exist_ok=False)
    (args.output / "original.csv").write_bytes(raw)
    with (args.output / "cleaned.csv").open(
        "w", encoding="utf-8", newline=""
    ) as stream:
        csv.writer(stream).writerows(cleaned)
    (args.output / "audit.json").write_text(
        json.dumps(audit, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
