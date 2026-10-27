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
import sys
import unittest

ROOT = Path(__file__).parents[1]
SCRIPT = ROOT / "scripts/refresh_validation_receipts.py"
DOSSIER = ROOT / "reports/state-forward-v1/dossier.json"


def _load_module(path, name):
    """Import a script as a module without executing its pipeline.

    The generator runs its whole body at import time, so it cannot simply be
    imported. The derivation helpers were extracted into a side-effect-free
    module precisely so they can be imported and tested directly.
    """
    if str(path.parent) not in sys.path:
        sys.path.insert(0, str(path.parent))
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


_derivation = _load_module(ROOT / "scripts/receipt_derivation.py", "receipt_derivation")
pr694_state_sentence = _derivation.pr694_state_sentence


class Pr694StateSentenceTests(unittest.TestCase):
    """The link-verification note must reflect the dossier, not a literal."""

    def setUp(self):
        self.pr694_state_sentence = pr694_state_sentence

    def test_merged_label_yields_merged_sentence(self):
        dossier = {
            "links": [
                {"label": "Registry kit packaging repair PR 694 (MERGED at observation)"}
            ]
        }
        sentence = self.pr694_state_sentence(dossier)
        self.assertIn("MERGED", sentence)
        self.assertNotIn("OPEN", sentence)

    def test_merge_commit_appears_only_when_a_merge_record_supplies_it(self):
        """A label is a state, not a commit.

        The generator used to embed the merge commit as an inline constant, so
        the commit appeared in the sentence whether or not anything recorded it.
        It must now come from the merge receipt and be absent when there is none.
        """
        dossier = {
            "links": [
                {"label": "Registry kit packaging repair PR 694 (MERGED at observation)"}
            ]
        }
        merge_receipt = json.loads(
            (Path(__file__).parents[1] / "reports/registry-kit-packaging-merge-20261021.json").read_text()
        )
        without = self.pr694_state_sentence(dossier)
        with_record = self.pr694_state_sentence(
            dossier, _derivation.pr694_merge_facts(merge_receipt)
        )
        self.assertNotIn("9c0015c4af274479c5e863a34f83f64a4e80d7ff", without)
        self.assertIn("9c0015c4af274479c5e863a34f83f64a4e80d7ff", with_record)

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
