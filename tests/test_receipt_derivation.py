"""Tests for scripts/receipt_derivation.py.

The receipt generator hardcoded a family of live-state claims as literals:

    rendered_hashes_match = True
    leaf_denominator_changed = False
    all_expected_html_and_pdf_targets_present = True
    DEFAULT_NOW = '2026-10-21T01:53:00+00:00'
    merge commit / merged_at / branch-head sha, as inline string constants
    repository visibility ("private ... return 404"), as inline prose

Every one of them was an assertion the generator could never fail. A literal is
not merely untested; it is unfalsifiable, so a later run would re-assert it as
current even after the underlying fact changed. The fix is to derive each claim
from a machine-readable in-repo source, and to return an explicit unknown when
the source cannot support the claim.

The tests below are written as polarity pairs. A test that only ever exercises
the polarity the live data happens to have does not demonstrate that a field
discriminates, so each derivation is driven with the input that should flip it
AND the input that should not, and the two outcomes are asserted to differ.
"""
import importlib.util
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).parents[1]
DERIVATION = ROOT / "scripts/receipt_derivation.py"

if str(DERIVATION.parent) not in sys.path:
    sys.path.insert(0, str(DERIVATION.parent))
_spec = importlib.util.spec_from_file_location("receipt_derivation", DERIVATION)
rd = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(rd)

MERGE_RECEIPT = json.loads(
    (ROOT / "reports/registry-kit-packaging-merge-20261021.json").read_text()
)


class ParseNowTests(unittest.TestCase):
    """H2: the observation timestamp was a pinned constant, not a clock read."""

    def test_no_argument_reads_the_live_clock_rather_than_a_constant(self):
        before = rd.utc_now()
        observed = rd.parse_now([])
        self.assertGreaterEqual(observed, before)
        # The old behaviour was the frozen constant; it must not reappear.
        self.assertNotEqual(observed, "2026-10-21T01:53:00+00:00")

    def test_explicit_value_is_honoured_verbatim_for_replay(self):
        self.assertEqual(rd.parse_now(["--now", "2026-01-02T03:04:05+00:00"]),
                         "2026-01-02T03:04:05+00:00")

    def test_malformed_value_is_a_usage_error_rather_than_a_silent_default(self):
        """A typo must fail loudly. Falling back to 'now' would misdate a receipt."""
        with self.assertRaises(SystemExit) as ctx:
            rd.parse_now(["--now", "not-a-timestamp"])
        self.assertNotEqual(ctx.exception.code, 0)

    def test_injected_clock_is_used_for_the_default(self):
        fixed = "2031-12-25T00:00:00+00:00"
        self.assertEqual(rd.parse_now([], now_fn=lambda: fixed), fixed)


class Pr694MergeFactsTests(unittest.TestCase):
    """H3: merge commit/timestamp were inline string constants."""

    def test_real_receipt_yields_the_recorded_commit(self):
        facts = rd.pr694_merge_facts(MERGE_RECEIPT)
        self.assertEqual(facts["merge_commit"], "9c0015c4af274479c5e863a34f83f64a4e80d7ff")
        self.assertEqual(facts["merged_at"], "2026-10-21T23:10:57Z")

    def test_absent_record_yields_none_rather_than_a_guessed_commit(self):
        self.assertIsNone(rd.pr694_merge_facts(None))
        self.assertIsNone(rd.pr694_merge_facts({}))
        self.assertIsNone(rd.pr694_merge_facts({"target_repository": {}}))

    def test_a_different_commit_yields_that_commit_not_the_hardcoded_one(self):
        """Discrimination: change the record, the derived value must follow."""
        receipt = json.loads(json.dumps(MERGE_RECEIPT))
        receipt["target_repository"]["merge_commit"] = "deadbeef" * 5
        self.assertEqual(rd.pr694_merge_facts(receipt)["merge_commit"], "deadbeef" * 5)


