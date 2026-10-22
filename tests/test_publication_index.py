import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "01-INDEX.md"
RECEIPT = ROOT / "reports" / "pdf-pointer-resolution-20261022.json"

# The unqualified claim that this concern exists to prevent: it names a file that
# is not in this repository and presents it as if a reader could open it here.
UNQUALIFIED_CLAIM = (
    "The Markdown files are the navigable source set. "
    "`browser-project-audit-20261017.pdf` is a formatted combined reading copy."
)
NAMED_ARTIFACT = "browser-project-audit-20261017.pdf"

# The five files the index lists in its Reading order, which must actually resolve.
READING_ORDER_FILES = [
    "02-FULL-STATE.md",
    "03-GOALS-AND-REQUIREMENTS.md",
    "04-GAPS-AND-TIMING.md",
    "05-FORWARD-PATH-AND-ACCEPTANCE.md",
    "06-EVIDENCE-AND-SOURCE.md",
]


class PublicationIndexTests(unittest.TestCase):
    """01-INDEX.md must not present an artifact as available when it is not in this repository."""

    def setUp(self):
        self.index_text = INDEX.read_text(encoding="utf-8")
        self.receipt = json.loads(RECEIPT.read_text(encoding="utf-8"))

    def test_every_reading_order_file_resolves_in_this_repository(self):
        """Each file the index directs a reader to must actually be present."""
        for name in READING_ORDER_FILES:
            with self.subTest(file=name):
                self.assertIn(name, self.index_text)
                self.assertTrue((ROOT / name).is_file(), f"{name} is listed but missing")

    def test_index_does_not_assert_the_named_artifact_is_available_here(self):
        """The dangling pointer must not be reinstated in its original unqualified form."""
        self.assertNotIn(
            UNQUALIFIED_CLAIM,
            self.index_text,
            "01-INDEX.md reinstated the unqualified claim that the PDF is available here",
        )

    def test_mention_of_the_named_artifact_is_qualified_not_asserted(self):
        """Any surviving mention must say the artifact is unavailable, not offer it."""
        mentions = [
            line for line in self.index_text.splitlines() if NAMED_ARTIFACT in line
        ]
        self.assertTrue(mentions, "the historical pointer was erased rather than qualified")
        for line in mentions:
            with self.subTest(line=line[:60]):
                self.assertRegex(
                    line,
                    r"was a local-only",
                    "the artifact is named without being marked as no longer available here",
                )
                self.assertRegex(
                    line,
                    r"rather than an available artifact",
                    "the artifact is not marked unavailable",
                )

    def test_index_defers_to_the_receipt_for_the_evidence(self):
        """The qualification must point at the receipt that records its basis."""
        self.assertIn(RECEIPT.relative_to(ROOT).as_posix(), self.index_text)

    def test_receipt_sentences_agree_with_the_file_on_disk(self):
        """The receipt's before/after text must match what the index actually says."""
        applied = self.receipt["applied_change"]
        self.assertNotIn(applied["prior_sentence"], self.index_text)
        self.assertIn(applied["new_sentence"], self.index_text)

    def test_receipt_records_the_artifact_as_unpinned_and_uncommitted(self):
        """The receipt must not drift into claiming the artifact is served by this repo."""
        dangling = self.receipt["findings"]["pointer_was_dangling_with_respect_to_this_repository"]
        self.assertFalse(dangling["tracked_in_repo"])
        self.assertFalse(dangling["ever_tracked_on_any_branch"])
        self.assertFalse(dangling["built_by_any_script_here"])
        self.assertFalse(dangling["pinned_by_repo_sha256sums"])
        self.assertTrue(self.receipt["findings"]["located_artifact"]["not_committed_to_this_repository"])

    def test_receipt_carries_an_explicit_non_claim_list(self):
        """Every finding this receipt makes must be bounded by a stated non-claim."""
        not_claimed = self.receipt["not_claimed"]
        self.assertGreaterEqual(len(not_claimed), 5)
        for entry in not_claimed:
            with self.subTest(entry=entry[:50]):
                self.assertTrue(entry.startswith("Not claimed:"), entry)

    def test_receipt_does_not_assert_user_acceptance(self):
        """This is a pointer fix, not an acceptance event."""
        blob = json.dumps(self.receipt)
        for forbidden in ("user_accepted", "user acceptance granted", "accepted_by_user"):
            with self.subTest(token=forbidden):
                self.assertNotIn(forbidden, blob)

    def test_receipt_records_the_docket_and_the_named_pdf_as_different_documents(self):
        """The two PDFs must not be conflated; that conflation is what enabled the rebuild path."""
        findings = self.receipt["findings"]
        self.assertEqual(findings["comparison_against_the_repos_own_pdf"]["pages"], 32)
        self.assertEqual(findings["located_artifact"]["pages"], 12)
        self.assertNotEqual(
            findings["comparison_against_the_repos_own_pdf"]["title"],
            findings["located_artifact"]["title"],
        )
        self.assertTrue(
            findings["comparison_against_the_repos_own_pdf"][
                "this_is_a_different_document_from_the_named_pdf"
            ]
        )


if __name__ == "__main__":
    unittest.main()
