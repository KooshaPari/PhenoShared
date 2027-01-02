#!/usr/bin/env python3
"""Deterministic selection tests for .github/pr-automation/select.py (pure stdlib)."""

import copy
import datetime as dt
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
import select as selector  # noqa: E402


class SelectorTest(unittest.TestCase):
    def setUp(self):
        self.pools = selector._normalize_containers(
            selector.parse_yaml_subset((ROOT / "pools.yaml").read_text(encoding="utf-8"))
        )
        self.ledger = json.loads((ROOT / "quota-state.json").read_text(encoding="utf-8"))
        self.now = dt.datetime(2027, 1, 2, 12, 0, tzinfo=dt.timezone.utc)

    def test_all_14_functions_present_and_no_paid_topups(self):
        self.assertEqual(len(self.pools["functions"]), 14)
        self.assertEqual(self.pools["policy"]["max_spend_usd"], 0)
        self.assertIs(self.pools["policy"]["paid_topups"], False)

    def test_highest_remaining_quota_wins_and_reserves_once(self):
        pools = copy.deepcopy(self.pools)
        pools["functions"] = {"preview_hosting": pools["functions"]["preview_hosting"]}
        pools["functions"]["preview_hosting"]["caps"] = {
            "vercel": 10, "cloudflare_pages": 8, "github_pages": 12
        }
        out = selector.select(pools, self.ledger, repo="KooshaPari/PhenoShared", pr_number="1", now=self.now)
        self.assertEqual(out["selection"]["preview_hosting"]["provider"], "github_pages")
        self.assertEqual(self.ledger["providers"]["github_pages"]["used"], 1)
        self.assertEqual(out["dry_run"], True)
        # Re-run keeps the same assignment rather than piling on.
        out2 = selector.select(pools, self.ledger, repo="KooshaPari/PhenoShared", pr_number="1", now=self.now)
        self.assertEqual(out2["selection"]["preview_hosting"]["status"], "REUSED")
        self.assertEqual(self.ledger["providers"]["github_pages"]["used"], 1)

    def test_failover_on_cooldown_and_skip_if_changed_files_gt(self):
        pools = copy.deepcopy(self.pools)
        pools["functions"] = {"code_review": pools["functions"]["code_review"]}
        pools["functions"]["code_review"]["caps"] = {
            "coderabbit": 50, "codeant": 40, "kilo": 30, "macroscope": 20, "greptile": 10
        }
        self.ledger["providers"]["codeant"] = {
            "cap": 40, "used": 0, "cooldown_until": "2027-01-02T12:05:00+00:00"
        }
        out = selector.select(
            pools, self.ledger, repo="KooshaPari/PhenoShared", pr_number="2",
            changed_files=120, now=self.now,
        )
        # coderabbit skipped (>100 files), codeant on cooldown, kilo has highest remaining.
        self.assertEqual(out["selection"]["code_review"]["provider"], "kilo")

    def test_occ_write_and_conflict(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "quota-state.json"
            path.write_text(json.dumps(self.ledger), encoding="utf-8")
            expected = self.ledger["etag"]
            selector.select(self.pools, self.ledger, repo="r/p", pr_number="9", now=self.now)
            selector.write_ledger(path, self.ledger, expected, False)
            self.assertEqual(json.loads(path.read_text(encoding="utf-8"))["etag"], self.ledger["etag"])
            # Stale etag must conflict, not overwrite.
            with self.assertRaises(selector.ETagConflict):
                selector.write_ledger(path, self.ledger, expected, False)


if __name__ == "__main__":
    unittest.main(verbosity=2)