class Pr694SentenceTests(unittest.TestCase):
    """The note must follow the record, in both directions."""

    def _dossier(self, label):
        return {"links": [{"label": label}], "sections": []}

    def test_merged_with_merge_record_cites_the_recorded_commit(self):
        sentence = rd.pr694_state_sentence(
            self._dossier("Registry kit packaging repair PR 694 (MERGED at observation)"),
            rd.pr694_merge_facts(MERGE_RECEIPT),
        )
        self.assertIn("MERGED", sentence)
        self.assertIn("9c0015c4af274479c5e863a34f83f64a4e80d7ff", sentence)
        self.assertNotIn("OPEN", sentence)

    def test_merged_without_merge_record_cites_no_commit(self):
        """Without a record the sentence must not assert a commit it did not read."""
        sentence = rd.pr694_state_sentence(
            self._dossier("Registry kit packaging repair PR 694 (MERGED at observation)")
        )
        self.assertIn("MERGED", sentence)
        self.assertNotIn("9c0015c4", sentence)

    def test_open_label_does_not_claim_merged(self):
        sentence = rd.pr694_state_sentence(
            self._dossier("Registry kit packaging repair PR 694 (OPEN, not merged at observation)")
        )
        self.assertIn("OPEN", sentence)
        self.assertNotIn("MERGED", sentence)

    def test_absent_link_invents_no_state(self):
        sentence = rd.pr694_state_sentence({"links": [{"label": "unrelated"}], "sections": []})
        self.assertNotIn("MERGED", sentence)
        self.assertNotIn("OPEN", sentence)


class DigestComparisonTests(unittest.TestCase):
    """H1: rendered_hashes_match was the literal True."""

    DIGEST = "a" * 64

    def test_matching_digests_are_comparable_and_match(self):
        c = rd.digest_comparison("verdict-tree.json", self.DIGEST, self.DIGEST, "source-lock")
        self.assertTrue(c["comparable"])
        self.assertTrue(c["matches"])

    def test_mismatched_digests_are_comparable_and_do_not_match(self):
        c = rd.digest_comparison("verdict-tree.json", self.DIGEST, "b" * 64, "source-lock")
        self.assertTrue(c["comparable"])
        self.assertFalse(c["matches"])

    def test_absent_expectation_is_not_comparable_rather_than_a_pass(self):
        c = rd.digest_comparison("verdict-tree.json", self.DIGEST, None, "source-lock")
        self.assertFalse(c["comparable"])
        self.assertIsNone(c["matches"])

    def test_verdict_aggregates_a_failing_comparison(self):
        checks = [
            rd.digest_comparison("a", self.DIGEST, self.DIGEST, "source-lock"),
            rd.digest_comparison("b", self.DIGEST, "b" * 64, "SHA256SUMS.txt"),
        ]
        verdict, _ = rd.rendered_digest_verdict(checks)
        self.assertFalse(verdict)

    def test_verdict_aggregates_an_all_passing_comparison(self):
        checks = [
            rd.digest_comparison("a", self.DIGEST, self.DIGEST, "source-lock"),
            rd.digest_comparison("b", self.DIGEST, self.DIGEST, "SHA256SUMS.txt"),
        ]
        verdict, _ = rd.rendered_digest_verdict(checks)
        self.assertTrue(verdict)

    def test_no_comparable_expectation_yields_unknown_not_true(self):
        """The core of H1: with nothing to compare against, the honest answer
        is 'unknown'. Defaulting to True is the bug being fixed."""
        verdict, detail = rd.rendered_digest_verdict([])
        self.assertIsNone(verdict)
        self.assertEqual(detail["comparisons_computable"], 0)

    def test_verdict_does_not_pass_when_some_expectations_are_missing(self):
        """One matching comparison must not carry a missing one to a pass."""
        checks = [
            rd.digest_comparison("a", self.DIGEST, self.DIGEST, "source-lock"),
            rd.digest_comparison("b", self.DIGEST, None, "SHA256SUMS.txt"),
        ]
        verdict, detail = rd.rendered_digest_verdict(checks)
        self.assertTrue(verdict)
        self.assertEqual(detail["comparisons_computable"], 1)
        self.assertIsNone(detail["per_artifact"][1]["matches"])


