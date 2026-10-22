"""Tests for scripts/refresh_validation_receipts.py.

The receipt generator once hardcoded a live claim about PR 694 ("OPEN/
MERGEABLE/mergeStateStatus UNSTABLE") in the link-verification note. That
became false the moment PR 694 merged, and because the string was a literal
in the generator, every regeneration re-asserted the stale state.

These tests pin the fix: the note derives the PR 694 state from the
canonical dossier, so it cannot drift from the record it describes.
"""
import importlib.util
import json
from pathlib import Path
import unittest

SCRIPT = Path(__file__).parents[1] / "scripts/refresh_validation_receipts.py"
DOSSIER = Path(__file__).parents[1] / "reports/state-forward-v1/dossier.json"


def load_pr694_state_sentence():
    """Load the generator module without executing its CLI entry point.

    The script runs its whole pipeline at import time, so the helper is
    extracted and executed against a synthetic dossier instead of importing
    the module for real.
    """
    source = SCRIPT.read_text()
    start = source.index("def pr694_state_sentence(")
    end = source.index("\ndef sha(", start)
    namespace = {}
    exec(compile(source[start:end], str(SCRIPT), "exec"), namespace)
    return namespace["pr694_state_sentence"]


class Pr694StateSentenceTests(unittest.TestCase):
    """The link-verification note must reflect the dossier, not a literal."""

    def setUp(self):
        self.pr694_state_sentence = load_pr694_state_sentence()

    def test_merged_label_yields_merged_sentence(self):
        dossier = {
            "links": [
                {"label": "Registry kit packaging repair PR 694 (MERGED at observation)"}
            ]
        }
        sentence = self.pr694_state_sentence(dossier)
        self.assertIn("MERGED", sentence)
        self.assertIn("9c0015c4af274479c5e863a34f83f64a4e80d7ff", sentence)
        self.assertNotIn("OPEN", sentence)

    def test_open_label_yields_open_sentence(self):
        dossier = {
            "links": [
                {"label": "Registry kit packaging repair PR 694 (OPEN, not merged at observation)"}
            ]
        }
        sentence = self.pr694_state_sentence(dossier)
        self.assertIn("OPEN", sentence)
        self.assertNotIn("MERGED", sentence)

    def test_section_links_are_consulted(self):
        """Section 16 carries its own link list, separate from the top level."""
        dossier = {
            "links": [],
            "sections": [
                {"links": [{"label": "Registry packaging repair PR 694 (MERGED at observation)"}]}
            ],
        }
        sentence = self.pr694_state_sentence(dossier)
        self.assertIn("MERGED", sentence)

    def test_missing_pr694_link_does_not_invent_a_state(self):
        dossier = {"links": [{"label": "Some unrelated link"}], "sections": []}
        sentence = self.pr694_state_sentence(dossier)
        self.assertNotIn("MERGED", sentence)
        self.assertNotIn("OPEN", sentence)
        self.assertIn("resolves", sentence)

    def test_empty_dossier_is_handled(self):
        sentence = self.pr694_state_sentence({})
        self.assertIn("resolves", sentence)

    def test_missing_keys_are_handled(self):
        sentence = self.pr694_state_sentence({"links": None, "sections": None})
        self.assertIn("resolves", sentence)

    def test_canonical_dossier_yields_a_merged_sentence(self):
        """The real invariant: the committed dossier must yield MERGED, not OPEN.

        The generator may legitimately still contain an OPEN branch for the
        case where a dossier really does record an unmerged PR. What must not
        happen is the committed record deriving an OPEN claim.
        """
        dossier = json.loads(DOSSIER.read_text())
        sentence = self.pr694_state_sentence(dossier)
        self.assertIn("MERGED", sentence)
        self.assertNotIn("OPEN", sentence)

    def test_committed_link_validation_receipt_does_not_claim_open(self):
        """The shipped receipt must not assert that PR 694 is still OPEN."""
        receipt = json.loads(
            (Path(__file__).parents[1] / "reports/state-forward-v1/link-validation.json").read_text()
        )
        note = receipt["link_verification_note"]
        self.assertIn("MERGED", note)
        self.assertNotIn("OPEN", note)


class CanonicalDossierConsistencyTests(unittest.TestCase):
    """The committed dossier must already carry the post-merge label."""

    def test_canonical_dossier_marks_pr694_merged(self):
        dossier = json.loads(DOSSIER.read_text())
        labels = [link.get("label", "") for link in dossier.get("links", [])]
        labels += [
            link.get("label", "")
            for section in dossier.get("sections", [])
            for link in section.get("links", [])
        ]
        matching = [label for label in labels if "694" in label]
        self.assertTrue(matching, "dossier must carry a PR 694 link")
        for label in matching:
            self.assertIn("MERGED", label)


if __name__ == "__main__":
    unittest.main()
