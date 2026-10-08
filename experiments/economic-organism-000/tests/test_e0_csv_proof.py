"""Safety-focused synthetic verification, no customer or demand evidence."""

import csv
import hashlib
import io
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from e0_csv_proof import parse, prove, reconstruct


def encoded(records: list[list[str]]) -> bytes:
    stream = io.StringIO(newline="")
    csv.writer(stream).writerows(records)
    return stream.getvalue().encode("utf-8")


class CsvProofTests(unittest.TestCase):
    def test_exact_duplicate_and_reconstruction(self):
        raw = encoded([["id", "name"], ["001", " A "], ["001", " A "]])
        rules = {"columns": {"name": ["strip", "lower"]}, "duplicate_key": ["id"]}
        cleaned, audit = prove(raw, rules)
        self.assertEqual(cleaned, [["id", "name"], ["001", "a"]])
        self.assertEqual(reconstruct(cleaned, audit), parse(raw))
        self.assertEqual(audit["original_sha256"], hashlib.sha256(raw).hexdigest())
        self.assertEqual(audit["counts"]["dropped_exact_duplicates"], 1)
        self.assertEqual(prove(raw, rules), (cleaned, audit))

    def test_conflicting_group_never_drops_even_identical_subset(self):
        raw = encoded([["id", "name"], ["1", "A"], ["1", "A"], ["1", "B"]])
        cleaned, audit = prove(raw, {"duplicate_key": ["id"]})
        self.assertEqual(cleaned, parse(raw))
        self.assertEqual(audit["flags"][0]["kind"], "conflicting_duplicate_key")

    def test_blank_keys_retained(self):
        raw = encoded([["id"], [""], [""], ["  "]])
        cleaned, audit = prove(raw, {"duplicate_key": ["id"]})
        self.assertEqual(len(cleaned), 4)
        self.assertEqual(
            sum(f["kind"] == "blank_duplicate_key" for f in audit["flags"]), 3
        )

    def test_blank_nonkey_cell_flagged_without_filling(self):
        raw = encoded([["id", "optional"], ["001", "  "]])
        cleaned, audit = prove(raw, {"duplicate_key": ["id"]})
        self.assertEqual(cleaned, parse(raw))
        self.assertEqual(reconstruct(cleaned, audit), parse(raw))
        self.assertEqual(
            audit["flags"],
            [
                {
                    "kind": "blank_cell_review_required",
                    "source_row": 2,
                    "column_index": 1,
                    "requiredness": "unknown",
                }
            ],
        )

    def test_formula_header_flagged_unchanged(self):
        raw = encoded([["=1+1", "  @header"], ["hello", "world"]])
        cleaned, audit = prove(raw, {})
        self.assertEqual(cleaned, parse(raw))
        self.assertEqual(reconstruct(cleaned, audit), parse(raw))
        self.assertEqual(len(audit["flags"]), 2)
        self.assertTrue(
            all(
                f["kind"] == "spreadsheet_formula_risk"
                and f["source_row"] == 1
                and f["mitigation"] == "not_applied"
                for f in audit["flags"]
            )
        )

    def test_semantic_strings_multiline_unicode_and_risks(self):
        values = ["001", "NaN", "NULL", "=SUM(A1:A2)", " +1", "-5", "@x", 'ی\n猫,"x"']
        raw = encoded([["value"]] + [[value] for value in values])
        cleaned, audit = prove(raw, {})
        self.assertEqual(cleaned, parse(raw))
        self.assertEqual(reconstruct(cleaned, audit), parse(raw))
        self.assertEqual(len(audit["flags"]), 4)
        self.assertTrue(
            all(flag["mitigation"] == "not_applied" for flag in audit["flags"])
        )

    def test_normalized_keys_do_not_authorize_new_drops(self):
        raw = encoded([["id"], ["a"], [" A "]])
        cleaned, audit = prove(
            raw, {"columns": {"id": ["strip", "upper"]}, "duplicate_key": ["id"]}
        )
        self.assertEqual(len(cleaned), 3)
        self.assertEqual(audit["counts"]["dropped_exact_duplicates"], 0)
        self.assertEqual(audit["flags"][0]["kind"], "normalized_key_collision")
        self.assertEqual(reconstruct(cleaned, audit), parse(raw))

    def test_reject_bad_shapes_and_scope(self):
        invalid = [
            b"",
            b"a,a\n1,2\n",
            b"a, \n1,2\n",
            b"a,b\n1\n",
            b"a\n\n",
            b'a\n"unterminated',
        ]
        invalid.extend([encoded([["x"] * 16]), encoded([["a"]] + [["1"]] * 501)])
        for raw in invalid:
            with self.subTest(raw=raw[:30]), self.assertRaises(ValueError):
                parse(raw)

    def test_exact_scope_boundary(self):
        raw = encoded([[f"c{i}" for i in range(15)]] + [["000"] * 15] * 500)
        cleaned, audit = prove(raw, {})
        self.assertEqual(audit["counts"]["input_rows"], 500)
        self.assertEqual(reconstruct(cleaned, audit), parse(raw))

    def test_invalid_rules_fail(self):
        for rules in (
            {"unknown": 1},
            {"columns": {"no": ["strip"]}},
            {"columns": {"id": ["guess"]}},
            {"duplicate_key": ["id", "id"]},
            {"duplicate_key": ["no"]},
            {"columns": []},
        ):
            with self.subTest(rules=rules), self.assertRaises((ValueError, TypeError)):
                prove(b"id\n001\n", rules)


if __name__ == "__main__":
    unittest.main()