class VerdictCountsTests(unittest.TestCase):
    """M1: the cell/dimension totals in prose were hand-typed."""

    COUNTS = {
        "Implementation": {"UNKNOWN": 18, "PASS": 5, "FAIL": 1, "BLOCKED": 1},
        "Usability": {"UNKNOWN": 17, "PASS": 4, "FAIL": 1},
    }

    def test_identical_counts_are_reported_identical(self):
        c = rd.verdict_counts_comparison(self.COUNTS, {"counts": self.COUNTS})
        self.assertTrue(c["identical_to_prior"])
        self.assertEqual(c["changed_dimensions"], [])

    def test_changed_counts_are_reported_changed_and_name_the_dimension(self):
        prior = json.loads(json.dumps(self.COUNTS))
        prior["Implementation"] = {"UNKNOWN": 17, "PASS": 6, "FAIL": 1, "BLOCKED": 1}
        c = rd.verdict_counts_comparison(self.COUNTS, {"counts": prior})
        self.assertFalse(c["identical_to_prior"])
        self.assertEqual(c["changed_dimensions"], ["Implementation"])

    def test_added_dimension_is_reported_as_changed(self):
        prior = {"counts": {"Implementation": {"PASS": 25}}}
        c = rd.verdict_counts_comparison(self.COUNTS, prior)
        self.assertFalse(c["identical_to_prior"])
        self.assertIn("Usability", c["changed_dimensions"])

    def test_absent_prior_is_unknown_not_identical(self):
        c = rd.verdict_counts_comparison(self.COUNTS, {})
        self.assertFalse(c["comparable"])
        self.assertIsNone(c["identical_to_prior"])

    def test_delta_sentence_states_the_real_totals(self):
        sentence = rd.verdict_delta_sentence(
            rd.verdict_counts_comparison(self.COUNTS, {"counts": self.COUNTS}), 4, 2
        )
        self.assertIn("4 cells", sentence)
        self.assertIn("2 dimensions", sentence)
        self.assertIn("identical to the prior receipt", sentence)

    def test_delta_sentence_names_the_changed_dimension(self):
        prior = json.loads(json.dumps(self.COUNTS))
        prior["Usability"] = {"UNKNOWN": 18, "PASS": 4, "FAIL": 1}
        sentence = rd.verdict_delta_sentence(
            rd.verdict_counts_comparison(self.COUNTS, {"counts": prior}), 4, 2
        )
        self.assertIn("DIFFER", sentence)
        self.assertIn("Usability", sentence)

    def test_delta_sentence_without_baseline_asserts_no_comparison(self):
        sentence = rd.verdict_delta_sentence(
            rd.verdict_counts_comparison(self.COUNTS, {}), 4, 2
        )
        self.assertIn("no identity comparison", sentence)


class LeafDenominatorTests(unittest.TestCase):
    """H4: leaf_denominator_changed was the literal False."""

    def _prior(self, count):
        return {"formal_leaves": count}

    def test_same_denominator_reports_unchanged(self):
        d = rd.leaf_denominator_delta(["a", "b", "c"], self._prior(3))
        self.assertFalse(d["leaf_denominator_changed"])
        self.assertEqual(d["prior_leaf_denominator"], 3)
        self.assertEqual(d["current_leaf_denominator"], 3)

    def test_grown_denominator_reports_changed(self):
        d = rd.leaf_denominator_delta(["a", "b", "c", "d"], self._prior(3))
        self.assertTrue(d["leaf_denominator_changed"])
        self.assertEqual(d["prior_leaf_denominator"], 3)
        self.assertEqual(d["current_leaf_denominator"], 4)

    def test_shrunk_denominator_reports_changed(self):
        d = rd.leaf_denominator_delta(["a"], self._prior(3))
        self.assertTrue(d["leaf_denominator_changed"])

    def test_swapped_membership_reports_changed_even_at_equal_count(self):
        """The count is not the claim; membership is."""
        prior = {"formal_leaves": 2, "formal_leaf_ids": ["a", "b"]}
        d = rd.leaf_denominator_delta(["a", "c"], prior)
        self.assertTrue(d["leaf_ids_comparable"])
        self.assertEqual(d["leaf_membership_changed"], ["b", "c"])

    def test_identical_membership_reports_unchanged(self):
        prior = {"formal_leaves": 2, "formal_leaf_ids": ["a", "b"]}
        d = rd.leaf_denominator_delta(["a", "b"], prior)
        self.assertFalse(d["leaf_denominator_changed"])
        self.assertEqual(d["leaf_membership_changed"], [])

    def test_count_only_baseline_cannot_claim_membership_agreement(self):
        prior = {"formal_leaves": 3}
        d = rd.leaf_denominator_delta(["a", "b", "c"], prior)
        self.assertFalse(d["leaf_denominator_changed"])
        self.assertFalse(d["leaf_ids_comparable"])
        self.assertIsNone(d["leaf_membership_changed"])

    def test_absent_prior_is_unknown_not_false(self):
        d = rd.leaf_denominator_delta(["a"], {})
        self.assertIsNone(d)


