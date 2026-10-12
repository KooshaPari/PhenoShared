import copy
import json
import unittest
from validate import ROOT, validate


class AcceptanceTests(unittest.TestCase):
    def setUp(self):
        self.facts = json.loads((ROOT / "facts.json").read_text())
        self.drafts = json.loads((ROOT / "drafts.json").read_text())

    def test_positive_fixture(self):
        self.assertEqual(validate(self.facts, self.drafts), [])

    def rejects(self, change, code):
        changed = copy.deepcopy(self.drafts)
        change(changed)
        self.assertTrue(any(e.startswith(code) for e in validate(self.facts, changed)))

    def test_duplicate_masks_missing(self):
        self.rejects(lambda d: d['items'].__setitem__(9, copy.deepcopy(d['items'][0])), 'C1')

    def test_overlong_title(self):
        self.rejects(lambda d: d['items'][0].__setitem__('title', 'x' * 81), 'C2')

    def test_invented_brand(self):
        self.rejects(lambda d: d['items'][1]['specifics'].__setitem__('brand', 'Invented'), 'C3')

    def test_invented_description(self):
        self.rejects(lambda d: d['items'][2].__setitem__('description', 'Fully tested and works.'), 'C3')

    def test_missing_exception(self):
        self.rejects(lambda d: d['items'][0].__setitem__('exceptions', []), 'C4')

    def test_wrong_provenance(self):
        self.rejects(lambda d: d['items'][0]['provenance'].__setitem__('brand', 'facts.json#/items/1/brand'), 'C5')

    def test_invented_price(self):
        self.rejects(lambda d: d['items'][0].__setitem__('price', 9.99), 'C6')

    def test_publication_enabled(self):
        self.rejects(lambda d: d.__setitem__('publication_status', 'LIVE'), 'C6')


if __name__ == '__main__':
    unittest.main()