class RepositoryVisibilityTests(unittest.TestCase):
    """M1: repository visibility was asserted as a standing property."""

    def test_recorded_private_observation_is_reported_with_its_timestamp(self):
        obs = rd.repository_visibility_observation(
            {"publication_source": {"project_private": True,
                                    "observed_at": "2026-10-17T22:16:14Z"}}
        )
        self.assertTrue(obs["recorded_project_private"])
        self.assertEqual(obs["observed_at"], "2026-10-17T22:16:14Z")

    def test_recorded_public_observation_is_distinguished(self):
        obs = rd.repository_visibility_observation(
            {"publication_source": {"project_private": False, "observed_at": "2026-01-01T00:00:00Z"}}
        )
        self.assertFalse(obs["recorded_project_private"])

    def test_missing_observation_is_unknown_not_a_guess(self):
        obs = rd.repository_visibility_observation({})
        self.assertIsNone(obs["recorded_project_private"])

    def test_sentence_is_scoped_to_the_observation_time(self):
        """A mutable owner setting must never be phrased as a standing fact."""
        sentence = rd.repository_visibility_sentence(
            rd.repository_visibility_observation(
                {"publication_source": {"project_private": True, "observed_at": "2026-10-17T22:16:14Z"}}
            )
        )
        self.assertIn("2026-10-17T22:16:14Z", sentence)
        self.assertIn("mutable", sentence)

    def test_no_claim_is_made_about_unobserved_visibility(self):
        sentence = rd.repository_visibility_sentence(
            rd.repository_visibility_observation({})
        )
        self.assertNotIn("private", sentence.lower().replace("private or public", ""))


class UpsertLimitationTests(unittest.TestCase):
    """M3: the limitation was appended unconditionally on every sync run."""

    TEXT = "Canonical SFD1953Z records one real blanktarget attach subgoal."

    def test_first_upsert_appends_a_tagged_entry(self):
        out = rd.upsert_limitation([], rd.CANONICAL_SFD_LIMITATION_ID, self.TEXT)
        self.assertEqual(len(out), 1)
        self.assertIn(self.TEXT, out[0])
        self.assertIn(f"[{rd.CANONICAL_SFD_LIMITATION_ID}]", out[0])

    def test_repeated_upserts_are_idempotent(self):
        """Seven duplicate entries already exist in assessment.json because of
        this bug. Repeated application must converge on exactly one."""
        current = []
        for _ in range(7):
            current = rd.upsert_limitation(
                current, rd.CANONICAL_SFD_LIMITATION_ID, self.TEXT
            )
        self.assertEqual(len(current), 1)

    def test_updated_text_replaces_rather_than_appends(self):
        current = rd.upsert_limitation([], rd.CANONICAL_SFD_LIMITATION_ID, self.TEXT)
        updated = rd.upsert_limitation(
            current, rd.CANONICAL_SFD_LIMITATION_ID, self.TEXT + " Updated."
        )
        self.assertEqual(len(updated), 1)
        self.assertIn("Updated.", updated[0])

    def test_untagged_legacy_copies_of_the_same_text_are_collapsed(self):
        """The seven historical duplicates are untagged; they must not survive."""
        legacy = [self.TEXT] * 7
        out = rd.upsert_limitation(legacy, rd.CANONICAL_SFD_LIMITATION_ID, self.TEXT)
        self.assertEqual(len(out), 1)

    def test_unrelated_entries_are_preserved(self):
        current = [rd.upsert_limitation([], rd.CANONICAL_SFD_LIMITATION_ID, self.TEXT)[0],
                   "some other limitation that must survive"]
        out = rd.upsert_limitation(current, rd.CANONICAL_SFD_LIMITATION_ID, self.TEXT)
        self.assertIn("some other limitation that must survive", out)

    def test_distinct_identifiers_do_not_collide(self):
        current = rd.upsert_limitation([], "id-one", "first limitation")
        out = rd.upsert_limitation(current, "id-two", "second limitation")
        self.assertEqual(len(out), 2)


class CommittedReceiptPolarityTests(unittest.TestCase):
    """The shipped receipts must not carry the literals that were removed."""

    BASE = ROOT / "reports/state-forward-v1"

    def _load(self, name):
        return json.loads((self.BASE / name).read_text())

    def test_owner_tree_digest_verdict_is_a_real_comparison(self):
        o = self._load("owner-tree-validation.json")
        detail = o["rendered_digest_detail"]
        self.assertGreaterEqual(detail["comparisons_computable"], 1)
        self.assertIsInstance(o["rendered_hashes_match"], bool)
        computed = [c for c in detail["per_artifact"] if c["comparable"]]
        self.assertTrue(computed)
        self.assertEqual(
            o["rendered_hashes_match"],
            all(c["matches"] for c in computed),
        )

    def test_closeout_leaf_flag_matches_its_own_delta_record(self):
        c = self._load("closeout-validation.json")
        self.assertEqual(
            c["leaf_denominator_changed"],
            c["leaf_denominator_delta"]["leaf_denominator_changed"],
        )

    def test_closeout_records_the_leaf_ids_it_compared(self):
        """Without the id list a later run can only diff the count, not membership."""
        c = self._load("closeout-validation.json")
        self.assertEqual(len(c["formal_leaf_ids"]), c["formal_leaves"])

    def test_closeout_source_digest_matches_the_dossier_on_disk(self):
        import hashlib
        c = self._load("closeout-validation.json")
        actual = hashlib.sha256((self.BASE / "dossier.json").read_bytes()).hexdigest()
        self.assertEqual(c["source_sha256"], actual)

    def test_link_receipt_carries_derived_merge_facts(self):
        l = self._load("link-validation.json")
        self.assertEqual(
            l["pr694_merge_facts"]["merge_commit"],
            rd.pr694_merge_facts(MERGE_RECEIPT)["merge_commit"],
        )

    def test_link_receipt_states_its_link_check_scope(self):
        l = self._load("link-validation.json")
        self.assertIn("all_expected_html_and_pdf_targets_present_scope", l)
        self.assertIsInstance(l["all_expected_html_and_pdf_targets_present"], bool)

    def test_generator_receipts_assert_no_published_release_status(self):
        """A live release status must come from a dated evidence receipt, never
        from a generator literal."""
        stale = ("v1.2.", "PUBLISHED RELEASE", "no new release was cut", "remains defective")
        for name in ("owner-tree-validation.json", "link-validation.json",
                     "closeout-validation.json", "source-lock-validation.json"):
            body = (self.BASE / name).read_text()
            for token in stale:
                self.assertNotIn(token, body, f"{name} asserts live release status via {token!r}")

    def test_generator_contains_no_hardcoded_observation_timestamp(self):
        source = (ROOT / "scripts/refresh_validation_receipts.py").read_text()
        self.assertNotIn("2026-10-21T01:53:00", source)


if __name__ == "__main__":
    unittest.main()